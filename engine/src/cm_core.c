/*
 * ROOKAXIS v3.0 — Low-Level C Tactical Bitboard, Static Exchange Evaluation (SEE),
 * Motif Bitmask Scanner & 3-Layer Cortex-MLP Neural Inference Kernel.
 *
 * Memory-layout & ABI bit-identical with engine/cm-core.wasm.
 * Compile standalone C verification binary:
 *   gcc -O3 engine/src/cm_core.c -DCM_STANDALONE_TEST -lm -o cm_core_test.exe
 */

#include <stdint.h>
#include <math.h>

/* Piece encoding: 0=Empty, 1=P, 2=N, 3=B, 4=R, 5=Q, 6=K (positive=White, negative=Black) */
static int32_t g_board[64];
static float   g_features[32];
static float   g_h1[32];
static float   g_h2[16];
static float   g_probs[6];
static float   g_weights[1686]; /* 32*32+32 + 16*32+16 + 6*16+6 */

/* Tactical Motif Bitmask Flags */
#define CM_MOTIF_SACRIFICE     (1 << 0) /* 1  : SEE <= -95 or higher-value piece left en prise */
#define CM_MOTIF_FORK          (1 << 1) /* 2  : Moved piece attacks >= 2 valuable/undefended targets */
#define CM_MOTIF_PIN_SKEWER    (1 << 2) /* 4  : Sliding ray attacks enemy piece aligned with K/Q/R */
#define CM_MOTIF_DISCOVERED    (1 << 3) /* 8  : Vacating origin square unmasks friendly slider attack */
#define CM_MOTIF_KING_RING_HIT (1 << 4) /* 16 : Direct attack or sacrifice into enemy King's 8-sq ring */
#define CM_MOTIF_BACK_RANK     (1 << 5) /* 32 : Check/attack against back-rank trapped enemy King */

static int32_t iabs32(int32_t x) { return x < 0 ? -x : x; }

int32_t cm_piece_value(int32_t piece) {
    int32_t t = iabs32(piece);
    if (t == 1) return 100;
    if (t == 2) return 320;
    if (t == 3) return 330;
    if (t == 4) return 500;
    if (t == 5) return 900;
    if (t == 6) return 20000;
    return 0;
}

static int32_t sq_on_board(int32_t f, int32_t r) {
    return (f >= 0 && f < 8 && r >= 0 && r < 8);
}

/* Returns 1 if square `sq` (0..63) is attacked by `bySide` (+1 White, -1 Black) */
int32_t cm_is_attacked(int32_t sq, int32_t bySide) {
    int32_t f = sq & 7;
    int32_t r = sq >> 3;

    /* 1. Pawn attacks */
    int32_t pawnRank = r - bySide;
    if (pawnRank >= 0 && pawnRank < 8) {
        if (f > 0 && g_board[(pawnRank << 3) | (f - 1)] == bySide * 1) return 1;
        if (f < 7 && g_board[(pawnRank << 3) | (f + 1)] == bySide * 1) return 1;
    }

    /* 2. Knight jumps */
    static const int32_t kDf[8] = { -2, -1, 1, 2, 2, 1, -1, -2 };
    static const int32_t kDr[8] = { 1, 2, 2, 1, -1, -2, -2, -1 };
    for (int32_t i = 0; i < 8; i++) {
        int32_t nf = f + kDf[i], nr = r + kDr[i];
        if (sq_on_board(nf, nr) && g_board[(nr << 3) | nf] == bySide * 2) return 1;
    }

    /* 3. King steps */
    for (int32_t dr = -1; dr <= 1; dr++) {
        for (int32_t df = -1; df <= 1; df++) {
            if (df == 0 && dr == 0) continue;
            int32_t kf = f + df, kr = r + dr;
            if (sq_on_board(kf, kr) && g_board[(kr << 3) | kf] == bySide * 6) return 1;
        }
    }

    /* 4. Orthogonal rays (Rook / Queen) */
    static const int32_t oDf[4] = { 1, -1, 0, 0 };
    static const int32_t oDr[4] = { 0, 0, 1, -1 };
    for (int32_t d = 0; d < 4; d++) {
        int32_t cf = f + oDf[d], cr = r + oDr[d];
        while (sq_on_board(cf, cr)) {
            int32_t p = g_board[(cr << 3) | cf];
            if (p != 0) {
                if (p == bySide * 4 || p == bySide * 5) return 1;
                break;
            }
            cf += oDf[d];
            cr += oDr[d];
        }
    }

    /* 5. Diagonal rays (Bishop / Queen) */
    static const int32_t dDf[4] = { 1, -1, 1, -1 };
    static const int32_t dDr[4] = { 1, 1, -1, -1 };
    for (int32_t d = 0; d < 4; d++) {
        int32_t cf = f + dDf[d], cr = r + dDr[d];
        while (sq_on_board(cf, cr)) {
            int32_t p = g_board[(cr << 3) | cf];
            if (p != 0) {
                if (p == bySide * 3 || p == bySide * 5) return 1;
                break;
            }
            cf += dDf[d];
            cr += dDr[d];
        }
    }

    return 0;
}

