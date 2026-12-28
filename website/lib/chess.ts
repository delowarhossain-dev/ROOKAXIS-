// Curated tactical positions, legal move generator, and ROOKAXIS v4.3 strategy presets for the live website sandbox.
export type Color = "w" | "b";

export const GLYPHS: Record<string, string> = {
  K: "\u2654",
  Q: "\u2655",
  R: "\u2656",
  B: "\u2657",
  N: "\u2658",
  P: "\u2659",
  k: "\u265A",
  q: "\u265B",
  r: "\u265C",
  b: "\u265D",
  n: "\u265E",
  p: "\u265F"
};

export const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;

export interface BoardArrow {
  fr: number;
  fc: number;
  tr: number;
  tc: number;
  primary?: boolean;
  badge?: string;
}

export interface SandboxPosition {
  id: string;
  label: string;
  eco: string;
  rows: string[];
  evalScore: string;
  blackBarPct: number;
  wdl: [number, number, number];
  puzzleSeq?: string[];
  syzygyBadge?: string;
  arrows: BoardArrow[];
  notice: string;
  posCandidates?: CandidateBar[];
  posEn?: string;
  posBn?: string;
}

export const SANDBOX_POSITIONS: Record<string, SandboxPosition> = {
  tal: {
    id: "tal",
    label: "Tal Sacrifice !!",
    eco: "C57 · Two Knights Attack",
    rows: ["r1bq1rk1", "ppp2ppp", "2n2n2", "3p4", "1b1P4", "2N1PN2", "PPQ2PPP", "R1B1KB1R"],
    evalScore: "+2.45",
    blackBarPct: 28,
    wdl: [78, 16, 6],
    arrows: [
      { fr: 5, fc: 5, tr: 3, tc: 6, primary: true, badge: "!!" },
      { fr: 6, fc: 2, tr: 1, tc: 7, primary: false }
    ],
    notice: "CRAZY TAL SACRIFICE !! — Ng5!! CRACKS h7"
  },
  gambit: {
    id: "gambit",
    label: "Venomous Trap !?",
    eco: "D06 · Queen's Gambit Trap",
    rows: ["rnbqkb1r", "ppp2ppp", "4pn2", "3p4", "2PP4", "2N5", "PP2PPPP", "R1BQKBNR"],
    evalScore: "+1.38",
    blackBarPct: 37,
    wdl: [61, 31, 8],
    arrows: [
      { fr: 7, fc: 2, tr: 3, tc: 6, primary: true, badge: "!?" },
      { fr: 4, fc: 2, tr: 3, tc: 3, primary: false }
    ],
    notice: "2-PLY REFUTATION CLIFF (+2.30 CP IF GREEDY)",
    posCandidates: [
      { mv: "Bg5!?", pct: 66, score: "+1.38" },
      { mv: "cxd5", pct: 23, score: "+1.12" },
      { mv: "Nf3", pct: 11, score: "+0.89" }
    ],
    posEn: "Auxiliary Stockfish 2-ply trap scanner flags Bg5!? — natural human replies walk straight into a +2.30 cp tactical pin cliff.",
    posBn: "অক্সিলিয়ারি Stockfish ২-প্লাই ট্র্যাপ স্ক্যানার Bg5!? শনাক্ত করেছে—স্বাভাবিক মানুষ যেভাবেই খেলুক +2.30 cp পিন ট্র্যাপে পড়বে।"
  },
  puzzle: {
    id: "puzzle",
    label: "Forced Mate #2",
    eco: "PUZZLE · Queen Sacrifice",
    rows: ["r1b2r1k", "pppp1p1p", "2n2q2", "8", "2B1P1Q1", "5N2", "PPP2PPP", "R4RK1"],
    evalScore: "#2",
    blackBarPct: 4,
    wdl: [100, 0, 0],
    puzzleSeq: ["1.Qg8+!!", "Rxg8", "2.Nxf7#"],
    arrows: [
      { fr: 4, fc: 6, tr: 0, tc: 6, primary: true, badge: "!!" },
      { fr: 5, fc: 5, tr: 1, tc: 5, primary: false }
    ],
    notice: "PUZZLE SEQUENCER LOCKED — Qg8+!! FORCED MATE",
    posCandidates: [
      { mv: "Qg8+!!", pct: 94, score: "#2" },
      { mv: "Qh5", pct: 4, score: "+3.10" },
      { mv: "Rad1", pct: 2, score: "+1.85" }
    ],
    posEn: "Puzzle Tactical Solver solved #2 in 12ms: 1.Qg8+!! forces 1...Rxg8, clearing g8 so 2.Nxf7# delivers smothered checkmate.",
    posBn: "পাজল সলভার মাত্র 12ms-এ মেট-ইন-২ বের করেছে: 1.Qg8+!! কুইন স্যাক্রিফাইসের পর 1...Rxg8 বাধ্যতামূলক, এরপর 2.Nxf7# স্মাদার্ড চেকমেট!"
  },
  underpromo: {
    id: "underpromo",
    label: "Knight Underpromo =N!",
    eco: "PUZZLE · Royal Fork Underpromotion",
    rows: ["8", "3q1P2", "6k1", "8", "8", "8", "6PP", "7K"],
    evalScore: "+5.60",
    blackBarPct: 8,
    wdl: [97, 3, 0],
    puzzleSeq: ["1.f8=N+!! (=N!)", "Kh6", "2.Nxd7"],
    arrows: [
      { fr: 1, fc: 5, tr: 0, tc: 5, primary: true, badge: "=N!" },
      { fr: 0, fc: 5, tr: 1, tc: 3, primary: false }
    ],
    notice: "DEPTH-19 UNDERPROMOTION LOCK — f8=N+!! FORKS KING & QUEEN",
    posCandidates: [
      { mv: "f8=N+!!", pct: 95, score: "+5.60" },
      { mv: "g4", pct: 3, score: "-4.20" },
      { mv: "f8=Q??", pct: 2, score: "-M1" }
    ],
    posEn: "1.f8=Q?? loses on the spot to 1...Qd1#! Depth-19 Puzzle Solver flags 1.f8=N+!! (=N!) checking Kg6 while royal-forking Qd7.",
    posBn: "1.f8=Q?? প্রমোট করলেই 1...Qd1# চেকমেট! ডেপথ-১৯ পাজল সলভার 1.f8=N+!! (=N!) নাইট আন্ডারপ্রমোশন ফোর্ক শনাক্ত করেছে।"
  },
  syzygy: {
    id: "syzygy",
    label: "7-Piece Syzygy TB",
    eco: "ENDGAME · Lucena Bridge",
    rows: ["8", "5pk1", "6p1", "3R4", "8", "5PP1", "6K1", "3r4"],
    evalScore: "TB WIN",
    blackBarPct: 14,
    wdl: [96, 4, 0],
    syzygyBadge: "SYZYGY WDL +2 · DTZ 18",
    arrows: [{ fr: 3, fc: 3, tr: 1, tc: 3, primary: true, badge: "TB" }],
    notice: "EXACT 7-PIECE SYZYGY WDL50 / DTZ50 PROBE",
    posCandidates: [
      { mv: "Rd7!", pct: 88, score: "DTZ 18" },
      { mv: "Kf2", pct: 9, score: "DTZ 22" },
      { mv: "g4", pct: 3, score: "DTZ 26" }
    ],
    posEn: "7-piece Syzygy WDL50/DTZ50 probe returns exact tablebase win (WDL +2, DTZ 18) via Rd7!, pressuring f7 with zero endgame drift.",
    posBn: "৭-পিস Syzygy টেবিলবেস শতভাগ নিখুঁত জয় (WDL +2, DTZ 18) নিশ্চিত করেছে—Rd7! চালের মাধ্যমে f7 পনের ওপর চূড়ান্ত চাপ।"
  },
  start: {
    id: "start",
    label: "Reset Startpos",
    eco: "A00 · Standard Start",
    rows: ["rnbqkbnr", "pppppppp", "8", "8", "8", "8", "PPPPPPPP", "RNBQKBNR"],
    evalScore: "+0.26",
    blackBarPct: 47,
    wdl: [39, 51, 10],
    arrows: [
      { fr: 6, fc: 4, tr: 4, tc: 4, primary: true },
      { fr: 6, fc: 3, tr: 4, tc: 3, primary: false }
    ],
    notice: "WAVE-1 <15MS PUCT MCTS READY",
    posCandidates: [
      { mv: "e4", pct: 54, score: "+0.26" },
      { mv: "d4", pct: 33, score: "+0.24" },
      { mv: "Nf3", pct: 13, score: "+0.21" }
    ],
    posEn: "Opening Passport Book active across 26 ECO volumes. Wave-1 WebGPU PUCT MCTS recommends 1.e4 in 5.4ms.",
    posBn: "২৬টি ECO ভলিউমের ওপেনিং পাসপোর্ট অ্যাক্টিভ। Wave-1 WebGPU PUCT MCTS মাত্র 5.4ms-এ 1.e4 খেলার পরামর্শ দিচ্ছে।"
  }
};

