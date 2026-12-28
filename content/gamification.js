// ROOKAXIS v4.3 — Persistent Gamification, Opening Book Passport & Mastery Awards Engine
// Tracks XP, Grandmaster Mastery Ranks, 26 Iconic ECO Opening Books (Bronze -> Silver -> Gold),
// Puzzle Solving Streaks, Tactical Motif Mastery, and 16 Unlockable Vector Awards in `chrome.storage.local`.

globalThis.CM = globalThis.CM || {};

CM.gamify = (function () {
  function safeSend(msg) {
    if (globalThis.CM && CM.guard && typeof CM.guard.sendMessage === "function") {
      return CM.guard.sendMessage(msg);
    }
    if (typeof chrome !== "undefined" && chrome.runtime && typeof chrome.runtime.sendMessage === "function") {
      try {
        return chrome.runtime.sendMessage(msg).catch(() => null);
      } catch (e) {
        return Promise.resolve(null);
      }
    }
    return Promise.resolve(null);
  }

  // 26 Iconic Opening Books organized across 4 Passport Volumes
  const OPENING_PASSPORT_CATALOG = [
    // Volume 1: Open Games (1.e4 e5)
    { id: "ita-c50", eco: "C50", matchEcos: ["C50", "C53", "C54"], vol: "e4", name: "Italian Game", line: "1.e4 e5 2.Nf3 Nc6 3.Bc4" },
    { id: "evans-c51", eco: "C51", matchEcos: ["C51", "C52"], vol: "e4", name: "Evans Gambit", line: "1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.b4" },
    { id: "twokn-c55", eco: "C55", matchEcos: ["C55", "C57"], vol: "e4", name: "Two Knights & Fried Liver", line: "1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6" },
    { id: "ruy-c60", eco: "C60", matchEcos: ["C60", "C68", "C78", "C89"], vol: "e4", name: "Ruy Lopez (Spanish)", line: "1.e4 e5 2.Nf3 Nc6 3.Bb5" },
    { id: "berlin-c65", eco: "C65", matchEcos: ["C65", "C67"], vol: "e4", name: "Ruy Lopez: Berlin Wall", line: "1.e4 e5 2.Nf3 Nc6 3.Bb5 Nf6" },
    { id: "scotch-c44", eco: "C44", matchEcos: ["C44", "C45"], vol: "e4", name: "Scotch Game", line: "1.e4 e5 2.Nf3 Nc6 3.d4" },
    { id: "kgambit-c30", eco: "C30", matchEcos: ["C30", "C33", "C36"], vol: "e4", name: "King's Gambit", line: "1.e4 e5 2.f4" },
    { id: "petrov-c42", eco: "C42", matchEcos: ["C42", "C43"], vol: "e4", name: "Petrov's Defense", line: "1.e4 e5 2.Nf3 Nf6" },
    { id: "vienna-c25", eco: "C25", matchEcos: ["C25", "C23", "C21"], vol: "e4", name: "Vienna & Bishop's Opening", line: "1.e4 e5 2.Nc3" },

    // Volume 2: Semi-Open Fighting Defenses (1.e4)
    { id: "sic-b20", eco: "B20", matchEcos: ["B20", "B23", "B30", "B40", "B50", "B80"], vol: "semi", name: "Sicilian Defense", line: "1.e4 c5 2.Nf3" },
    { id: "najdorf-b90", eco: "B90", matchEcos: ["B90"], vol: "semi", name: "Sicilian: Najdorf", line: "1.e4 c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3 a6" },
    { id: "dragon-b70", eco: "B70", matchEcos: ["B70", "B33"], vol: "semi", name: "Sicilian: Dragon & Sveshnikov", line: "1.e4 c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3 g6" },
    { id: "alapin-b22", eco: "B22", matchEcos: ["B22", "B21"], vol: "semi", name: "Sicilian: Alapin & Morra", line: "1.e4 c5 2.c3" },
    { id: "french-c00", eco: "C00", matchEcos: ["C00", "C01", "C02", "C03", "C11", "C15"], vol: "semi", name: "French Defense", line: "1.e4 e6 2.d4 d5" },
    { id: "caro-b10", eco: "B10", matchEcos: ["B10", "B12", "B13", "B14", "B18"], vol: "semi", name: "Caro-Kann Defense", line: "1.e4 c6 2.d4 d5" },
    { id: "scandi-b01", eco: "B01", matchEcos: ["B01", "B02"], vol: "semi", name: "Scandinavian & Alekhine", line: "1.e4 d5" },
    { id: "pirc-b07", eco: "B07", matchEcos: ["B07", "B06", "C41"], vol: "semi", name: "Pirc & Modern Defense", line: "1.e4 d6 2.d4 Nf6 3.Nc3 g6" },

    // Volume 3: Queen's Pawn & Indian Systems (1.d4)
    { id: "qg-d06", eco: "D06", matchEcos: ["D06", "D20", "D30", "D00"], vol: "d4", name: "Queen's Gambit", line: "1.d4 d5 2.c4" },
    { id: "slav-d10", eco: "D10", matchEcos: ["D10", "D43"], vol: "d4", name: "Slav & Semi-Slav", line: "1.d4 d5 2.c4 c6" },
    { id: "london-d02", eco: "D02", matchEcos: ["D02", "A45"], vol: "d4", name: "London & Trompowsky", line: "1.d4 d5 2.Nf3 Nf6 3.Bf4" },
    { id: "catalan-e00", eco: "E00", matchEcos: ["E00", "E11", "E12"], vol: "d4", name: "Catalan & Queen's Indian", line: "1.d4 Nf6 2.c4 e6 3.g3" },
    { id: "nimzo-e20", eco: "E20", matchEcos: ["E20"], vol: "d4", name: "Nimzo-Indian Defense", line: "1.d4 Nf6 2.c4 e6 3.Nc3 Bb4" },
    { id: "kid-e60", eco: "E60", matchEcos: ["E60", "E70", "A56", "A57"], vol: "d4", name: "King's Indian & Benoni", line: "1.d4 Nf6 2.c4 g6 3.Nc3 Bg7" },
    { id: "grunfeld-d80", eco: "D80", matchEcos: ["D80"], vol: "d4", name: "Grunfeld Defense", line: "1.d4 Nf6 2.c4 g6 3.Nc3 d5" },

    // Volume 4: Flank & Hypermodern
    { id: "english-a10", eco: "A10", matchEcos: ["A10", "A20", "A30"], vol: "flank", name: "English Opening", line: "1.c4 e5" },
    { id: "reti-a04", eco: "A04", matchEcos: ["A04", "A07", "A01", "A02", "A80"], vol: "flank", name: "Reti, KIA & Hypermodern", line: "1.Nf3 d5 2.g3" }
  ];

  // 16 Unlockable Chess Mastery Awards (pure SVG icon keys — zero emojis!)
  const AWARDS_CATALOG = [
    { id: "first-puzzle", icon: "spark", title: "Tactical Initiate", desc: "Solve or complete your first tactical puzzle", xp: 40 },
    { id: "puzzle-streak-5", icon: "bolt", title: "Sharp-Shooter V", desc: "Reach a 5-puzzle solving streak", xp: 75 },
    { id: "puzzle-streak-15", icon: "flame", title: "GM Tactician XV", desc: "Reach a 15-puzzle solving streak", xp: 160 },
    { id: "puzzle-25", icon: "target", title: "Puzzle Centurion", desc: "Solve 25 tactical puzzles", xp: 200 },
    { id: "brilliant-sac", icon: "diamond", title: "Tal's Spark (!!)", desc: "Execute or solve a sound Brilliant Sacrifice (!!)", xp: 90 },
    { id: "royal-fork", icon: "knight", title: "Knight's Trident", desc: "Uncover a tactical Fork combination", xp: 50 },
    { id: "pin-master", icon: "crosshair", title: "X-Ray Skewer", desc: "Uncover a Pin, Skewer, or Discovered Attack", xp: 50 },
    { id: "back-rank", icon: "rook", title: "Corridor Assassin", desc: "Spot a decisive Back-Rank tactical strike", xp: 65 },
    { id: "king-hunter", icon: "crown", title: "King-Ring Storm", desc: "Deliver a forced checkmate or King-Ring hit", xp: 70 },
    { id: "underpromo", icon: "star", title: "Underpromotion Virtuoso", desc: "Find a winning Knight/Rook/Bishop underpromotion", xp: 125 },
    { id: "book-explorer-5", icon: "book", title: "Opening Collector", desc: "Unlock 5 distinct Opening Books in Passport", xp: 80 },
    { id: "book-scholar-12", icon: "library", title: "ECO Encyclopedist", desc: "Unlock 12 Opening Books across Passport volumes", xp: 150 },
    { id: "sicilian-spec", icon: "shield", title: "Sicilian Specialist", desc: "Unlock 3 Sicilian Defense Opening Books", xp: 100 },
    { id: "endgame-surgeon", icon: "compass", title: "Syzygy Surgeon", desc: "Master a <=7-piece Syzygy Tablebase endgame", xp: 85 },
    { id: "precision-95", icon: "medal", title: "Zero-Blunder Immortal", desc: "Finish a game with >=95% accuracy & 0 blunders", xp: 140 },
    { id: "veteran-10", icon: "trophy", title: "Arena Laureate", desc: "Complete 10 full analyzed games", xp: 160 }
  ];

  const RANKS = [
    { minLv: 1, title: "Club Tactician" },
    { minLv: 3, title: "Candidate Master" },
    { minLv: 5, title: "FIDE Master" },
    { minLv: 8, title: "International Master" },
    { minLv: 12, title: "Grandmaster" },
    { minLv: 17, title: "Super-GM Laureate" }
  ];

  const DEFAULT_STATE = {
    version: 1,
    xp: 0,
    puzzlesSolved: 0,
    puzzleStreak: 0,
    bestPuzzleStreak: 0,
    gamesCompleted: 0,
    motifsFound: {
      sacrifice: 0,
      fork: 0,
      pin: 0,
      backRank: 0,
      kingRing: 0,
      underpromo: 0,
      tablebase: 0
    },
    books: {}, // bookId -> { count, unlockedAt, lastEco }
    awards: {}, // awardId -> { unlockedAt }
    recentUnlocks: [] // [{ kind: 'award'|'book', id, title, xp, at }]
  };

  let state = JSON.parse(JSON.stringify(DEFAULT_STATE));
  let loaded = false;
  let lastOpeningGameKey = "";
  let lastPuzzleFenSolved = "";
  let lastMotifFenKey = "";
  let unlockListeners = [];

  function cloneState(raw) {
    if (!raw || typeof raw !== "object") return JSON.parse(JSON.stringify(DEFAULT_STATE));
    return {
      version: 1,
      xp: Math.max(0, Number(raw.xp) || 0),
      puzzlesSolved: Math.max(0, Number(raw.puzzlesSolved) || 0),
      puzzleStreak: Math.max(0, Number(raw.puzzleStreak) || 0),
      bestPuzzleStreak: Math.max(0, Number(raw.bestPuzzleStreak) || 0),
      gamesCompleted: Math.max(0, Number(raw.gamesCompleted) || 0),
      motifsFound: Object.assign({}, DEFAULT_STATE.motifsFound, raw.motifsFound || {}),
      books: Object.assign({}, raw.books || {}),
      awards: Object.assign({}, raw.awards || {}),
      recentUnlocks: Array.isArray(raw.recentUnlocks) ? raw.recentUnlocks.slice(-12) : []
    };
  }

  async function load() {
    const res = await safeSend({ type: "getGamification" });
    if (res && res.gamification) {
      state = cloneState(res.gamification);
      loaded = true;
    }
    return getSnapshot();
  }

  async function persist() {
    await safeSend({ type: "saveGamification", gamification: state });
  }

  function onUnlock(fn) {
    if (typeof fn === "function") unlockListeners.push(fn);
  }

  function emitUnlocks(events) {
    if (!events || !events.length) return;
    for (const ev of events) {
      for (const fn of unlockListeners) {
        try {
          fn(ev);
        } catch (e) {}
      }
    }
  }

  function computeLevelInfo(xp) {
    let lv = 1;
    let rem = Math.max(0, Math.floor(xp || 0));
    let need = 100;
    while (rem >= need && lv < 50) {
      rem -= need;
      lv++;
      need = Math.round(100 + (lv - 1) * 45);
    }
    let rankTitle = RANKS[0].title;
    for (const r of RANKS) {
      if (lv >= r.minLv) rankTitle = r.title;
    }
    return {
      level: lv,
      rankTitle,
      xpInLevel: rem,
      xpForNext: need,
      progressPct: Math.min(100, Math.round((rem / Math.max(1, need)) * 100)),
      totalXp: Math.floor(xp || 0)
    };
  }

  function bookTierFromCount(count) {
    const c = Number(count) || 0;
    if (c <= 0) return { tier: "locked", label: "Locked", nextAt: 1 };
    if (c < 3) return { tier: "unlocked", label: "Unlocked", nextAt: 3 };
    if (c < 7) return { tier: "bronze", label: "Bronze", nextAt: 7 };
    if (c < 15) return { tier: "silver", label: "Silver", nextAt: 15 };
    return { tier: "gold", label: "Mastered", nextAt: null };
  }

  function tryUnlockAward(awardId, bucket) {
    if (state.awards[awardId]) return false;
    const meta = AWARDS_CATALOG.find((a) => a.id === awardId);
    if (!meta) return false;
    const now = Date.now();
    state.awards[awardId] = { unlockedAt: now };
    state.xp += meta.xp;
    const ev = {
      kind: "award",
      id: meta.id,
      icon: meta.icon,
      title: meta.title,
      subtitle: meta.desc,
      xp: meta.xp,
      at: now
    };
    state.recentUnlocks.push(ev);
    if (state.recentUnlocks.length > 12) state.recentUnlocks.shift();
    if (bucket) bucket.push(ev);
    return true;
  }

  function checkCollectionAwards(bucket) {
    const unlockedIds = Object.keys(state.books).filter((k) => state.books[k] && state.books[k].count > 0);
    if (unlockedIds.length >= 5) tryUnlockAward("book-explorer-5", bucket);
    if (unlockedIds.length >= 12) tryUnlockAward("book-scholar-12", bucket);

    const sicilianIds = ["sic-b20", "najdorf-b90", "dragon-b70", "alapin-b22"];
    const sicCount = sicilianIds.filter((id) => state.books[id] && state.books[id].count > 0).length;
    if (sicCount >= 3) tryUnlockAward("sicilian-spec", bucket);
  }

  function findBookForEco(eco) {
    if (!eco || eco === "A00") return null;
    const clean = String(eco).toUpperCase().trim();
    // Exact match first
    for (const b of OPENING_PASSPORT_CATALOG) {
      if (b.matchEcos.includes(clean)) return b;
    }
    // Prefix range fallback (e.g. C58 -> twokn-c55, B92 -> najdorf-b90, C70 -> ruy-c60)
    const letter = clean.charAt(0);
    const num = parseInt(clean.slice(1), 10);
    if (Number.isNaN(num)) return null;
    if (letter === "C") {
      if (num >= 60 && num <= 99) return OPENING_PASSPORT_CATALOG.find((b) => b.id === "ruy-c60");
      if (num >= 50 && num <= 54) return OPENING_PASSPORT_CATALOG.find((b) => b.id === "ita-c50");
      if (num >= 55 && num <= 59) return OPENING_PASSPORT_CATALOG.find((b) => b.id === "twokn-c55");
      if (num >= 30 && num <= 39) return OPENING_PASSPORT_CATALOG.find((b) => b.id === "kgambit-c30");
      if (num >= 0 && num <= 19) return OPENING_PASSPORT_CATALOG.find((b) => b.id === "french-c00");
    } else if (letter === "B") {
      if (num >= 90 && num <= 99) return OPENING_PASSPORT_CATALOG.find((b) => b.id === "najdorf-b90");
      if (num >= 70 && num <= 79) return OPENING_PASSPORT_CATALOG.find((b) => b.id === "dragon-b70");
      if (num >= 20 && num <= 89) return OPENING_PASSPORT_CATALOG.find((b) => b.id === "sic-b20");
      if (num >= 10 && num <= 19) return OPENING_PASSPORT_CATALOG.find((b) => b.id === "caro-b10");
    } else if (letter === "D") {
      if (num >= 70 && num <= 99) return OPENING_PASSPORT_CATALOG.find((b) => b.id === "grunfeld-d80");
      if (num >= 10 && num <= 19) return OPENING_PASSPORT_CATALOG.find((b) => b.id === "slav-d10");
      if (num >= 0 && num <= 69) return OPENING_PASSPORT_CATALOG.find((b) => b.id === "qg-d06");
    } else if (letter === "E") {
      if (num >= 60 && num <= 99) return OPENING_PASSPORT_CATALOG.find((b) => b.id === "kid-e60");
      if (num >= 20 && num <= 59) return OPENING_PASSPORT_CATALOG.find((b) => b.id === "nimzo-e20");
      return OPENING_PASSPORT_CATALOG.find((b) => b.id === "catalan-e00");
    } else if (letter === "A") {
      if (num >= 10 && num <= 39) return OPENING_PASSPORT_CATALOG.find((b) => b.id === "english-a10");
      if (num >= 45 && num <= 50) return OPENING_PASSPORT_CATALOG.find((b) => b.id === "london-d02");
      return OPENING_PASSPORT_CATALOG.find((b) => b.id === "reti-a04");
    }
    return null;
  }

  // Called when an ECO opening is played/studied on the board
  function observeOpening(eco, openingName, sessionSig) {
    const book = findBookForEco(eco);
    if (!book) return null;
    const dedupKey = book.id + "|" + (sessionSig || "");
    if (dedupKey === lastOpeningGameKey) return null;
    lastOpeningGameKey = dedupKey;

    const unlocks = [];
    const prev = state.books[book.id] || { count: 0, unlockedAt: 0, lastEco: eco };
    const prevTier = bookTierFromCount(prev.count).tier;
    const nextCount = prev.count + 1;
    const now = Date.now();
    state.books[book.id] = {
      count: nextCount,
      unlockedAt: prev.unlockedAt || now,
      lastEco: eco
    };
    const nextTierObj = bookTierFromCount(nextCount);

    if (prev.count === 0) {
      state.xp += 35;
      const ev = {
        kind: "book",
        id: book.id,
        icon: "book",
        title: "Book Unlocked: " + book.name,
        subtitle: book.eco + " · " + book.line,
        xp: 35,
        at: now
      };
      state.recentUnlocks.push(ev);
      if (state.recentUnlocks.length > 12) state.recentUnlocks.shift();
      unlocks.push(ev);
    } else if (nextTierObj.tier !== prevTier) {
      state.xp += 20;
      const ev = {
        kind: "book-tier",
        id: book.id,
        icon: "book",
        title: book.name + " · " + nextTierObj.label,
        subtitle: "Played " + nextCount + "x (" + book.eco + ")",
        xp: 20,
        at: now
      };
      unlocks.push(ev);
    } else {
      state.xp += 6;
    }

    checkCollectionAwards(unlocks);
    persist();
    emitUnlocks(unlocks);
    return { book, unlocks, snapshot: getSnapshot() };
  }

  // Called when engine finds/plays tactical motifs, sacrifices, underpromotions, or tablebase wins
  function observeTacticalMove(params) {
    if (!params || !params.fen || !params.bestUci) return null;
    const key = params.fen + "|" + params.bestUci;
    if (key === lastMotifFenKey) return null;
    lastMotifFenKey = key;

    const unlocks = [];
    let changed = false;
    const tac = params.tactics || {};
    const uci = String(params.bestUci || "");

    if (params.isBrilliant) {
      state.motifsFound.sacrifice = (state.motifsFound.sacrifice || 0) + 1;
      state.xp += 12;
      changed = true;
      tryUnlockAward("brilliant-sac", unlocks);
    }
    if (tac.hasFork) {
      state.motifsFound.fork = (state.motifsFound.fork || 0) + 1;
      changed = true;
      tryUnlockAward("royal-fork", unlocks);
    }
    if (tac.hasPinSkewer || tac.hasDiscovered) {
      state.motifsFound.pin = (state.motifsFound.pin || 0) + 1;
      changed = true;
      tryUnlockAward("pin-master", unlocks);
    }
    if (tac.hasBackRank) {
      state.motifsFound.backRank = (state.motifsFound.backRank || 0) + 1;
      changed = true;
      tryUnlockAward("back-rank", unlocks);
    }
    if (tac.hasKingRing || params.isMate) {
      state.motifsFound.kingRing = (state.motifsFound.kingRing || 0) + 1;
      changed = true;
      tryUnlockAward("king-hunter", unlocks);
    }
    if (uci.length >= 5 && ["n", "r", "b"].includes(uci.charAt(4).toLowerCase())) {
      state.motifsFound.underpromo = (state.motifsFound.underpromo || 0) + 1;
      state.xp += 18;
      changed = true;
      tryUnlockAward("underpromo", unlocks);
    }
    if (params.usedTablebase) {
      state.motifsFound.tablebase = (state.motifsFound.tablebase || 0) + 1;
      state.xp += 10;
      changed = true;
      tryUnlockAward("endgame-surgeon", unlocks);
    }

    if (changed || unlocks.length) {
      persist();
      emitUnlocks(unlocks);
    }
    return unlocks;
  }

  // Called when a Chess.com / Lichess tactical puzzle is solved!
  function recordPuzzleSolved(puzzleFen, extraXp) {
    const sig = puzzleFen || "puz-" + Date.now();
    if (sig === lastPuzzleFenSolved) return getSnapshot();
    lastPuzzleFenSolved = sig;

    const unlocks = [];
    state.puzzlesSolved += 1;
    state.puzzleStreak += 1;
    if (state.puzzleStreak > state.bestPuzzleStreak) {
      state.bestPuzzleStreak = state.puzzleStreak;
    }
    const streakBonus = Math.min(25, state.puzzleStreak * 2);
    state.xp += (Number(extraXp) || 22) + streakBonus;

    tryUnlockAward("first-puzzle", unlocks);
    if (state.puzzleStreak >= 5) tryUnlockAward("puzzle-streak-5", unlocks);
    if (state.puzzleStreak >= 15) tryUnlockAward("puzzle-streak-15", unlocks);
    if (state.puzzlesSolved >= 25) tryUnlockAward("puzzle-25", unlocks);

    persist();
    emitUnlocks(unlocks);
    return getSnapshot();
  }

  function recordPuzzleFailed() {
    if (state.puzzleStreak > 0) {
      state.puzzleStreak = 0;
      persist();
    }
    return getSnapshot();
  }

  function recordGameCompleted(params) {
    params = params || {};
    const unlocks = [];
    state.gamesCompleted += 1;
    const won = params.outcome === "win";
    state.xp += won ? 45 : params.outcome === "draw" ? 20 : 12;

    if (params.accuracy != null && Number(params.accuracy) >= 95 && Number(params.blunders || 0) === 0) {
      tryUnlockAward("precision-95", unlocks);
    }
    if (state.gamesCompleted >= 10) {
      tryUnlockAward("veteran-10", unlocks);
    }
    if (params.eco && params.eco !== "A00") {
      observeOpening(params.eco, "", "end-" + state.gamesCompleted);
    }

    persist();
    emitUnlocks(unlocks);
    return getSnapshot();
  }

  function getSnapshot() {
    const lv = computeLevelInfo(state.xp);
    const booksList = OPENING_PASSPORT_CATALOG.map((b) => {
      const rec = state.books[b.id] || { count: 0, unlockedAt: 0, lastEco: b.eco };
      const tierInfo = bookTierFromCount(rec.count);
      return {
        id: b.id,
        eco: b.eco,
        vol: b.vol,
        name: b.name,
        line: b.line,
        count: rec.count,
        unlocked: rec.count > 0,
        tier: tierInfo.tier,
        tierLabel: tierInfo.label,
        nextAt: tierInfo.nextAt
      };
    });
    const booksUnlocked = booksList.filter((b) => b.unlocked).length;

    const awardsList = AWARDS_CATALOG.map((a) => {
      const rec = state.awards[a.id] || null;
      return {
        id: a.id,
        icon: a.icon,
        title: a.title,
        desc: a.desc,
        xp: a.xp,
        unlocked: !!rec,
        unlockedAt: rec ? rec.unlockedAt : 0
      };
    });
    const awardsUnlocked = awardsList.filter((a) => a.unlocked).length;

    return {
      loaded,
      level: lv.level,
      rankTitle: lv.rankTitle,
      totalXp: lv.totalXp,
      xpInLevel: lv.xpInLevel,
      xpForNext: lv.xpForNext,
      progressPct: lv.progressPct,
      puzzlesSolved: state.puzzlesSolved,
      puzzleStreak: state.puzzleStreak,
      bestPuzzleStreak: state.bestPuzzleStreak,
      gamesCompleted: state.gamesCompleted,
      booksUnlocked,
      booksTotal: OPENING_PASSPORT_CATALOG.length,
      awardsUnlocked,
      awardsTotal: AWARDS_CATALOG.length,
      books: booksList,
      awards: awardsList,
      recentUnlocks: state.recentUnlocks.slice().reverse()
    };
  }

  async function resetAll() {
    state = JSON.parse(JSON.stringify(DEFAULT_STATE));
    lastOpeningGameKey = "";
    lastPuzzleFenSolved = "";
    lastMotifFenKey = "";
    await safeSend({ type: "resetGamification" });
    return getSnapshot();
  }

  return {
    OPENING_PASSPORT_CATALOG,
    AWARDS_CATALOG,
    load,
    onUnlock,
    observeOpening,
    observeTacticalMove,
    recordPuzzleSolved,
    recordPuzzleFailed,
    recordGameCompleted,
    getSnapshot,
    resetAll
  };
})();