/* Finds the square (0..63) of the least-valuable attacker of `sq` belonging to `bySide`, or -1 */
int32_t cm_least_valuable_attacker(int32_t sq, int32_t bySide) {
    int32_t f = sq & 7;
    int32_t r = sq >> 3;
    int32_t bestSq = -1;
    int32_t bestVal = 999999;

    /* Pawns (100) */
    int32_t pawnRank = r - bySide;
    if (pawnRank >= 0 && pawnRank < 8) {
        if (f > 0 && g_board[(pawnRank << 3) | (f - 1)] == bySide * 1) return (pawnRank << 3) | (f - 1);
        if (f < 7 && g_board[(pawnRank << 3) | (f + 1)] == bySide * 1) return (pawnRank << 3) | (f + 1);
    }

    /* Knights (320) */
    static const int32_t kDf[8] = { -2, -1, 1, 2, 2, 1, -1, -2 };
    static const int32_t kDr[8] = { 1, 2, 2, 1, -1, -2, -2, -1 };
    for (int32_t i = 0; i < 8; i++) {
        int32_t nf = f + kDf[i], nr = r + kDr[i];
        if (sq_on_board(nf, nr) && g_board[(nr << 3) | nf] == bySide * 2) {
            return (nr << 3) | nf;
        }
    }

    /* Diagonal rays: Bishop (330) or Queen (900) */
    static const int32_t dDf[4] = { 1, -1, 1, -1 };
    static const int32_t dDr[4] = { 1, 1, -1, -1 };
    for (int32_t d = 0; d < 4; d++) {
        int32_t cf = f + dDf[d], cr = r + dDr[d];
        while (sq_on_board(cf, cr)) {
            int32_t idx = (cr << 3) | cf;
            int32_t p = g_board[idx];
            if (p != 0) {
                if (p == bySide * 3 && 330 < bestVal) { bestVal = 330; bestSq = idx; }
                else if (p == bySide * 5 && 900 < bestVal) { bestVal = 900; bestSq = idx; }
                break;
            }
            cf += dDf[d];
            cr += dDr[d];
        }
    }
    if (bestVal == 330) return bestSq;

    /* Orthogonal rays: Rook (500) or Queen (900) */
    static const int32_t oDf[4] = { 1, -1, 0, 0 };
    static const int32_t oDr[4] = { 0, 0, 1, -1 };
    for (int32_t d = 0; d < 4; d++) {
        int32_t cf = f + oDf[d], cr = r + oDr[d];
        while (sq_on_board(cf, cr)) {
            int32_t idx = (cr << 3) | cf;
            int32_t p = g_board[idx];
            if (p != 0) {
                if (p == bySide * 4 && 500 < bestVal) { bestVal = 500; bestSq = idx; }
                else if (p == bySide * 5 && 900 < bestVal) { bestVal = 900; bestSq = idx; }
                break;
            }
            cf += oDf[d];
            cr += oDr[d];
        }
    }
    if (bestSq >= 0) return bestSq;

    /* King (20000) */
    for (int32_t dr = -1; dr <= 1; dr++) {
        for (int32_t df = -1; df <= 1; df++) {
            if (df == 0 && dr == 0) continue;
            int32_t kf = f + df, kr = r + dr;
            if (sq_on_board(kf, kr) && g_board[(kr << 3) | kf] == bySide * 6) {
                return (kr << 3) | kf;
            }
        }
    }

    return -1;
}