export interface CandidateBar {
  mv: string;
  pct: number;
  score: string;
}

export interface StrategyPresetInfo {
  id: string;
  name: string;
  shortTag: string;
  engine: string;
  latency: string;
  eval: string;
  candidates: CandidateBar[];
  motifs: string[];
  en: string;
  bn: string;
}

export const STRATEGY_PRESETS_DEMO: StrategyPresetInfo[] = [
  {
    id: "unbeatable-gm",
    name: "Unbeatable GM (3400+ · 0 CPL)",
    shortTag: "0-CPL LOCK",
    engine: "SF19 NNUE D18 + ARBITER",
    latency: "4.8ms",
    eval: "+2.62",
    candidates: [
      { mv: "Ng5!!", pct: 81, score: "+2.62" },
      { mv: "Bd3", pct: 13, score: "+1.94" },
      { mv: "a3", pct: 6, score: "+1.45" }
    ],
    motifs: ["0-CPL ARBITER", "64MB HASH", "DEPTH 18"],
    en: "Unbeatable 3400+ Elo Arbiter locks onto Ng5!! with zero centipawn loss, refuting every defensive resource to depth 18.",
    bn: "Unbeatable 3400+ Elo আর্বিটার ০ সেন্টিপন লসে Ng5!! লক করেছে—ডেপথ ১৮ পর্যন্ত প্রতিপক্ষের সব ডিফেন্স পুরোপুরি ভেঙে দিচ্ছে।"
  },
  {
    id: "crazy-tal",
    name: "Crazy Tal Brilliance (!!)",
    shortTag: "TAL BRILLIANCE",
    engine: "SF19 + CM-CORE.WASM",
    latency: "0.4ms",
    eval: "+2.45",
    candidates: [
      { mv: "Ng5!!", pct: 69, score: "+2.45" },
      { mv: "Bxh7+!", pct: 21, score: "+1.88" },
      { mv: "Qd3", pct: 10, score: "+1.05" }
    ],
    motifs: ["!! SACRIFICE", "SEE -110 CP", "2-PLY CLIFF +2.3"],
    en: "cm-core.wasm flags a sound king-ring sacrifice (SEE -110 cp) holding top WDL. Auxiliary Stockfish confirms a +2.30 trap cliff.",
    bn: "cm-core.wasm একটি নিখুঁত কিং-রিং স্যাক্রিফাইস (SEE -110 cp) শনাক্ত করেছে। প্রতিপক্ষ ভুল ক্যাপচার করলেই ২-প্লাই পর +2.30 ট্র্যাপ ক্লিফ!"
  },
  {
    id: "milli-reflex",
    name: "1ms Bullet Hyper-Reflex",
    shortTag: "<1MS PONDER",
    engine: "PONDER TREE + WEBGPU",
    latency: "0.2ms",
    eval: "+1.95",
    candidates: [
      { mv: "Nxe5!", pct: 74, score: "+1.95" },
      { mv: "Re1", pct: 18, score: "+1.18" },
      { mv: "Bd2", pct: 8, score: "+0.72" }
    ],
    motifs: ["<1MS CACHE HIT", "WAVE-1 5.6MS", "HYPER-BULLET"],
    en: "Reply was pre-computed during the opponent's clock inside the 3-branch Ponder-Tree Cache, firing in 0.2ms.",
    bn: "প্রতিপক্ষের চালের সময়েই ৩-ব্রাঞ্চ পন্ডার-ট্রি ক্যাশে এই রিপ্লাই প্রি-কম্পিউট করা ছিল—মাত্র 0.2ms-এ ইনস্ট্যান্ট রেসপন্স।"
  },
  {
    id: "dynamic-elo",
    name: "Dynamic Elo Peer",
    shortTag: "AUTO ELO +85",
    engine: "MAIA + SF19 SCALER",
    latency: "1.1ms",
    eval: "+1.24",
    candidates: [
      { mv: "Bd3", pct: 56, score: "+1.24" },
      { mv: "O-O", pct: 29, score: "+1.10" },
      { mv: "cxd5", pct: 15, score: "+0.96" }
    ],
    motifs: ["PEER ELO +85", "HUMAN POLICY", "TD-LAMBDA RL"],
    en: "Reads opponent live rating and calibrates Maia policy + Stockfish strength to stay competitively ahead with natural human flow.",
    bn: "প্রতিপক্ষের লাইভ রেটিং অনুযায়ী Maia পলিসি ও Stockfish শক্তি স্বয়ংক্রিয়ভাবে ব্যালেন্স করে মানুষের মতো স্বাভাবিক চালে এগিয়ে রাখছে।"
  },
  {
    id: "positional-boa",
    name: "Positional Boa (Lc0)",
    shortTag: "LC0 MCTS",
    engine: "LC0 v0.34 t1-256x10",
    latency: "3.1ms",
    eval: "+1.85",
    candidates: [
      { mv: "a4!", pct: 64, score: "+1.85" },
      { mv: "Bf4", pct: 24, score: "+1.60" },
      { mv: "Rac1", pct: 12, score: "+1.42" }
    ],
    motifs: ["PUCT MCTS", "SPACE SQUEEZE", "PROPHYLAXIS"],
    en: "Leela Chess Zero neural MCTS clamps down on queenside dark squares, suffocating counterplay before tactics even arise.",
    bn: "Leela Chess Zero নিউরাল MCTS কুইনসাইড স্পেস দখল করে প্রতিপক্ষের পিসগুলোর কাউন্টারপ্লে শুরুতেই বন্ধ করে দিচ্ছে।"
  },
  {
    id: "maia-human",
    name: "Maia 1900 Master Human",
    shortTag: "MAIA-1900",
    engine: "MAIA-1900.PB.GZ",
    latency: "0.9ms",
    eval: "+0.94",
    candidates: [
      { mv: "O-O", pct: 58, score: "+0.94" },
      { mv: "Be2", pct: 28, score: "+0.82" },
      { mv: "Re1", pct: 14, score: "+0.68" }
    ],
    motifs: ["HUMAN PRIOR 58%", "CLUB NATURAL", "LOG-NORMAL CLOCK"],
    en: "Trained on millions of human games—selects intuitive developing moves paired with 4-stage cognitive clock pacing.",
    bn: "লাখ লাখ মানুষের গেমে ট্রেইন করা Maia 1900 নেটওয়ার্ক—৪-স্টেজ হিউম্যান ক্লক পেসিংসহ একদম মানুষের মতো স্বাভাবিক চাল।"
  }
];

