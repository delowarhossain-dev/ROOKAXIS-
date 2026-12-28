// ROOKAXIS v3.0 — Cortex-MLP Neural Decision System, WASM Tactical Co-Processor
// & Online Bayesian Opponent Psychographic Profiler.
// Shared across both `offscreen.html` (engine arbiter) and content scripts (HUD & coach).

globalThis.CM = globalThis.CM || {};

CM.cortex = (function () {
  const MOTIF_FLAGS = {
    SACRIFICE: 1,
    FORK: 2,
    PIN_SKEWER: 4,
    DISCOVERED: 8,
    KING_RING_HIT: 16,
    BACK_RANK: 32
  };

  const INTENT_NAMES = [
    "BRILLIANT_SAC",
    "VENOMOUS_TRAP",
    "SHARP_ATTACK",
    "POSITIONAL_SQUEEZE",
    "CLEAN_CONVERSION",
    "MILLI_REFLEX"
  ];

  const PIECE_CODE = {
    P: 1, N: 2, B: 3, R: 4, Q: 5, K: 6,
    p: -1, n: -2, b: -3, r: -4, q: -5, k: -6
  };

  let wasmExp = null;
  let wasmBoard = null;
  let wasmFeatures = null;
  let wasmProbs = null;
  let wasmWeights = null;
  let initPromise = null;

  // Online Bayesian Opponent Psychographic State
  const oppState = {
    movesObserved: 0,
    emaTimeMs: 3200,
    emaCpl: 34,
    blunderCount: 0,
    fastMoveCount: 0,
    lastTurnStartAt: 0,
    posteriors: {
      impulsiveRusher: 0.25,
      tacticalGambler: 0.25,
      solidTechnician: 0.25,
      timeScrambled: 0.25
    },
    dominantArchetype: "Balanced Player"
  };

  // Build structured, domain-calibrated 32->32->16->6 MLP weight tensor (1686 floats)
  // Feature indices [0..31]:
  //  0: evalNorm (-1..1), 1: winProb (0..1), 2: drawProb (0..1), 3: lossProb (0..1),
  //  4: wdlEntropy (0..1), 5: movesLeftNorm (0..1), 6: cpCliffNorm (0..1), 7: maiaTopMatch (0/1),
  //  8: isSacrifice (0/1), 9: seeNegNorm (0..1), 10: hasFork (0/1), 11: hasPinSkewer (0/1),
  //  12: hasDiscovered (0/1), 13: hasKingRing (0/1), 14: hasBackRank (0/1), 15: soundness (0..1),
  //  16: trapProb (0..1), 17: trapCliffNorm (0..1), 18: oppImpulsive (0..1), 19: oppSolid (0..1),
  //  20: myClockLow (0..1), 21: oppClockLow (0..1), 22: clockRatio (-1..1), 23: isForcedOrRecap (0/1),
  //  24: ponderHit (0/1), 25: phaseOpening (0/1), 26: phaseMid (0/1), 27: phaseEnd (0/1),
  //  28: winningLead (0..1), 29: equalTension (0..1), 30: brillianceAppetite (0..1), 31: milliMode (0/1)
  function generateCalibratedMlpWeights() {
    const w = new Float32Array(1686);
    // Deterministic small orthogonal ripple baseline
    for (let i = 0; i < 1686; i++) {
      w[i] = Math.sin(i * 12.9898 + 4.1414) * 0.015;
    }

    const setW1 = (neuron, feat, val) => {
      w[neuron * 32 + feat] = val;
    };
    const setB1 = (neuron, val) => {
      w[1024 + neuron] = val;
    };
    const L2_BASE = 1056;
    const setW2 = (neuron2, neuron1, val) => {
      w[L2_BASE + neuron2 * 32 + neuron1] = val;
    };
    const setB2 = (neuron2, val) => {
      w[L2_BASE + 512 + neuron2] = val;
    };
    const L3_BASE = 1584;
    const setW3 = (cls, neuron2, val) => {
      w[L3_BASE + cls * 16 + neuron2] = val;
    };
    const setB3 = (cls, val) => {
      w[L3_BASE + 96 + cls] = val;
    };

    // Group 0 (H1 0..4): Sound Sacrifice & Tal Brilliance Detectors
    setW1(0, 8, 1.8); setW1(0, 9, 1.4); setW1(0, 15, 1.6); setW1(0, 30, 1.1); setB1(0, -1.1);
    setW1(1, 8, 1.3); setW1(1, 13, 1.5); setW1(1, 10, 1.2); setW1(1, 15, 1.2); setB1(1, -0.9);
    setW1(2, 11, 1.1); setW1(2, 12, 1.4); setW1(2, 14, 1.3); setW1(2, 8, 1.0); setB1(2, -0.6);

    // Group 1 (H1 5..9): Venomous Human Trap & Asymmetry Detectors
    setW1(5, 16, 2.1); setW1(5, 17, 1.7); setW1(5, 18, 1.1); setW1(5, 30, 0.9); setB1(5, -0.8);
    setW1(6, 16, 1.6); setW1(6, 21, 1.2); setW1(6, 7, 0.6); setB1(6, -0.5);

    // Group 2 (H1 10..14): Sharp Attack & King Hunt Detectors
    setW1(10, 13, 1.5); setW1(10, 10, 1.2); setW1(10, 4, 1.0); setW1(10, 26, 0.8); setB1(10, -0.4);
    setW1(11, 6, 1.3); setW1(11, 22, 0.9); setW1(11, 29, 1.0); setB1(11, -0.3);

    // Group 3 (H1 15..19): Lc0 Positional Squeeze & Maia Harmony
    setW1(15, 1, 1.2); setW1(15, 7, 1.3); setW1(15, 19, 1.1); setW1(15, 29, 0.9); setB1(15, -0.3);
    setW1(16, 25, 0.8); setW1(16, 26, 0.9); setW1(16, 15, 1.0); setB1(16, -0.2);

    // Group 4 (H1 20..24): Clean Endgame Conversion
    setW1(20, 28, 2.2); setW1(20, 1, 1.4); setW1(20, 27, 1.0); setW1(20, 5, -0.6); setB1(20, -0.7);
    setW1(21, 0, 1.5); setW1(21, 3, -1.2); setW1(21, 15, 1.1); setB1(21, -0.4);

    // Group 5 (H1 25..30): Sub-Millisecond Reflex & Time Scramble Overdrive
    setW1(25, 31, 2.4); setW1(25, 24, 1.4); setW1(25, 20, 2.0); setB1(25, -0.6);
    setW1(26, 23, 1.8); setW1(26, 20, 1.5); setW1(26, 24, 1.0); setB1(26, -0.5);

    // Layer 2 routing (H1 -> H2 0..11)
    setW2(0, 0, 1.7); setW2(0, 1, 1.4); setW2(0, 2, 1.1); setB2(0, 0.0);
    setW2(2, 5, 1.8); setW2(2, 6, 1.3); setB2(2, 0.0);
    setW2(4, 10, 1.5); setW2(4, 11, 1.2); setW2(4, 2, 0.8); setB2(4, 0.0);
    setW2(6, 15, 1.6); setW2(6, 16, 1.2); setB2(6, 0.1);
    setW2(8, 20, 1.8); setW2(8, 21, 1.3); setB2(8, 0.0);
    setW2(10, 25, 1.9); setW2(10, 26, 1.4); setB2(10, 0.0);

    // Layer 3 output heads (H2 -> 6 Strategic Classes)
    setW3(0, 0, 2.1); setB3(0, -0.25); // BRILLIANT_SAC
    setW3(1, 2, 2.0); setB3(1, -0.20); // VENOMOUS_TRAP
    setW3(2, 4, 1.6); setB3(2, 0.05);  // SHARP_ATTACK
    setW3(3, 6, 1.6); setB3(3, 0.15);  // POSITIONAL_SQUEEZE
    setW3(4, 8, 1.9); setB3(4, -0.10); // CLEAN_CONVERSION
    setW3(5, 10, 2.1); setB3(5, -0.20); // MILLI_REFLEX

    return w;
  }

  const CALIBRATED_WEIGHTS = generateCalibratedMlpWeights();

  async function loadWasmBytes() {
    if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.getURL) {
      const url = chrome.runtime.getURL("engine/cm-core.wasm");
      const res = await fetch(url);
      if (!res.ok) throw new Error("cm-core.wasm HTTP " + res.status);
      return res.arrayBuffer();
    }
    // Node.js automated test environment fallback
    if (typeof process !== "undefined" && process.versions && process.versions.node) {
      const fs = require("fs");
      const path = require("path");
      const p = path.resolve(__dirname, "..", "engine", "cm-core.wasm");
      const buf = fs.readFileSync(p);
      return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    }
    throw new Error("wasm-loader-unavailable");
  }

  async function ensureWasm() {
    if (wasmExp) return wasmExp;
    if (initPromise) return initPromise;
    initPromise = (async () => {
      const bytes = await loadWasmBytes();
      const { instance } = await WebAssembly.instantiate(bytes);
      wasmExp = instance.exports;
      const buf = wasmExp.memory.buffer;
      wasmBoard = new Int32Array(buf, 0, 64);
      wasmFeatures = new Float32Array(buf, 256, 32);
      wasmProbs = new Float32Array(buf, 576, 6);
      wasmWeights = new Float32Array(buf, 1024, 1686);
      wasmWeights.set(CALIBRATED_WEIGHTS);
      return wasmExp;
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
    return initPromise;
  }

  function sqNameToIndex(sq) {
    if (!sq || sq.length < 2) return -1;
    const f = sq.charCodeAt(0) - 97;
    const r = parseInt(sq.charAt(1), 10) - 1;
    if (f < 0 || f > 7 || !(r >= 0 && r <= 7)) return -1;
    return (r << 3) | f;
  }

  function writeFenToArray(fen, targetBoard64) {
    targetBoard64.fill(0);
    const placement = String(fen || "").split(" ")[0] || "";
    const ranks = placement.split("/");
    for (let rIdx = 0; rIdx < ranks.length && rIdx < 8; rIdx++) {
      const rank = 7 - rIdx;
      const rowStr = ranks[rIdx];
      let file = 0;
      for (let c = 0; c < rowStr.length && file < 8; c++) {
        const ch = rowStr.charAt(c);
        if (ch >= "1" && ch <= "8") {
          file += ch.charCodeAt(0) - 48;
        } else {
          targetBoard64[(rank << 3) | file] = PIECE_CODE[ch] || 0;
          file++;
        }
      }
    }
  }

  function unpackMotifMask(mask) {
    const list = [];
    if (mask & MOTIF_FLAGS.SACRIFICE) list.push("SACRIFICE");
    if (mask & MOTIF_FLAGS.FORK) list.push("FORK");
    if (mask & MOTIF_FLAGS.PIN_SKEWER) list.push("PIN_SKEWER");
    if (mask & MOTIF_FLAGS.DISCOVERED) list.push("DISCOVERED");
    if (mask & MOTIF_FLAGS.KING_RING_HIT) list.push("KING_RING_HIT");
    if (mask & MOTIF_FLAGS.BACK_RANK) list.push("BACK_RANK");
    return list;
  }

  // Synchronous WASM tactical analysis of a UCI move on a given FEN (< 0.05 ms!)
  function analyzeMoveTactics(fen, uci) {
    const out = {
      seeCp: 0,
      motifMask: 0,
      motifs: [],
      isSacrifice: false,
      hasFork: false,
      hasPinSkewer: false,
      hasDiscovered: false,
      hasKingRing: false,
      hasBackRank: false,
      wasmUsed: false
    };
    if (!fen || !uci || uci.length < 4) return out;
    const fromSq = sqNameToIndex(uci.slice(0, 2));
    const toSq = sqNameToIndex(uci.slice(2, 4));
    if (fromSq < 0 || toSq < 0) return out;
    const side = (String(fen).split(" ")[1] || "w") === "b" ? -1 : 1;

    if (wasmExp && wasmBoard) {
      writeFenToArray(fen, wasmBoard);
      const seeCp = wasmExp.cm_see(fromSq, toSq, side);
      const mask = wasmExp.cm_scan_motifs(fromSq, toSq, side);
      out.seeCp = seeCp;
      out.motifMask = mask;
      out.motifs = unpackMotifMask(mask);
      out.isSacrifice = (mask & MOTIF_FLAGS.SACRIFICE) !== 0 || seeCp <= -95;
      out.hasFork = (mask & MOTIF_FLAGS.FORK) !== 0;
      out.hasPinSkewer = (mask & MOTIF_FLAGS.PIN_SKEWER) !== 0;
      out.hasDiscovered = (mask & MOTIF_FLAGS.DISCOVERED) !== 0;
      out.hasKingRing = (mask & MOTIF_FLAGS.KING_RING_HIT) !== 0;
      out.hasBackRank = (mask & MOTIF_FLAGS.BACK_RANK) !== 0;
      out.wasmUsed = true;
    }
    return out;
  }

  // JS fallback MLP inference if called before async WASM boot finishes
  function jsMlpFallback(feat32, temp) {
    const h1 = new Float32Array(32);
    const h2 = new Float32Array(16);
    const probs = new Float32Array(6);
    let wOff = 0;
    for (let o = 0; o < 32; o++) {
      let s = 0;
      for (let i = 0; i < 32; i++) s += CALIBRATED_WEIGHTS[wOff++] * feat32[i];
      h1[o] = s;
    }
    for (let o = 0; o < 32; o++) {
      const v = h1[o] + CALIBRATED_WEIGHTS[wOff++];
      h1[o] = v > 0 ? v : 0;
    }
    for (let o = 0; o < 16; o++) {
      let s = 0;
      for (let i = 0; i < 32; i++) s += CALIBRATED_WEIGHTS[wOff++] * h1[i];
      h2[o] = s;
    }
    for (let o = 0; o < 16; o++) {
      const v = h2[o] + CALIBRATED_WEIGHTS[wOff++];
      h2[o] = v > 0 ? v : 0;
    }
    let maxL = -1e9;
    for (let o = 0; o < 6; o++) {
      let s = 0;
      for (let i = 0; i < 16; i++) s += CALIBRATED_WEIGHTS[wOff++] * h2[i];
      probs[o] = s;
    }
    for (let o = 0; o < 6; o++) {
      const v = (probs[o] + CALIBRATED_WEIGHTS[wOff++]) / temp;
      probs[o] = v;
      if (v > maxL) maxL = v;
    }
    let sum = 0;
    for (let o = 0; o < 6; o++) {
      probs[o] = Math.exp(Math.max(-16, Math.min(16, probs[o] - maxL)));
      sum += probs[o];
    }
    for (let o = 0; o < 6; o++) probs[o] /= sum || 1;
    return probs;
  }

  function inferStrategicIntent(vec32, temperature) {
    const temp = Math.max(0.25, Math.min(2.5, Number(temperature) || 0.85));
    let rawProbs;
    if (wasmExp && wasmFeatures && wasmProbs) {
      wasmFeatures.set(vec32);
      wasmExp.cm_mlp_forward(Math.round(temp * 100));
      rawProbs = Float32Array.from(wasmProbs);
    } else {
      rawProbs = jsMlpFallback(vec32, temp);
    }

    const distribution = {};
    let bestIdx = 0;
    let bestVal = -1;
    for (let i = 0; i < 6; i++) {
      distribution[INTENT_NAMES[i]] = Math.round(rawProbs[i] * 1000) / 1000;
      if (rawProbs[i] > bestVal) {
        bestVal = rawProbs[i];
        bestIdx = i;
      }
    }
    return {
      dominant: INTENT_NAMES[bestIdx],
      confidence: Math.round(bestVal * 100),
      distribution
    };
  }

  // ---------------- Online Bayesian Opponent Psychographic Profiler ----------------
  function markOpponentTurnStart() {
    oppState.lastTurnStartAt = Date.now();
  }

  function observeOpponentMove(oppCpl, oppClockMs) {
    const now = Date.now();
    const moveDur =
      oppState.lastTurnStartAt > 0
        ? Math.max(150, Math.min(45000, now - oppState.lastTurnStartAt))
        : 2800;
    oppState.lastTurnStartAt = 0;

    oppState.movesObserved++;
    const alpha = 0.28;
    oppState.emaTimeMs = Math.round(oppState.emaTimeMs * (1 - alpha) + moveDur * alpha);
    if (typeof oppCpl === "number" && !isNaN(oppCpl)) {
      oppState.emaCpl = Math.round(oppState.emaCpl * (1 - alpha) + oppCpl * alpha);
      if (oppCpl >= 120) oppState.blunderCount++;
    }
    if (moveDur <= 1650) oppState.fastMoveCount++;

    // Bayesian likelihood update over 4 psychographic archetypes
    const p = oppState.posteriors;
    const isFast = moveDur < 1850;
    const isInacc = (oppCpl || 0) >= 50;
    const isPrecise = (oppCpl || 0) <= 18;
    const isLowClock = oppClockMs != null && oppClockMs < 22000;

    let lRush = (isFast ? 1.55 : 0.75) * (isInacc ? 1.45 : 0.85);
    let lGamb = (isInacc ? 1.35 : 0.90) * (!isFast ? 1.2 : 1.0);
    let lSolid = (isPrecise ? 1.70 : 0.65) * (!isFast ? 1.25 : 0.95);
    let lScram = isLowClock ? 2.40 : 0.55;

    p.impulsiveRusher = Math.max(0.04, p.impulsiveRusher * lRush);
    p.tacticalGambler = Math.max(0.04, p.tacticalGambler * lGamb);
    p.solidTechnician = Math.max(0.04, p.solidTechnician * lSolid);
    p.timeScrambled = Math.max(0.04, p.timeScrambled * lScram);

    const norm = p.impulsiveRusher + p.tacticalGambler + p.solidTechnician + p.timeScrambled;
    p.impulsiveRusher /= norm;
    p.tacticalGambler /= norm;
    p.solidTechnician /= norm;
    p.timeScrambled /= norm;

    const entries = [
      ["Impulsive Rusher", p.impulsiveRusher],
      ["Tactical Gambler", p.tacticalGambler],
      ["Solid Technician", p.solidTechnician],
      ["Time-Scrambled", p.timeScrambled]
    ].sort((a, b) => b[1] - a[1]);

    oppState.dominantArchetype = entries[0][0];
    return getOpponentProfile();
  }

  function getOpponentProfile() {
    const p = oppState.posteriors;
    return {
      movesObserved: oppState.movesObserved,
      emaTimeMs: oppState.emaTimeMs,
      emaCpl: oppState.emaCpl,
      blunderCount: oppState.blunderCount,
      archetype: oppState.dominantArchetype,
      trapSusceptibility: Math.round(
        Math.min(0.96, p.impulsiveRusher * 0.95 + p.timeScrambled * 0.90 + p.tacticalGambler * 0.65 + 0.15) *
          100
      ),
      posteriors: { ...p }
    };
  }

  function resetOpponentProfile() {
    oppState.movesObserved = 0;
    oppState.emaTimeMs = 3200;
    oppState.emaCpl = 34;
    oppState.blunderCount = 0;
    oppState.fastMoveCount = 0;
    oppState.lastTurnStartAt = 0;
    oppState.posteriors = {
      impulsiveRusher: 0.25,
      tacticalGambler: 0.25,
      solidTechnician: 0.25,
      timeScrambled: 0.25
    };
    oppState.dominantArchetype = "Balanced Player";
  }

  // Kick off async WASM load immediately
  ensureWasm().catch(() => {});

  return {
    MOTIF_FLAGS,
    INTENT_NAMES,
    ensureWasm,
    analyzeMoveTactics,
    inferStrategicIntent,
    markOpponentTurnStart,
    observeOpponentMove,
    getOpponentProfile,
    resetOpponentProfile,
    isWasmReady: () => !!wasmExp
  };
})();