/*
 * Static Exchange Evaluation (SEE) in centipawns for moving `fromSq -> toSq` by `side` (+1 / -1).
 * Handles X-ray battery recaptures accurately by temporarily mutating and restoring `g_board`.
 */
int32_t cm_see(int32_t fromSq, int32_t toSq, int32_t side) {
    int32_t mover = g_board[fromSq];
    if (mover == 0) return 0;

    int32_t savedBoard[64];
    for (int32_t i = 0; i < 64; i++) savedBoard[i] = g_board[i];

    int32_t gain[32];
    int32_t depth = 0;
    gain[0] = cm_piece_value(g_board[toSq]);

    int32_t trophyVal = cm_piece_value(mover);
    g_board[toSq] = mover;
    g_board[fromSq] = 0;

    int32_t stm = -side;
    while (depth < 30) {
        int32_t attSq = cm_least_valuable_attacker(toSq, stm);
        if (attSq < 0) break;
        depth++;
        gain[depth] = trophyVal - gain[depth - 1];
        int32_t attPiece = g_board[attSq];
        trophyVal = cm_piece_value(attPiece);
        g_board[toSq] = attPiece;
        g_board[attSq] = 0;
        stm = -stm;
        if (trophyVal == 20000) {
            /* If King captured into an still-defended square, rollback illegal King capture */
            if (cm_least_valuable_attacker(toSq, stm) >= 0) {
                depth--;
            }
            break;
        }
    }

    /* Negamax swap-list minimax back-propagation */
    while (depth > 0) {
        int32_t neg = -gain[depth];
        if (neg < gain[depth - 1]) gain[depth - 1] = neg;
        depth--;
    }

    for (int32_t i = 0; i < 64; i++) g_board[i] = savedBoard[i];
    return gain[0];
}