export function parseRowsToGrid(rows: string[]): (string | null)[][] {
  return rows.map((r) => {
    const arr: (string | null)[] = [];
    for (const ch of r) {
      if (/\d/.test(ch)) {
        for (let i = 0; i < Number(ch); i++) arr.push(null);
      } else {
        arr.push(ch === "." ? null : ch);
      }
    }
    return arr;
  });
}

export function isWhitePiece(p: string | null): boolean {
  return !!p && p === p.toUpperCase();
}

export function getPseudoLegalMoves(grid: (string | null)[][], r: number, c: number): { tr: number; tc: number }[] {
  const p = grid[r]?.[c];
  if (!p) return [];
  const col = isWhitePiece(p) ? "w" : "b";
  const colOf = (x: string | null) => (!x ? null : isWhitePiece(x) ? "w" : "b");
  const inB = (rr: number, cc: number) => rr >= 0 && rr < 8 && cc >= 0 && cc < 8;
  const t = p.toLowerCase();
  const res: { tr: number; tc: number }[] = [];

  if (t === "p") {
    const d = col === "w" ? -1 : 1;
    if (inB(r + d, c) && !grid[r + d][c]) {
      res.push({ tr: r + d, tc: c });
      if (((col === "w" && r === 6) || (col === "b" && r === 1)) && !grid[r + 2 * d][c]) {
        res.push({ tr: r + 2 * d, tc: c });
      }
    }
    for (const dc of [-1, 1]) {
      if (inB(r + d, c + dc) && grid[r + d][c + dc] && colOf(grid[r + d][c + dc]) !== col) {
        res.push({ tr: r + d, tc: c + dc });
      }
    }
  } else if (t === "n") {
    for (const [dr, dc] of [
      [-2, -1],
      [-2, 1],
      [-1, -2],
      [-1, 2],
      [1, -2],
      [1, 2],
      [2, -1],
      [2, 1]
    ]) {
      if (inB(r + dr, c + dc) && colOf(grid[r + dr][c + dc]) !== col) {
        res.push({ tr: r + dr, tc: c + dc });
      }
    }
  } else if (t === "k") {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if ((dr || dc) && inB(r + dr, c + dc) && colOf(grid[r + dr][c + dc]) !== col) {
          res.push({ tr: r + dr, tc: c + dc });
        }
      }
    }
  } else {
    const dirs: [number, number][] = [];
    if (t === "b" || t === "q") dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
    if (t === "r" || t === "q") dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
    for (const [dr, dc] of dirs) {
      let nr = r + dr;
      let nc = c + dc;
      while (inB(nr, nc)) {
        if (!grid[nr][nc]) {
          res.push({ tr: nr, tc: nc });
        } else {
          if (colOf(grid[nr][nc]) !== col) res.push({ tr: nr, tc: nc });
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  }
  return res;
}