/* Scans tactical motifs created by moving `fromSq -> toSq` for `side` (+1 / -1) */
int32_t cm_scan_motifs(int32_t fromSq, int32_t toSq, int32_t side) {
    int32_t mover = g_board[fromSq];
    if (mover == 0) return 0;

    int32_t seeVal = cm_see(fromSq, toSq, side);
    int32_t mask = 0;
    if (seeVal <= -95) {
        mask |= CM_MOTIF_SACRIFICE;
    }

    /* Find enemy King square */
    int32_t enemyKingSq = -1;
    for (int32_t i = 0; i < 64; i++) {
        if (g_board[i] == -side * 6) { enemyKingSq = i; break; }
    }

    /* Check pre-move enemy targets attacked (to detect newly discovered attacks!) */
    int32_t preAttackedKing = (enemyKingSq >= 0) ? cm_is_attacked(enemyKingSq, side) : 0;

    int32_t savedFrom = g_board[fromSq];
    int32_t savedTo   = g_board[toSq];
    g_board[toSq]   = mover;
    g_board[fromSq] = 0;

    /* 1. Check if another high-value friendly piece was deliberately left en prise (positional/Tal sacrifice!) */
    if (!(mask & CM_MOTIF_SACRIFICE)) {
        int32_t capturedVal = cm_piece_value(savedTo);
        for (int32_t sq = 0; sq < 64; sq++) {
            if (sq == toSq) continue;
            int32_t fp = g_board[sq];
            if (fp * side > 0) {
                int32_t fVal = cm_piece_value(fp);
                if (fVal >= 320 && fVal < 20000 && fVal - capturedVal >= 180) {
                    if (cm_is_attacked(sq, -side) && !cm_is_attacked(sq, side)) {
                        mask |= CM_MOTIF_SACRIFICE;
                        break;
                    }
                }
            }
        }
    }

    /* 2. King-Ring Strike & Back-Rank Threat */
    if (enemyKingSq >= 0) {
        int32_t kf = enemyKingSq & 7, kr = enemyKingSq >> 3;
        int32_t tf = toSq & 7, tr = toSq >> 3;
        if (iabs32(kf - tf) <= 1 && iabs32(kr - tr) <= 1) {
            mask |= CM_MOTIF_KING_RING_HIT;
        }
        int32_t homeRank = (side == 1) ? 7 : 0;
        if (kr == homeRank && cm_is_attacked(enemyKingSq, side)) {
            int32_t pawnRank = (side == 1) ? 6 : 1;
            int32_t blocked = 0, totalEscape = 0;
            for (int32_t df = -1; df <= 1; df++) {
                if (kf + df >= 0 && kf + df < 8) {
                    totalEscape++;
                    if (g_board[(pawnRank << 3) | (kf + df)] == -side * 1) blocked++;
                }
            }
            if (totalEscape > 0 && blocked >= 2) mask |= CM_MOTIF_BACK_RANK;
        }
    }

    /* 3. Fork Detector: count valuable/undefended enemy pieces directly attacked from `toSq` */
    int32_t moverType = iabs32(mover);
    int32_t moverVal  = cm_piece_value(mover);
    int32_t forkTargets = 0;

    /* Temporarily isolate `toSq` piece to see what `toSq` itself attacks */
    int32_t backupBoard[64];
    for (int32_t i = 0; i < 64; i++) backupBoard[i] = g_board[i];
    for (int32_t i = 0; i < 64; i++) {
        if (i != toSq && g_board[i] * side > 0) g_board[i] = side * 1; /* mask other friendly sliders, keep blockers */
    }
    /* More direct: test every enemy piece >= Knight to see if `toSq` attacks it */
    for (int32_t i = 0; i < 64; i++) g_board[i] = backupBoard[i];

    int32_t tf = toSq & 7, tr = toSq >> 3;
    for (int32_t sq = 0; sq < 64; sq++) {
        int32_t ep = g_board[sq];
        if (ep * (-side) <= 0) continue;
        int32_t eVal = cm_piece_value(ep);
        if (eVal < 320) continue;

        int32_t ef = sq & 7, er = sq >> 3;
        int32_t df = ef - tf, dr = er - tr;
        int32_t hits = 0;

        if (moverType == 1) {
            if (dr == side && iabs32(df) == 1) hits = 1;
        } else if (moverType == 2) {
            if ((iabs32(df) == 1 && iabs32(dr) == 2) || (iabs32(df) == 2 && iabs32(dr) == 1)) hits = 1;
        } else if (moverType == 6) {
            if (iabs32(df) <= 1 && iabs32(dr) <= 1) hits = 1;
        } else {
            int32_t ortho = (df == 0 || dr == 0);
            int32_t diag  = (iabs32(df) == iabs32(dr));
            if (((moverType == 4 || moverType == 5) && ortho) || ((moverType == 3 || moverType == 5) && diag)) {
                int32_t stepF = (df == 0) ? 0 : (df > 0 ? 1 : -1);
                int32_t stepR = (dr == 0) ? 0 : (dr > 0 ? 1 : -1);
                int32_t cf = tf + stepF, cr = tr + stepR;
                int32_t clear = 1;
                while (cf != ef || cr != er) {
                    if (g_board[(cr << 3) | cf] != 0) { clear = 0; break; }
                    cf += stepF; cr += stepR;
                }
                if (clear) {
                    hits = 1;
                    /* 4. Pin / Skewer check: look behind `sq` along same ray for higher-value enemy K/Q/R */
                    int32_t bf = ef + stepF, br = er + stepR;
                    while (sq_on_board(bf, br)) {
                        int32_t behindP = g_board[(br << 3) | bf];
                        if (behindP != 0) {
                            if (behindP * (-side) > 0 && cm_piece_value(behindP) >= 500) {
                                mask |= CM_MOTIF_PIN_SKEWER;
                            }
                            break;
                        }
                        bf += stepF; br += stepR;
                    }
                }
            }
        }

        if (hits) {
            int32_t undefended = !cm_is_attacked(sq, -side);
            if (eVal > moverVal || eVal >= 20000 || undefended) {
                forkTargets++;
            }
        }
    }
    if (forkTargets >= 2) mask |= CM_MOTIF_FORK;

    /* 5. Discovered Check / Attack: if enemy King is now attacked, not pre-attacked, and not by `toSq` alone */
    if (enemyKingSq >= 0 && !preAttackedKing && cm_is_attacked(enemyKingSq, side)) {
        g_board[toSq] = 0; /* mute moved piece to see if vacating `fromSq` revealed a slider check! */
        if (cm_is_attacked(enemyKingSq, side)) {
            mask |= CM_MOTIF_DISCOVERED;
        }
        g_board[toSq] = mover;
    }

    g_board[fromSq] = savedFrom;
    g_board[toSq]   = savedTo;
    return mask;
}

/* Fast Padé / Schraudolph-free accurate expf approximation for WASM parity */
static float cm_fast_exp(float x) {
    if (x < -16.0f) return 0.0f;
    if (x > 16.0f) x = 16.0f;
    /* Range reduction e^x = (1 + x/64 + (x/64)^2/2)^64 */
    float u = x * 0.015625f; /* 1/64 */
    float y = 1.0f + u + 0.5f * u * u + 0.16666667f * u * u * u;
    for (int i = 0; i < 6; i++) y = y * y;
    return y;
}

/*
 * 32 -> 32 -> 16 -> 6 ReLU + Temperature-Scaled Softmax Forward Pass.
 * Writes 6 class probabilities to `g_probs[0..5]` and returns max probability.
 */
float cm_mlp_forward(int32_t tempScaled100) {
    float temp = (tempScaled100 > 10) ? ((float)tempScaled100 / 100.0f) : 1.0f;
    int32_t wOff = 0;

    /* Layer 1: 32 -> 32 ReLU */
    for (int32_t o = 0; o < 32; o++) {
        float sum = 0.0f;
        for (int32_t i = 0; i < 32; i++) {
            sum += g_weights[wOff++] * g_features[i];
        }
        g_h1[o] = sum;
    }
    for (int32_t o = 0; o < 32; o++) {
        float v = g_h1[o] + g_weights[wOff++];
        g_h1[o] = v > 0.0f ? v : 0.0f;
    }

    /* Layer 2: 32 -> 16 ReLU */
    for (int32_t o = 0; o < 16; o++) {
        float sum = 0.0f;
        for (int32_t i = 0; i < 32; i++) {
            sum += g_weights[wOff++] * g_h1[i];
        }
        g_h2[o] = sum;
    }
    for (int32_t o = 0; o < 16; o++) {
        float v = g_h2[o] + g_weights[wOff++];
        g_h2[o] = v > 0.0f ? v : 0.0f;
    }

    /* Layer 3: 16 -> 6 Logits + Softmax */
    float maxLogit = -1e9f;
    for (int32_t o = 0; o < 6; o++) {
        float sum = 0.0f;
        for (int32_t i = 0; i < 16; i++) {
            sum += g_weights[wOff++] * g_h2[i];
        }
        g_probs[o] = sum;
    }
    for (int32_t o = 0; o < 6; o++) {
        float v = (g_probs[o] + g_weights[wOff++]) / temp;
        g_probs[o] = v;
        if (v > maxLogit) maxLogit = v;
    }

    float expSum = 0.0f;
    for (int32_t o = 0; o < 6; o++) {
        float e = cm_fast_exp(g_probs[o] - maxLogit);
        g_probs[o] = e;
        expSum += e;
    }

    float bestP = 0.0f;
    float inv = (expSum > 1e-12f) ? (1.0f / expSum) : (1.0f / 6.0f);
    for (int32_t o = 0; o < 6; o++) {
        g_probs[o] *= inv;
        if (g_probs[o] > bestP) bestP = g_probs[o];
    }
    return bestP;
}

#ifdef CM_STANDALONE_TEST
#include <stdio.h>
#include <assert.h>

int main(void) {
    /* Test 1: Fried Liver Knight Sacrifice Nxf7! (White N on g5 -> f7 pawn defended by Black King on e8) */
    for (int i = 0; i < 64; i++) g_board[i] = 0;
    g_board[4]  = 6;   /* White Ke1 */
    g_board[26] = 3;   /* White Bc4 (c4 = 3*8+2 = 26) */
    g_board[38] = 2;   /* White Ng5 (g5 = 4*8+6 = 38) */
    g_board[60] = -6;  /* Black Ke8 (7*8+4 = 60) */
    g_board[59] = -5;  /* Black Qd8 (7*8+3 = 59) */
    g_board[63] = -4;  /* Black Rh8 (7*8+7 = 63) */
    g_board[53] = -1;  /* Black pf7 (6*8+5 = 53) */

    int32_t seeFried = cm_see(38, 53, 1); /* Ng5xf7, defended by Ke8 (and supported by Bc4!) */
    /* Wait: Bc4 supports f7! Ng5xf7 (+100), Kxf7 (-320), Bxf7 illegal? No, Bxf7 (+20000)! So Ke8 CANNOT recapture f7! */
    assert(seeFried == 100);
    int32_t motifsFried = cm_scan_motifs(38, 53, 1);
    /* From f7 (53), Knight forks Qd8 (59) and Rh8 (63) AND hits King ring! */
    assert((motifsFried & CM_MOTIF_FORK) != 0);
    assert((motifsFried & CM_MOTIF_KING_RING_HIT) != 0);

    /* Test 2: Pure Greek Gift Sacrifice Bxh7+! (Bd3 -> h7 defended by Kg8, unsupported!) */
    for (int i = 0; i < 64; i++) g_board[i] = 0;
    g_board[4]  = 6;   /* Ke1 */
    g_board[19] = 3;   /* Bd3 (2*8+3 = 19) */
    g_board[62] = -6;  /* Kg8 (7*8+6 = 62) */
    g_board[55] = -1;  /* ph7 (6*8+7 = 55) */
    int32_t seeGreek = cm_see(19, 55, 1); /* +100 - 330 = -230 */
    assert(seeGreek == -230);
    int32_t motifsGreek = cm_scan_motifs(19, 55, 1);
    assert((motifsGreek & CM_MOTIF_SACRIFICE) != 0);
    assert((motifsGreek & CM_MOTIF_KING_RING_HIT) != 0);

    /* Test 3: Cortex-MLP Forward Pass Softmax normalization */
    for (int i = 0; i < 32; i++) g_features[i] = 0.25f;
    for (int i = 0; i < 1686; i++) g_weights[i] = ((i % 7) - 3) * 0.05f;
    float topP = cm_mlp_forward(100);
    float totalP = 0.0f;
    for (int i = 0; i < 6; i++) totalP += g_probs[i];
    assert(topP > 0.16f && topP <= 1.0f);
    assert(fabsf(totalP - 1.0f) < 1e-4f);

    printf("[C-PASS] cm_core.c verified: FriedLiver(SEE=%d, motifs=%d), GreekGift(SEE=%d, motifs=%d), MLP(top=%.4f, sum=%.5f)\n",
           seeFried, motifsFried, seeGreek, motifsGreek, topP, totalP);
    return 0;
}
#endif
