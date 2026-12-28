// ROOKAXIS v4.0 — Context-Guarded Master Controller
// Orchestrates:
//   - Instant Wave-1 (< 15 ms) WebGPU (NVIDIA MX350) / SIMD Fast-MCTS 1st-Think Preview
//   - Wave-2/3 Stockfish 19 + Lc0/Maia + Local PC GPU Hub with Hard Watchdog (Zero Infinite Spinner)
//   - Persistent Cross-Game Reinforcement Learning (RL) & Automatic Dynamic Elo Scaling
//   - Full 7-Piece Syzygy Endgame Tablebases + Offline Endgame Fallback
//   - Self-Healing 3-Attempt Auto-Move Retry Loop (Zero Single-Shot Lockout)

globalThis.CM = globalThis.CM || {};

CM.app = (function () {
  "use strict";
  const guard = CM.guard;
  const engine = CM.engine;
  const cortex = CM.cortex;
  const mcts = CM.mcts;
  const rl = CM.rl;
  const elo = CM.elo;
  const explainer = CM.explainer;
  const moves = CM.moves;
  const arrows = CM.arrows;
  const evalbar = CM.evalbar;
  const intel = CM.intel;
  const gamify = CM.gamify;
  const clock = CM.clock;
  const ui = CM.ui;

  const st = {
    settings: null,
    engineState: null,
    progress: null,
    offscreenInfo: null,
    localHub: null,
    pageState: null,
    boardPresent: false,
    isPuzzle: false,
    puzzleSolved: false,
    puzzleFailed: false,
    wasPuzzleSolved: false,
    wasPuzzleFailed: false,
    puzzleStartFen: null,
    puzzleSteps: [],
    gamifySnap: null,
    sessionId: 1,
    uiReady: false,
    myColor: null,
    turn: null,
    fen: null,
    sans: [],
    flipped: false,
    gameOver: false,
    wasGameOver: false,
    plies: 0,
    lastPlies: 0,
    lastAnalyzedKey: null,
    lastPonderedFen: null,
    warmTried: false,
    lastResult: null,
    lastResultFen: null,
    lastTiming: null,
    lastWdl: null,
    lastCloudFen: null,
    currentOpeningEco: "A00",
    inBook: false,
    tablebaseInfo: null,
    tablebaseBest: null,
    dynamicProfile: null,
    rlSummary: null,
    lastEvalHintCp: 0,
    lastMovesLeft: null,
    oppJustBlundered: false,
    searchStartedAt: 0,
    clocks: null,
    minObservedMyClockMs: null,
    autoMovedFen: null,
    autoRetryFen: null,
    autoRetryCount: 0,
    autoBusy: false
  };

  let autoTimer = null;
  let retryTimer = null;
  let waitAnimTimer = null;

  const setTimer = (fn, ms) => (guard ? guard.setTimeout(fn, ms) : setTimeout(fn, ms));
  const clearTimer = (id) => (guard ? guard.clearTimeout(id) : clearTimeout(id));
  const setTick = (fn, ms) => (guard ? guard.setInterval(fn, ms) : setInterval(fn, ms));
  const clearTick = (id) => (guard ? guard.clearInterval(id) : clearInterval(id));
  const onDom = (target, type, fn, opts) =>
    guard ? guard.addListener(target, type, fn, opts) : target.addEventListener(type, fn, opts);

  function send(msg) {
    if (guard && typeof guard.sendMessage === "function") {
      return guard.sendMessage(msg);
    }
    try {
      return chrome.runtime.sendMessage(msg).catch(() => null);
    } catch (e) {
      return Promise.resolve(null);
    }
  }

  const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  const BOARD_SEL = "wc-chess-board, chess-board, cg-board";

  function clearWaitTimers() {
    if (autoTimer) {
      clearTimer(autoTimer);
      autoTimer = null;
    }
    if (retryTimer) {
      clearTimer(retryTimer);
      retryTimer = null;
    }
    if (waitAnimTimer) {
      clearTick(waitAnimTimer);
      waitAnimTimer = null;
    }
    ui.setWaitProgress(0, false);
  }

  function countPieces(fen) {
    if (!fen) return 32;
    const b = String(fen).split(" ")[0] || "";
    return b.replace(/[^pnbrqkPNBRQK]/g, "").length;
  }

  let cachedBoardEl = null;

  function pickLargestVisibleBoard(nodeList) {
    let best = null;
    let bestArea = 0;
    if (!nodeList) return null;
    for (let i = 0; i < nodeList.length; i++) {
      const el = nodeList[i];
      if (!el || !el.getBoundingClientRect) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 140 || r.height < 140) continue;
      const area = r.width * r.height;
      if (area > bestArea) {
        bestArea = area;
        best = el;
      }
    }
    return best;
  }

  function findBoardNode() {
    if (cachedBoardEl && cachedBoardEl.isConnected) {
      const r = cachedBoardEl.getBoundingClientRect();
      if (r.width >= 140 && r.height >= 140) return cachedBoardEl;
    }
    try {
      const direct = pickLargestVisibleBoard(document.querySelectorAll(BOARD_SEL));
      if (direct) {
        cachedBoardEl = direct;
        return direct;
      }
    } catch (e) {}
    let examined = 0;
    const roots = [document];
    while (roots.length && examined < 220) {
      const root = roots.pop();
      let found;
      try {
        found = pickLargestVisibleBoard(root.querySelectorAll(BOARD_SEL));
      } catch (e) {
        continue;
      }
      if (found) {
        cachedBoardEl = found;
        return found;
      }
      let all;
      try {
        all = root.getElementsByTagName("*");
      } catch (e) {
        continue;
      }
      for (let i = 0; i < all.length && examined < 220; i++) {
        examined++;
        const n = all[i];
        if (n.shadowRoot && n.tagName && n.tagName.indexOf("-") !== -1) roots.push(n.shadowRoot);
      }
    }
    cachedBoardEl = null;
    return null;
  }

  function gamePagePresent() {
    const path = (typeof location !== "undefined" && location.pathname) || "";
    const isDashboardHome = /^\/(home|today)\/?$/i.test(path);
    const hasGameLayout = !!(
      document.getElementById("board-layout-player-top") ||
      document.getElementById("board-layout-player-bottom") ||
      document.querySelector(
        "wc-simple-move-list, .play-controller-moveList, vertical-move-list, .moves, l4x, rm6, .round__app, .puzzle-layout, .puzzle__board, .daily-puzzle-component"
      )
    );
    if (isDashboardHome && !hasGameLayout) return false;
    return !!(findBoardNode() || hasGameLayout);
  }

  function domFlipped() {
    const el = arrows.boardEl();
    if (!el) return false;
    const prev = CM.flippedHint;
    CM.flippedHint = null;
    let f = false;
    try {
      f = arrows.detectFlipped(el);
    } catch (e) {}
    CM.flippedHint = prev;
    return !!f;
  }

  function detectColor(ps) {
    if (st.settings && st.settings.color && st.settings.color !== "auto") return st.settings.color;
    if (ps && (ps.myColor === "w" || ps.myColor === "b")) return ps.myColor;
    return st.flipped ? "b" : "w";
  }

  function uciToMove(uci) {
    if (!uci || !/^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(uci)) return null;
    const s = uci.toLowerCase();
    return { from: s.slice(0, 2), to: s.slice(2, 4), promotion: s.length >= 5 ? s.charAt(4) : null };
  }

  function applyMoveGetFen(fen, uci) {
    if (!fen || !uci || uci.length < 4) return null;
    try {
      const g = new Chess(fen);
      const from = uci.slice(0, 2);
      const to = uci.slice(2, 4);
      const promo = uci.length >= 5 ? uci.charAt(4) : undefined;
      let m = null;
      try {
        m = g.move(promo ? { from, to, promotion: promo } : { from, to });
      } catch (e) {}
      if (!m && !promo) {
        try {
          m = g.move({ from, to, promotion: "q" });
        } catch (e) {}
      }
      return m ? g.fen() : null;
    } catch (e) {
      return null;
    }
  }

  function uciToSan(uci, fen) {
    if (!uci || !fen) return uci || "";
    try {
      const g = new Chess(fen);
      const from = uci.slice(0, 2);
      const to = uci.slice(2, 4);
      const promo = uci.length >= 5 ? uci.charAt(4) : undefined;
      let m = null;
      try {
        m = g.move(promo ? { from, to, promotion: promo } : { from, to });
      } catch (e) {}
      if (!m && !promo) {
        try {
          m = g.move({ from, to, promotion: "q" });
        } catch (e) {}
      }
      return m ? m.san : uci;
    } catch (e) {
      return uci;
    }
  }

  // Multi-Move Forced Combination Step Extractor for Tactical Puzzles & Mate Sequences
  function buildPuzzleSolutionSteps(pvList, fen, solverColor, maxPlies) {
    if (!Array.isArray(pvList) || !pvList.length || !fen) return [];
    try {
      const g = new Chess(fen);
      const steps = [];
      const limit = Math.min(maxPlies || 5, pvList.length);
      let solverStepNum = 0;
      for (let i = 0; i < limit; i++) {
        const uci = pvList[i];
        if (!uci || uci.length < 4) break;
        const turn = g.turn();
        const from = uci.slice(0, 2);
        const to = uci.slice(2, 4);
        const promo = uci.length >= 5 ? uci.charAt(4).toLowerCase() : undefined;
        let m = null;
        try {
          m = g.move(promo ? { from, to, promotion: promo } : { from, to });
        } catch (e) {}
        if (!m && !promo) {
          try {
            m = g.move({ from, to, promotion: "q" });
          } catch (e) {}
        }
        if (!m) break;
        const isSolver = !solverColor || turn === solverColor;
        if (isSolver) solverStepNum++;
        const isUnderpromo = !!(promo && promo !== "q");
        steps.push({
          idx: i + 1,
          stepNum: isSolver ? solverStepNum : null,
          isSolver,
          uci,
          san: m.san,
          promo: promo ? promo.toUpperCase() : null,
          isUnderpromo,
          isCheckmate: /#$/.test(m.san || "")
        });
      }
      return steps;
    } catch (e) {
      return [];
    }
  }

  function pvToSanSequence(pvList, fen, maxPlies) {
    if (!Array.isArray(pvList) || !pvList.length || !fen) return "";
    try {
      const g = new Chess(fen);
      const out = [];
      const limit = Math.min(maxPlies || 5, pvList.length);
      for (let i = 0; i < limit; i++) {
        const uci = pvList[i];
        if (!uci || uci.length < 4) break;
        const from = uci.slice(0, 2);
        const to = uci.slice(2, 4);
        const promotion = uci.length >= 5 ? uci.charAt(4) : undefined;
        let m = null;
        try {
          m = g.move(promotion ? { from, to, promotion } : { from, to });
        } catch (e) {}
        if (!m && !promotion) {
          try {
            m = g.move({ from, to, promotion: "q" });
          } catch (e) {}
        }
        if (!m) break;
        out.push(m.san);
      }
      return out.join(" ");
    } catch (e) {
      return pvList.slice(0, maxPlies || 5).join(" ");
    }
  }

  function formatPerspectiveScore(score, sideToMove) {
    if (!score) return "";
    const flipSign = st.myColor && sideToMove && st.myColor !== sideToMove ? -1 : 1;
    if (typeof score.mate === "number") {
      const m = score.mate * flipSign;
      return (m > 0 ? "+M" : "-M") + Math.abs(m);
    }
    if (typeof score.cp === "number") {
      const cp = score.cp * flipSign;
      const v = cp / 100;
      return (v > 0 ? "+" : "") + v.toFixed(2);
    }
    return "";
  }

  function toWhiteScore(score, sideToMove) {
    if (!score) return null;
    const sign = sideToMove === "b" ? -1 : 1;
    if (typeof score.mate === "number") return { mate: score.mate * sign };
    if (typeof score.cp === "number") return { cp: score.cp * sign };
    return null;
  }

  function perspectiveWdl(wdl, sideToMove) {
    if (!wdl) return null;
    if (st.myColor && sideToMove && st.myColor !== sideToMove) {
      return { w: wdl.l, d: wdl.d, l: wdl.w };
    }
    return wdl;
  }

  function formatCompactNodes(n) {
    if (!n) return "0n";
    if (n >= 1000000) return (n / 1000000).toFixed(1) + "Mn";
    if (n >= 1000) return (n / 1000).toFixed(1) + "kn";
    return n + "n";
  }

  function buildBoardArrows(result, fen, sideToMove) {
    const list = [];
    if (!st.settings || !st.settings.enabled || st.settings.hiddenStealth) return list;

    const best = result.best;
    const arrowCount = Math.max(1, Math.min(5, Number(st.settings.arrows) || 3));
    const lines = result.lines || {};
    const pv1 = lines[1] || null;
    const score1 = pv1 ? formatPerspectiveScore(pv1.score, sideToMove) : "";

    const first = uciToMove(best);
    if (first) {
      let topLabel = score1 || "#1";
      if (result.wave === 1 && result.partial) {
        topLabel = "1ST " + (score1 || "");
      } else if (result.isBrilliant) {
        topLabel = "!! " + (score1 || "");
      } else if (result.isVenomousTrap && result.trapInfo) {
        topLabel = "TRAP " + result.trapInfo.trapProbPct + "%";
      } else if (result.engine === "tri") {
        topLabel = (result.consensus ? "3-LOCK " : "TRI ") + (score1 || "");
      } else if (result.engine === "fusion" && result.consensus) {
        topLabel = "LOCK " + (score1 || "");
      } else if (result.engine === "lc0") {
        topLabel = "Lc0 " + (score1 || "");
      }
      list.push({
        from: first.from,
        to: first.to,
        rank: 1,
        role: result.engine === "lc0" ? "lc0" : "primary",
        isBrilliant: !!result.isBrilliant,
        isVenomousTrap: !!result.isVenomousTrap,
        label: topLabel.trim()
      });
    }

    if (
      (result.engine === "fusion" || result.engine === "tri") &&
      result.lcBest &&
      result.sfBest &&
      result.lcBest !== result.sfBest
    ) {
      const altUci = result.lcBest === best ? result.sfBest : result.lcBest;
      const isAltLc0 = altUci === result.lcBest;
      const altMv = uciToMove(altUci);
      if (altMv && !list.some((x) => x.from === altMv.from && x.to === altMv.to)) {
        const snap = isAltLc0 ? result.lc0Snapshot : result.sfSnapshot;
        const altPv1 = snap && snap.lines ? snap.lines[1] : null;
        const altSc = altPv1 ? formatPerspectiveScore(altPv1.score, sideToMove) : "";
        list.push({
          from: altMv.from,
          to: altMv.to,
          rank: 2,
          role: isAltLc0 ? "lc0" : "secondary",
          label: ((isAltLc0 ? "Lc0 " : "SF19 ") + altSc).trim()
        });
      }
    }

    for (let i = 2; i <= arrowCount; i++) {
      const ln = lines[i];
      if (!ln || !ln.pv || !ln.pv.length) continue;
      const mv = uciToMove(ln.pv[0]);
      if (!mv) continue;
      if (list.some((x) => x.from === mv.from && x.to === mv.to)) continue;
      const sc = formatPerspectiveScore(ln.score, sideToMove);
      list.push({
        from: mv.from,
        to: mv.to,
        rank: i,
        role: "multipv",
        label: sc || "#" + i
      });
    }

    if (st.settings.showThreat) {
      const threatUci =
        sideToMove === st.myColor
          ? result.ponder || (pv1 && pv1.pv && pv1.pv[1])
          : best;
      const tMv = uciToMove(threatUci);
      if (tMv && !(sideToMove !== st.myColor && first && tMv.from === first.from && tMv.to === first.to)) {
        list.push({
          from: tMv.from,
          to: tMv.to,
          rank: 9,
          role: "threat",
          dashed: true,
          label: "Threat"
        });
      }
    }

    return list;
  }

  function refreshExplainCard(fen, bestSan, wdl, timing) {
    if (!explainer || !st.lastResult) return;
    const oppProf = cortex ? cortex.getOpponentProfile() : null;
    const exp = explainer.buildExplanation({
      fen,
      result: st.lastResult,
      bestSan,
      wdl,
      timing,
      oppProfile: oppProf,
      lang: (st.settings && st.settings.explainLang) || "bn",
      uciToSan,
      applyMoveFen: applyMoveGetFen
    });
    ui.renderExplanation(exp);
  }

  function refreshDynamicAndHardwareHud() {
    const oppProf = cortex ? cortex.getOpponentProfile() : null;
    if (elo) {
      st.dynamicProfile = elo.computeDynamicProfile(st.settings, oppProf);
      ui.setDynamicEloStatus(st.dynamicProfile);
    }
    if (rl) {
      st.rlSummary = rl.getSummary();
      ui.setRlStatus(st.rlSummary);
    }
    if (gamify && ui.setGamificationStatus) {
      st.gamifySnap = gamify.getSnapshot();
      ui.setGamificationStatus(st.gamifySnap);
    }
    const localGpu = mcts ? mcts.getHardwareInfo() : null;
    const offGpu = st.offscreenInfo && st.offscreenInfo.webgpu ? st.offscreenInfo.webgpu : null;
    const bestGpu = offGpu && offGpu.available ? offGpu : localGpu;
    ui.setHardwareStatus(bestGpu, st.localHub);
  }

  function handleEngineSnapshot(result, fen, isFinal) {
    if (!result || !result.best) {
      if (isFinal) {
        ui.setThinking(false);
        ui.setStatus("No legal move found");
      }
      return;
    }

    const sideToMove = fen.split(" ")[1] || "w";
    const myTurn = st.myColor && sideToMove === st.myColor;
    const lines = result.lines || {};
    const pv1 = lines[1] || null;

    // 7-Piece Syzygy Tablebase Override: play perfect DTZ conversion (or max-DTZ stubborn resistance!)
    const useTb =
      isFinal &&
      myTurn &&
      st.tablebaseBest &&
      st.lastCloudFen === fen &&
      (!st.settings || !st.settings.dynamicElo);

    const effectiveBest = useTb ? st.tablebaseBest : result.best;
    st.lastResult = Object.assign({}, result, {
      best: effectiveBest,
      arbiterReason: useTb
        ? "7-Piece Syzygy TB (" + String(st.tablebaseInfo.category || "exact").toUpperCase() + ")"
        : result.arbiterReason
    });
    st.lastResultFen = fen;

    if (result.gpuLabel && ui.setHardwareBadgeText) {
      ui.setHardwareBadgeText(
        st.settings && st.settings.engineMode === "bridge" && st.localHub && st.localHub.online
          ? "PC GPU Hub"
          : result.gpuLabel
      );
    }

    if (pv1 && pv1.score && typeof pv1.score.cp === "number") {
      st.lastEvalHintCp = sideToMove === st.myColor ? pv1.score.cp : -pv1.score.cp;
    }

    arrows.show(buildBoardArrows(st.lastResult, fen, sideToMove));
    if (pv1 && pv1.score) {
      evalbar.update(toWhiteScore(pv1.score, sideToMove), st.flipped);
    }

    let threatSan = "";
    const threatUci = result.ponder || (pv1 && pv1.pv && pv1.pv[1]);
    if (threatUci && pv1 && pv1.pv && pv1.pv.length >= 2) {
      const afterFirst = applyMoveGetFen(fen, pv1.pv[0]);
      if (afterFirst) threatSan = uciToSan(threatUci, afterFirst);
    }

    let rawWdl = pv1 && pv1.wdl ? pv1.wdl : null;
    let movesLeft = pv1 && pv1.movesLeft != null ? pv1.movesLeft : null;
    if ((result.engine === "fusion" || result.engine === "tri") && result.lc0Snapshot && result.lc0Snapshot.lines) {
      const lcPv1 = result.lc0Snapshot.lines[1];
      if (lcPv1 && lcPv1.wdl) rawWdl = lcPv1.wdl;
      if (lcPv1 && lcPv1.movesLeft != null) movesLeft = lcPv1.movesLeft;
    }
    st.lastMovesLeft = movesLeft;
    const perspWdl = perspectiveWdl(rawWdl, sideToMove);
    st.lastWdl = perspWdl;

    const teleParts = [];
    if (result.wave === 1 && !isFinal) {
      teleParts.push("1st-Think " + (result.elapsedMs || 8) + "ms");
      if (result.playouts) teleParts.push(result.playouts + " PUCT");
    } else if (pv1) {
      if (pv1.depth) teleParts.push("D" + pv1.depth + (pv1.seldepth ? "/" + pv1.seldepth : ""));
      if (pv1.nodes) teleParts.push(formatCompactNodes(pv1.nodes));
      if (result.decisionLatencyMs != null && isFinal) {
        teleParts.push(Math.round(result.decisionLatencyMs) + "ms");
      }
    }
    const rightParts = [];
    if (st.dynamicProfile && st.dynamicProfile.enabled) {
      rightParts.push("Target " + st.dynamicProfile.targetElo + " Elo");
    } else if (movesLeft != null && movesLeft > 0) {
      rightParts.push("~" + movesLeft + "m left");
    }
    if (!isFinal) rightParts.push(result.wave === 1 ? "refining…" : "deepening…");

    const maxPv = Math.max(1, Math.min(5, Number(st.settings.arrows) || 3));
    const pvRows = [];
    for (let r = 1; r <= maxPv; r++) {
      const ln = lines[r];
      if (!ln || !ln.pv || !ln.pv.length) continue;
      pvRows.push({
        rank: r,
        firstUci: ln.pv[0],
        uciChain: ln.pv.slice(0, 4).join(","),
        scoreText: formatPerspectiveScore(ln.score, sideToMove) || "0.00",
        sanLine: pvToSanSequence(ln.pv, fen, 5)
      });
    }

    let sfSan = "";
    let lc0San = "";
    if (result.engine === "fusion" || result.engine === "tri") {
      if (result.sfBest) sfSan = uciToSan(result.sfBest, fen);
      if (result.lcBest) lc0San = uciToSan(result.lcBest, fen);
    }

    const bestSan = uciToSan(effectiveBest, fen);
    const hasForcedMateLine = !!(pv1 && pv1.score && typeof pv1.score.mate === "number" && pv1.score.mate > 0);
    const primaryPv = (pv1 && Array.isArray(pv1.pv) && pv1.pv.length ? pv1.pv : [effectiveBest]);
    st.puzzleSteps =
      st.isPuzzle || hasForcedMateLine
        ? buildPuzzleSolutionSteps(
            effectiveBest === primaryPv[0] ? primaryPv : [effectiveBest],
            fen,
            st.myColor || sideToMove,
            5
          )
        : [];

    ui.renderAnalysisView({
      mode: st.isPuzzle ? "puzzle" : result.engine || st.settings.engineMode,
      isPuzzle: st.isPuzzle,
      puzzleSteps: st.puzzleSteps,
      wave: result.wave || (isFinal ? 3 : 2),
      isFinal,
      bestSan,
      isBrilliant: !!st.lastResult.isBrilliant,
      isVenomousTrap: !!st.lastResult.isVenomousTrap,
      cacheHit: !!result.cacheHit,
      watchdogCapped: !!result.watchdogCapped,
      latencyMs: result.decisionLatencyMs || result.elapsedMs,
      scoreText: (pv1 && formatPerspectiveScore(pv1.score, sideToMove)) || "0.00",
      consensus: !!result.consensus,
      arbiterReason: st.lastResult.arbiterReason || "",
      humanFitPct: result.humanFitPct != null ? result.humanFitPct : null,
      sfSan,
      lc0San,
      threatSan,
      wdl: st.settings.showWdl !== false ? perspWdl : null,
      mctsTree: result.mctsTree || null,
      telemetryLeft: teleParts.join(" · ") || "Ready",
      telemetryRight: rightParts.join(" · "),
      pvRows
    });

    if (!isFinal) {
      refreshExplainCard(fen, bestSan, perspWdl, null);
      return;
    }

    // Finalized Wave-2/3 Move! Always stop the spinner cleanly.
    ui.setThinking(false);

    // Record Game Review, Opponent Profiler & RL Step Trace!
    st.oppJustBlundered = false;
    if (pv1 && pv1.score) {
      const rev = intel.recordEval(st.plies, fen, pv1.score, effectiveBest, st.sans);
      ui.updateReview(intel.getSummary(st.myColor));
      if (rev && rev.mover && rev.mover !== st.myColor) {
        if (rev.cpl >= 175) st.oppJustBlundered = true;
        if (cortex) {
          const prof = cortex.observeOpponentMove(rev.cpl, st.clocks ? st.clocks.oppMs : null);
          ui.setOpponentProfile(prof);
        }
        if (st.settings.soundAlerts && rev.grade === "Blunder") {
          intel.playTone("blunder");
        }
      }
    }

    const clocks = clock.readClocks();
    st.clocks = clocks;
    if (clocks.myMs != null && (st.minObservedMyClockMs == null || clocks.myMs < st.minObservedMyClockMs)) {
      st.minObservedMyClockMs = clocks.myMs;
    }

    if (myTurn && rl && (!st.settings || st.settings.rlEnabled !== false)) {
      rl.recordStep({
        ply: st.plies,
        fen,
        arm: rl.resolveActiveArm(st.settings),
        evalCp: st.lastEvalHintCp,
        isBrilliant: !!st.lastResult.isBrilliant,
        isVenomousTrap: !!st.lastResult.isVenomousTrap,
        myClockMs: clocks.myMs,
        eco: st.currentOpeningEco
      });
    }

    if (myTurn && gamify) {
      gamify.observeTacticalMove({
        fen,
        bestUci: effectiveBest,
        tactics: st.lastResult.tactics,
        isBrilliant: !!st.lastResult.isBrilliant,
        isMate: hasForcedMateLine,
        usedTablebase: !!useTb
      });
    }

    refreshDynamicAndHardwareHud();

    const rlPaceDelta =
      st.rlSummary && st.rlSummary.learnedAdjustments ? Number(st.rlSummary.learnedAdjustments.paceDelta) || 0 : 0;
    const timingSettings =
      rlPaceDelta !== 0
        ? Object.assign({}, st.settings, {
            humanPaceMultiplier: Math.max(0.35, Math.min(2.2, (Number(st.settings.humanPaceMultiplier) || 0.95) + rlPaceDelta))
          })
        : st.settings;

    const posCtx = clock.inspectPositionContext(
      fen,
      st.sans,
      effectiveBest,
      st.lastResult,
      st.inBook,
      st.oppJustBlundered
    );
    const elapsedEngineMs = st.searchStartedAt ? performance.now() - st.searchStartedAt : 0;
    const timing = clock.planMoveTiming({
      settings: timingSettings,
      clocks,
      posCtx,
      movesLeftEst: st.lastMovesLeft,
      elapsedEngineMs
    });
    // Puzzle Mode Fast Tactical Pacing: execute puzzle moves cleanly in ~260ms without long cognitive delays!
    if (st.isPuzzle && timing && !timing.reflexFast) {
      timing.waitMs = Math.min(timing.waitMs, 260);
      timing.targetTotalMs = Math.round((elapsedEngineMs || 0) + timing.waitMs);
      timing.modeTag = "Puzzle Solver";
    }
    st.lastTiming = timing;

    refreshExplainCard(fen, bestSan, perspWdl, timing);

    ui.setClockTelemetry({
      myFormatted: clocks.myFormatted,
      oppFormatted: clocks.oppFormatted,
      planText:
        timing.modeTag +
        (timing.reflexFast ? " (<1ms)" : " · " + (timing.targetTotalMs / 1000).toFixed(2) + "s")
    });

    if (myTurn) {
      ui.setStatus(
        (st.lastResult.isBrilliant ? "BRILLIANT: " : st.lastResult.isVenomousTrap ? "TRAP: " : "Best: ") +
          bestSan +
          " · " +
          timing.modeTag
      );
      if (st.settings && st.settings.autoMove) {
        scheduleHumanAutoMove(effectiveBest, fen, timing, clocks, posCtx);
      }
    } else {
      ui.setStatus("Opponent turn · Expected: " + bestSan);
    }
  }

  function scheduleHumanAutoMove(uci, fen, timing, clocks, posCtx) {
    if (!st.settings || !st.settings.autoMove) return;
    if (!st.myColor || st.turn !== st.myColor || st.gameOver) return;
    if (fen !== st.fen || st.autoBusy) return;
    if (st.autoMovedFen === fen) return;
    if (st.autoRetryFen === fen && st.autoRetryCount >= 3) return;
    const mv = uciToMove(uci);
    if (!mv) return;

    st.autoMovedFen = fen;
    clearWaitTimers();

    if (timing.reflexFast || timing.waitMs <= 5) {
      fireAutoMove(mv, uci, fen, false, true, true);
      return;
    }

    const waitMs = Math.max(35, timing.waitMs);
    const snapFast = !!(
      (clocks && clocks.tier === "panic") ||
      (posCtx && (posCtx.isForced || posCtx.isRecapture))
    );

    const startWait = performance.now();
    ui.setWaitProgress(5, true);
    waitAnimTimer = setTick(() => {
      const pct = ((performance.now() - startWait) / waitMs) * 100;
      if (pct >= 100) {
        clearTick(waitAnimTimer);
        waitAnimTimer = null;
      } else {
        ui.setWaitProgress(pct, true);
      }
    }, 60);

    autoTimer = setTimer(() => {
      clearWaitTimers();
      fireAutoMove(mv, uci, fen, false, snapFast, false);
    }, waitMs);
  }

  // Self-Healing 3-Attempt Auto-Move Executor (never permanently locks out after 1 animation glitch!)
  async function fireAutoMove(mv, uci, fen, manualTrigger, snapFast, reflexFast) {
    if (!manualTrigger && (!st.settings || !st.settings.autoMove)) {
      st.autoMovedFen = null;
      return;
    }
    if (st.autoBusy) return;
    if (st.fen !== fen || st.gameOver || (!manualTrigger && !(st.myColor && st.turn === st.myColor))) {
      st.autoMovedFen = null;
      return;
    }

    st.autoBusy = true;
    // Pre-verify move legality on `fen` so we NEVER dispatch an out-of-date or illegal drag to the board!
    try {
      const gCheck = new Chess(fen);
      const legalOk = gCheck.move(
        mv.promotion ? { from: mv.from, to: mv.to, promotion: mv.promotion } : { from: mv.from, to: mv.to }
      );
      if (!legalOk) {
        st.autoBusy = false;
        st.autoMovedFen = null;
        st.lastAnalyzedKey = null;
        maybeAnalyze();
        return;
      }
    } catch (e) {}

    const san = uciToSan(uci, fen);
    ui.setStatus((reflexFast ? "Reflex move: " : manualTrigger ? "Playing: " : "Auto move: ") + san + "…");

    let ok = false;
    try {
      ok = await CM.automove.play(mv.from, mv.to, {
        promotion: mv.promotion,
        flipped: st.flipped,
        snapFast: !!snapFast,
        reflexFast: !!reflexFast,
        interactionMode: (st.settings && st.settings.interactionMode) || "naturalMix",
        preMoveHover: st.settings ? st.settings.preMoveHover !== false : true,
        changed: () => st.fen !== fen,
        abortIf: () => st.gameOver || (!manualTrigger && (!st.settings || !st.settings.autoMove))
      });
    } catch (e) {
      ok = false;
    }
    st.autoBusy = false;

    if (ok || st.fen !== fen) {
      st.autoRetryFen = null;
      st.autoRetryCount = 0;
      ui.setStatus((reflexFast ? "Reflex played: " : "Played: ") + san);
      return;
    }

    // Board FEN did not advance yet (e.g., opponent move animation was still finishing): schedule self-healing retry!
    if (!manualTrigger && st.fen === fen && !st.gameOver) {
      if (st.autoRetryFen !== fen) {
        st.autoRetryFen = fen;
        st.autoRetryCount = 1;
      } else {
        st.autoRetryCount += 1;
      }
      st.autoMovedFen = null;

      if (st.autoRetryCount < 3) {
        ui.setStatus("Board settling — retrying " + san + " (" + (st.autoRetryCount + 1) + "/3)…");
        retryTimer = setTimer(() => {
          retryTimer = null;
          if (st.fen === fen && !st.gameOver && st.settings && st.settings.autoMove && st.turn === st.myColor) {
            st.autoMovedFen = fen;
            fireAutoMove(mv, uci, fen, false, true, st.autoRetryCount >= 2);
          }
        }, 380);
        return;
      }
    }

    ui.setStatus("Move blocked on board — click Play or move manually");
  }

  function applyTablebaseData(tb, fen) {
    if (!tb || st.fen !== fen) return;
    st.tablebaseInfo = tb;
    const cat = String(tb.category || "").toLowerCase();
    // CRITICAL ENDGAME GUARD: ONLY allow exact 7-piece Syzygy Tablebase (`syzygy-7p`) to override Stockfish 19!
    // Never allow the 1-ply `offline-endgame` UI fallback to override 18-ply Stockfish 19 NNUE!
    if (
      tb.source === "syzygy-7p" &&
      tb.bestMove &&
      ["win", "maybe-win", "cursed-win", "draw", "blessed-loss", "loss"].includes(cat)
    ) {
      st.tablebaseBest = tb.bestMove;
    }
    ui.setBookMoves([], tb);
  }

  function fetchCloudKnowledge(fen) {
    if (!fen || st.lastCloudFen === fen) return;
    st.lastCloudFen = fen;
    st.tablebaseInfo = null;
    st.tablebaseBest = null;
    st.inBook = false;

    const pieces = countPieces(fen);
    if (!st.settings || st.settings.cloudIntel === false) {
      if (pieces <= 5 && intel.solveOfflineBasicEndgame) {
        const localTb = intel.solveOfflineBasicEndgame(fen);
        if (localTb) applyTablebaseData(localTb, fen);
      }
      return;
    }

    send({ type: "queryCloudIntel", fen }).then((res) => {
      if (st.fen !== fen) return;
      if (res && res.ok) {
        if (res.opening && (res.opening.eco || res.opening.name)) {
          st.currentOpeningEco = res.opening.eco || st.currentOpeningEco;
          ui.setOpening(res.opening.eco, res.opening.name);
          if (gamify && res.opening.eco && res.opening.eco !== "A00") {
            gamify.observeOpening(res.opening.eco, res.opening.name, "g" + st.sessionId);
            if (ui.setGamificationStatus) ui.setGamificationStatus(gamify.getSnapshot());
          }
        }
        if (res.bookMoves && res.bookMoves.length > 0) {
          st.inBook = true;
        }
        if (res.tablebase && res.tablebase.category) {
          applyTablebaseData(res.tablebase, fen);
          return;
        }
        ui.setBookMoves(res.bookMoves || [], null);
      }
      // Offline basic endgame fallback if cloud Syzygy unreachable
      if (pieces <= 5 && intel.solveOfflineBasicEndgame) {
        const localTb = intel.solveOfflineBasicEndgame(fen);
        if (localTb) applyTablebaseData(localTb, fen);
      }
    });
  }

  function buildSearchKey() {
    const s = st.settings || {};
    const dynTag =
      s.dynamicElo && st.dynamicProfile
        ? "dyn" + st.dynamicProfile.targetElo + ":" + s.dynamicEloEdge
        : "static";
    return [
      st.fen,
      st.isPuzzle ? "puzzle" : "game",
      s.strategyPreset || "unbeatable-gm",
      s.strictUnbeatable ? "unb" : "flex",
      s.engineMode,
      s.depth,
      s.arrows,
      s.lc0Network,
      s.lc0SearchMode,
      s.lc0Nodes,
      s.blunderShieldCp,
      s.brillianceBoost,
      s.trapHunter ? s.maxTrapRiskCp : "notrap",
      s.milliReflexMode ? "1ms" : "cog",
      s.watchdogMs || 1850,
      dynTag,
      s.sfLimitStrength ? s.sfElo : "max",
      s.fusionPrimary
    ].join("|");
  }

  function maybeAnalyze() {
    if (!st.settings || (!st.settings.enabled && !st.settings.autoMove)) return;
    if (!st.fen || st.gameOver || document.hidden) return;
    const myTurn = st.myColor && st.turn === st.myColor;
    if (!myTurn && !st.settings.analyzeOpponentTurn) return;

    const oppProf = cortex ? cortex.getOpponentProfile() : { trapSusceptibility: 55 };
    if (elo) {
      st.dynamicProfile = elo.computeDynamicProfile(st.settings, oppProf);
      ui.setDynamicEloStatus(st.dynamicProfile);
    }

    const key = buildSearchKey();
    if (key === st.lastAnalyzedKey) return;
    st.lastAnalyzedKey = key;

    const fen = st.fen;
    const clocks = clock.readClocks();
    st.clocks = clocks;
    const pieces = countPieces(fen);
    const searchPlan = clock.planSearchBudget(st.settings, clocks, st.plies, pieces);

    ui.setClockTelemetry({
      myFormatted: clocks.myFormatted,
      oppFormatted: clocks.oppFormatted,
      planText: searchPlan.profileTag + " (D" + searchPlan.depth + ")"
    });

    st.searchStartedAt = performance.now();
    ui.setThinking(true);
    fetchCloudKnowledge(fen);

    // ALL Wave-1 MCTS & Wave-2/3 Stockfish 19 / Lc0 searches run 100% OFF-MAIN-THREAD in `offscreen.html`
    // so the Chess.com / Lichess browser tab UI thread stays 100% lag-free (<0.2 ms)!
    const dyn = st.dynamicProfile;
    // In Puzzle Mode, automatically engage 3400+ Elo Tactical Solver (Depth 19, 0-CPL Strict Lock, full strength)!
    const useDyn = !st.isPuzzle && !!(st.settings.dynamicElo && dyn);
    const rlAdj =
      st.settings.rlEnabled !== false && st.rlSummary ? st.rlSummary.learnedAdjustments : null;

    const effectiveMode = st.isPuzzle
      ? "tri"
      : searchPlan.forceFastEngine || st.settings.engineMode || "tri";
    const puzzleDepth = Math.max(19, searchPlan.depth || 18);
    const puzzleMoveMs = Math.max(780, searchPlan.sfMoveTime || 780);
    const dynamicOptions = Object.assign({}, st.settings, {
      scaledDepth: st.isPuzzle
        ? puzzleDepth
        : useDyn
        ? Math.min(searchPlan.depth, dyn.depthCap)
        : searchPlan.depth,
      scaledLc0Nodes: searchPlan.lc0Nodes,
      scaledSfMoveTime: st.isPuzzle ? puzzleMoveMs : searchPlan.sfMoveTime,
      scaledLc0MoveTime: searchPlan.lc0MoveTime,
      lc0Network: useDyn ? dyn.recommendedMaia : st.settings.lc0Network,
      sfLimitStrength: st.isPuzzle ? false : useDyn ? dyn.sfLimitStrength : st.settings.sfLimitStrength,
      sfElo: useDyn ? dyn.sfElo : st.settings.sfElo,
      strictUnbeatable: st.isPuzzle ? true : useDyn ? false : !!st.settings.strictUnbeatable,
      blunderShieldCp: st.isPuzzle ? 0 : useDyn ? dyn.shieldCp : st.settings.blunderShieldCp,
      dynamicTargetElo: useDyn ? dyn.targetElo : null,
      dynamicTemperature: useDyn ? dyn.dynamicTemperature : 0.075,
      dynamicHumanSample: useDyn ? dyn.dynamicHumanSample : false,
      rlAdjustments: rlAdj,
      myClockMs: clocks.myMs,
      oppClockMs: clocks.oppMs,
      plies: st.plies,
      oppTrapSusceptibility: oppProf.trapSusceptibility,
      lastEvalHintCp: st.lastEvalHintCp
    });

    engine.analyze({
      fen,
      engineMode: effectiveMode,
      multipv: st.settings.arrows || 3,
      settings: dynamicOptions,
      onProgress: (partialSnap) => {
        if (st.fen !== fen || st.gameOver) return;
        handleEngineSnapshot(partialSnap, fen, false);
      },
      cb: (finalSnap) => {
        if (st.fen !== fen || st.gameOver) return;
        handleEngineSnapshot(finalSnap, fen, true);
      },
      onError: (err) => {
        if (st.fen !== fen) return;
        st.lastAnalyzedKey = null;
        ui.setThinking(false);
        ui.setDot("red");
        ui.setStatus("Engine error: " + String((err && err.message) || err).slice(0, 95));
      }
    });
  }

  function maybeWarm() {
    if (!st.boardPresent || !st.settings || (!st.settings.enabled && !st.settings.autoMove)) return;
    if (!st.engineState || !st.engineState.installed) return;
    if (engine.isReady() || engine.isStarting() || st.warmTried) return;
    st.warmTried = true;
    engine.ensure(st.settings).catch(() => {});
  }

  function recompute() {
    if (guard && !guard.isAlive()) {
      guard.teardown("recompute-dead");
      return;
    }

    const ps = st.pageState;
    st.boardPresent = gamePagePresent();

    if (!st.boardPresent) {
      st.fen = null;
      st.sans = [];
      st.gameOver = false;
      st.wasGameOver = false;
      st.myColor = null;
      st.turn = null;
      st.flipped = false;
      CM.flippedHint = null;
      st.lastAnalyzedKey = null;
      st.lastPonderedFen = null;
      st.warmTried = false;
      st.lastResult = null;
      st.lastResultFen = null;
      st.autoMovedFen = null;
      st.autoRetryFen = null;
      st.autoRetryCount = 0;
      clearWaitTimers();
      arrows.clear();
      evalbar.hide();
      engine.stop();
      ui.setThinking(false);
      ui.setStatus("Open a game on Chess.com or Lichess");
      ui.setEval("");
      return;
    }

    maybeWarm();

    const prevPuzzle = st.isPuzzle;
    st.isPuzzle = !!(
      (ps && ps.isPuzzle) ||
      /\/(puzzles|daily|practice|drills|training|streak|storm|racer)/i.test(location.pathname || "")
    );
    if (st.isPuzzle !== prevPuzzle && ui.setPuzzleModeBadge) {
      ui.setPuzzleModeBadge(st.isPuzzle);
    }

    st.flipped = domFlipped() || !!(ps && ps.flipped);
    CM.flippedHint = st.flipped;
    st.myColor = detectColor(ps);

    const liveClocks = clock.readClocks();
    st.clocks = liveClocks;
    ui.setClockTelemetry({
      myFormatted: liveClocks.myFormatted,
      oppFormatted: liveClocks.oppFormatted
    });

    // Fast path: if `page-hook.js` provides a live FEN and it hasn't changed since last tick,
    // skip heavy move-list DOM scraping (`collectSans`) and SAN replay completely!
    let fen = ps && ps.fen ? String(ps.fen) : null;
    const fastPlyCount = moves.plyCountFast();
    const needSansRefresh = !st.isPuzzle && (!fen || fen !== st.fen || fastPlyCount !== st.sans.length);

    let sans = st.sans;
    if (needSansRefresh) {
      sans = moves.collectSans() || [];
      st.sans = sans;
      const localOp = intel.detectLocalOpening(sans);
      if (localOp && st.lastCloudFen !== st.fen) {
        st.currentOpeningEco = localOp.eco || "A00";
        ui.setOpening(localOp.eco, localOp.name);
        st.inBook = sans.length > 0 && sans.length <= 12 && localOp.eco !== "A00";
        if (gamify && sans.length >= 4 && localOp.eco && localOp.eco !== "A00") {
          gamify.observeOpening(localOp.eco, localOp.name, "g" + st.sessionId);
          if (ui.setGamificationStatus) ui.setGamificationStatus(gamify.getSnapshot());
        }
      }
    }

    if (!fen) {
      // CRITICAL PUZZLE GUARD: Never replay `sans` from `START_FEN` in Puzzle Mode because puzzles start from custom mid-game FENs!
      if (!st.isPuzzle && sans.length) {
        const rep = moves.replayToPosition(sans);
        if (rep) {
          fen = rep.fen;
          st.plies = rep.plies;
        }
      }
      if (!fen && ps && ps.domFen) {
        fen = String(ps.domFen);
      } else if (!fen && !st.isPuzzle && fastPlyCount === 0) {
        fen = START_FEN;
        st.plies = 0;
      }
    } else if (!st.isPuzzle && sans.length) {
      st.plies = sans.length;
    }

    // Track Puzzle Solved / Failed Gamification Events!
    const nowPuzzleSolved = !!(st.isPuzzle && ps && ps.puzzleSolved);
    const nowPuzzleFailed = !!(st.isPuzzle && ps && ps.puzzleFailed);
    if (nowPuzzleSolved && !st.wasPuzzleSolved && gamify) {
      st.gamifySnap = gamify.recordPuzzleSolved(st.puzzleStartFen || fen || st.fen);
      if (ui.setGamificationStatus) ui.setGamificationStatus(st.gamifySnap);
    }
    if (nowPuzzleFailed && !st.wasPuzzleFailed && gamify) {
      st.gamifySnap = gamify.recordPuzzleFailed();
      if (ui.setGamificationStatus) ui.setGamificationStatus(st.gamifySnap);
    }
    st.wasPuzzleSolved = nowPuzzleSolved;
    st.wasPuzzleFailed = nowPuzzleFailed;

    const nowGameOver = st.isPuzzle
      ? nowPuzzleSolved
      : !!(
          (ps && ps.gameOver) ||
          document.querySelector(".game-over-message-component, .rcontrols .result, .result-wrap .result")
        );

    // Post-Game Persistent RL & Gamification Update when a full game transitions to Game Over!
    if (!st.isPuzzle && nowGameOver && !st.wasGameOver && st.plies >= 4) {
      const revSummary = intel.getSummary(st.myColor);
      if (rl && (!st.settings || st.settings.rlEnabled !== false)) {
        rl.finishEpisode({
          myColor: st.myColor,
          finalFen: fen || st.fen,
          plies: st.plies,
          lastEvalHintCp: st.lastEvalHintCp,
          avgCpl: revSummary ? revSummary.avgCpl : null,
          minClockMs: st.minObservedMyClockMs,
          eco: st.currentOpeningEco,
          oppElo: st.dynamicProfile ? st.dynamicProfile.estimatedOppElo : null,
          arm: rl.resolveActiveArm(st.settings)
        }).then((rlSum) => {
          st.rlSummary = rlSum;
          ui.setRlStatus(rlSum);
        });
      }
      if (gamify) {
        const outGuess = st.lastEvalHintCp >= 220 ? "win" : st.lastEvalHintCp <= -220 ? "loss" : "draw";
        st.gamifySnap = gamify.recordGameCompleted({
          outcome: outGuess,
          accuracy: revSummary ? revSummary.accuracy : null,
          blunders: revSummary && revSummary.counts ? revSummary.counts.Blunder : 0,
          eco: st.currentOpeningEco
        });
        if (ui.setGamificationStatus) ui.setGamificationStatus(st.gamifySnap);
      }
    }
    st.wasGameOver = nowGameOver;
    st.gameOver = nowGameOver;

    st.turn = fen ? fen.split(" ")[1] : moves.plyCountFast() % 2 === 0 ? "w" : "b";

    const changed = fen !== st.fen;
    if (changed) {
      clearWaitTimers();
      arrows.clear();
      st.lastAnalyzedKey = null;
      st.lastResult = null;
      st.lastResultFen = null;
      st.puzzleSteps = [];
      st.tablebaseInfo = null;
      st.tablebaseBest = null;
      st.autoMovedFen = null;
      st.autoRetryFen = null;
      st.autoRetryCount = 0;
      ui.setBookMoves([], null);
      if (st.isPuzzle && (!st.puzzleStartFen || st.wasPuzzleSolved)) {
        st.puzzleStartFen = fen;
      }
      if (!st.isPuzzle && st.plies <= 1) {
        st.sessionId += 1;
        st.wasGameOver = false;
        st.minObservedMyClockMs = null;
        clock.resetSession();
        if (elo) elo.resetScrapedElo();
        if (cortex) {
          cortex.resetOpponentProfile();
          ui.setOpponentProfile(cortex.getOpponentProfile());
        }
      }
      if (st.turn !== st.myColor && cortex) {
        cortex.markOpponentTurnStart();
      }
      if (st.settings && st.settings.soundAlerts && st.turn === st.myColor && !st.gameOver) {
        intel.playTone("turn");
      }
      refreshDynamicAndHardwareHud();
    }
    st.fen = fen;
    evalbar.reposition();

    if (st.gameOver) {
      clearWaitTimers();
      arrows.clear();
      engine.stop();
      ui.setThinking(false);
      st.lastAnalyzedKey = null;
      ui.setStatus(
        st.isPuzzle
          ? "Puzzle solved! Click Next Puzzle (+XP & Streak updated)"
          : "Game over · RL & Passport updated"
      );
      return;
    }

    if (!st.fen) {
      clearWaitTimers();
      arrows.clear();
      engine.stop();
      ui.setThinking(false);
      st.lastAnalyzedKey = null;
      ui.setStatus("Reading board position…");
      return;
    }

    const myTurn = st.turn === st.myColor;
    if (!myTurn && !(st.settings && st.settings.analyzeOpponentTurn)) {
      clearWaitTimers();
      ui.setThinking(false);
      arrows.clear();
      if (st.settings && st.settings.speculativePonder !== false && st.lastPonderedFen !== st.fen) {
        st.lastPonderedFen = st.fen;
        engine.ponderOpponent(st.fen, st.settings);
      }
      ui.setStatus("Opponent's turn · Pre-pondering (<1ms cache)");
      return;
    }

    const holdStatus = st.autoBusy || !!autoTimer || !!retryTimer || st.autoMovedFen === st.fen;
    if (!holdStatus) {
      if (!st.settings || (!st.settings.enabled && !st.settings.autoMove)) {
        ui.setStatus("Paused — enable Auto or Arrows");
      } else if (st.lastResultFen !== st.fen) {
        ui.setStatus(myTurn ? "1st-Think MCTS + Tri-AI analyzing…" : "Pondering opponent turn…");
      }
    }
    maybeAnalyze();
  }

  function previewPvOnBoard(uciChain) {
    if (!st.fen || !Array.isArray(uciChain) || !uciChain.length) return;
    const chain = [];
    for (let i = 0; i < uciChain.length; i++) {
      const mv = uciToMove(uciChain[i]);
      if (!mv) break;
      chain.push({
        from: mv.from,
        to: mv.to,
        rank: i + 1,
        role: i === 0 ? "primary" : "preview",
        dashed: i % 2 === 1,
        label: "#" + (i + 1)
      });
    }
    arrows.showPreview(chain);
  }

  function savePartialSettings(partial) {
    send({ type: "saveSettings", settings: partial });
    st.settings = Object.assign({}, st.settings, partial);
    onSettingsChanged();
  }

  function applyQuickMode(modeId) {
    if (modeId === "unbeatable-gm" || modeId === "human-gm") {
      const presetId = modeId === "human-gm" ? "point-max-gm" : "unbeatable-gm";
      send({ type: "applyStrategyPreset", presetId }).then((out) => {
        if (out && out.settings) {
          savePartialSettings(
            Object.assign({}, out.settings, {
              strictUnbeatable: presetId === "unbeatable-gm",
              dynamicElo: false,
              milliReflexMode: false
            })
          );
          ui.setStatus(
            presetId === "unbeatable-gm"
              ? "Mode: Unbeatable GM (3400+ Elo · 0 CPL)"
              : "Mode: Human GM (Point-Max)"
          );
        }
      });
    } else if (modeId === "crazy-tal") {
      send({ type: "applyStrategyPreset", presetId: "crazy-tal-brilliance" }).then((out) => {
        if (out && out.settings) {
          savePartialSettings(
            Object.assign({}, out.settings, {
              strictUnbeatable: false,
              dynamicElo: false,
              milliReflexMode: false
            })
          );
          ui.setStatus("Mode: Crazy Tal Brilliance (!!)");
        }
      });
    } else if (modeId === "dynamic-elo") {
      const next = !(st.settings && st.settings.dynamicElo);
      savePartialSettings({ dynamicElo: next, milliReflexMode: false });
      ui.setStatus(next ? "Mode: Automatic Dynamic Elo ON" : "Dynamic Elo OFF");
    } else if (modeId === "milli-reflex") {
      const next = !(st.settings && st.settings.milliReflexMode);
      savePartialSettings({ milliReflexMode: next });
      ui.setStatus(next ? "Mode: 1ms Bullet Reflex ON" : "Human Cognitive Pacing ON");
    }
  }

  function wireHotkeys() {
    onDom(window, "keydown", (ev) => {
      if (!ev.altKey || ev.ctrlKey || ev.metaKey || !st.settings) return;
      const tag = ev.target && ev.target.tagName ? ev.target.tagName.toLowerCase() : "";
      if (tag === "input" || tag === "textarea" || tag === "select" || (ev.target && ev.target.isContentEditable)) {
        return;
      }
      const code = ev.code || "";
      if (code === "KeyC") {
        ev.preventDefault();
        savePartialSettings({ hiddenStealth: !st.settings.hiddenStealth });
      } else if (code === "KeyU") {
        ev.preventDefault();
        applyQuickMode("unbeatable-gm");
      } else if (code === "KeyA") {
        ev.preventDefault();
        savePartialSettings({ enabled: !st.settings.enabled });
      } else if (code === "KeyT") {
        ev.preventDefault();
        savePartialSettings({ showThreat: !st.settings.showThreat });
      } else if (code === "KeyR") {
        ev.preventDefault();
        applyQuickMode("milli-reflex");
      } else if (code === "KeyB") {
        ev.preventDefault();
        applyQuickMode("crazy-tal");
      } else if (code === "KeyD") {
        ev.preventDefault();
        applyQuickMode("dynamic-elo");
      } else if (code === "KeyL") {
        ev.preventDefault();
        const nextLang = st.settings.explainLang === "en" ? "bn" : "en";
        savePartialSettings({ explainLang: nextLang });
      } else if (code === "KeyE") {
        ev.preventDefault();
        const order = ["tri", "fusion", "lc0", "sf19"];
        const idx = order.indexOf(st.settings.engineMode || "tri");
        const next = order[(idx + 1) % order.length];
        savePartialSettings({ engineMode: next });
        ui.setStatus("Engine: " + next.toUpperCase());
      } else if (code === "KeyM") {
        ev.preventDefault();
        playBestMoveOnce();
      }
    });
  }

  function playBestMoveOnce(specificUci) {
    const uci = specificUci || (st.lastResult && st.lastResultFen === st.fen ? st.lastResult.best : null);
    if (!uci || !st.fen) {
      ui.setStatus("No analyzed move ready yet");
      return;
    }
    const mv = uciToMove(uci);
    if (!mv) return;
    fireAutoMove(mv, uci, st.fen, true, false, !!(st.settings && st.settings.milliReflexMode));
  }

  async function uploadCustomWeightsFile(file) {
    ui.setStatus("Reading " + file.name + "…");
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let bin = "";
    const CH = 0x8000;
    for (let i = 0; i < bytes.length; i += CH) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    }
    const b64 = btoa(bin);
    const id = "custom-" + file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    ui.setStatus("Saving Lc0 weights to IndexedDB…");
    const res = await send({
      type: "uploadLc0Weights",
      id,
      label: file.name.replace(/\.pb\.gz$/i, ""),
      b64
    });
    if (res && res.ok) {
      ui.setNetworksList(res.customNets || []);
      savePartialSettings({
        lc0Network: id,
        engineMode: st.settings.engineMode === "sf19" ? "tri" : st.settings.engineMode
      });
      ui.setStatus("Loaded Lc0 network: " + file.name);
    } else {
      ui.setStatus("Failed to load weights: " + ((res && res.error) || "unknown"));
    }
  }

  async function probeLocalGpuHub() {
    const res = await send({ type: "probeLocalHub" });
    st.localHub = res && res.online ? { online: true, ...(res.hub || {}) } : { online: false };
    refreshDynamicAndHardwareHud();
    return st.localHub;
  }

  function onMovesMutated() {
    if (!st.uiReady) return;
    let plies = st.pageState && st.pageState.plies != null ? st.pageState.plies : moves.plyCountFast();
    if (plies !== st.lastPlies) {
      arrows.clear();
      st.lastAnalyzedKey = null;
    }
    st.plies = plies;
    st.lastPlies = plies;
    recompute();
  }

  function onPageMessage(ev) {
    if (ev.source !== window || !ev.data || ev.data.source !== "rookaxis") return;
    if (ev.data.type !== "state") return;
    st.pageState = ev.data.state || null;
    if (!st.uiReady) return;
    let plies = st.pageState && st.pageState.plies != null ? st.pageState.plies : moves.plyCountFast();
    if (plies !== st.lastPlies && st.lastPlies > 0) {
      arrows.clear();
      st.lastAnalyzedKey = null;
    }
    st.plies = plies;
    st.lastPlies = plies;
    recompute();
  }

  function onSettingsChanged() {
    if (!st.uiReady) return;
    ui.applySettings(st.settings);
    arrows.configure(st.settings);
    evalbar.configure(st.settings);
    refreshDynamicAndHardwareHud();

    if (st.settings.hiddenStealth) {
      arrows.clear();
      evalbar.hide();
    }

    if (st.lastResult && st.lastResultFen === st.fen && st.fen) {
      refreshExplainCard(st.fen, uciToSan(st.lastResult.best, st.fen), st.lastWdl, st.lastTiming);
    }

    const anyOn = st.settings.enabled || st.settings.autoMove;
    if (!anyOn) {
      clearWaitTimers();
      st.autoMovedFen = null;
      arrows.clear();
      evalbar.hide();
      engine.stop();
      ui.setThinking(false);
      st.lastAnalyzedKey = null;
      if (st.boardPresent && !st.gameOver) ui.setStatus("Paused — enable Auto or Arrows");
      return;
    }

    if (st.lastResult && st.lastResultFen === st.fen && st.fen) {
      const side = st.fen.split(" ")[1] || "w";
      arrows.show(buildBoardArrows(st.lastResult, st.fen, side));
    }

    recompute();
    if (st.settings.autoMove && st.lastResult && st.lastResultFen === st.fen) {
      const clocks = clock.readClocks();
      const posCtx = clock.inspectPositionContext(
        st.fen,
        st.sans,
        st.lastResult.best,
        st.lastResult,
        st.inBook,
        st.oppJustBlundered
      );
      const timing = clock.planMoveTiming({
        settings: st.settings,
        clocks,
        posCtx,
        movesLeftEst: st.lastMovesLeft,
        elapsedEngineMs: 220
      });
      scheduleHumanAutoMove(st.lastResult.best, st.lastResultFen, timing, clocks, posCtx);
    }
  }

  function wireStorage() {
    const handler = (changes, area) => {
      if (area !== "local") return;
      if (changes.settings) {
        st.settings = Object.assign({}, st.settings, changes.settings.newValue || {});
        onSettingsChanged();
      }
      if (changes.engineState) {
        st.engineState = Object.assign({}, st.engineState, changes.engineState.newValue || {});
        ui.setEngineStatus(st.engineState, st.progress);
        st.warmTried = false;
        if (st.engineState.installed) recompute();
      }
      if (changes.engineProgress) {
        st.progress = changes.engineProgress.newValue || st.progress;
        ui.setEngineStatus(st.engineState, st.progress);
        if (st.progress && st.progress.state === "ready") {
          st.warmTried = false;
          recompute();
        }
      }
      if (changes.rlMemory && rl && changes.rlMemory.newValue) {
        rl.mergeMemory(changes.rlMemory.newValue);
        st.rlSummary = rl.getSummary();
        ui.setRlStatus(st.rlSummary);
      }
    };

    if (guard && typeof guard.onStorageChanged === "function") {
      guard.onStorageChanged(handler);
    } else if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener(handler);
    }
  }

  async function init() {
    // Attach MAIN-world `page-hook.js` listener IMMEDIATELY before any async `await`
    // so early initial board FEN broadcasts are never missed during service-worker wake!
    onDom(window, "message", onPageMessage);

    if (rl && typeof rl.loadMemory === "function") {
      rl.loadMemory().then((sum) => {
        st.rlSummary = sum;
        if (ui.setRlStatus) ui.setRlStatus(sum);
      });
    }
    if (gamify && typeof gamify.load === "function") {
      gamify.onUnlock((ev) => {
        if (ui.showUnlockToast) ui.showUnlockToast(ev);
        if (st.settings && st.settings.soundAlerts) intel.playTone("turn");
      });
      gamify.load().then((snap) => {
        st.gamifySnap = snap;
        if (ui.setGamificationStatus) ui.setGamificationStatus(snap);
      });
    }

    const res = await send({ type: "getStatus" });
    if (!res) return; // Context dead or inactive; runtime-guard cleanly exited

    st.settings = res.settings;
    st.engineState = res.engine;
    st.progress = res.progress;
    st.offscreenInfo = res.offscreen || null;

    ui.init(st.settings, {
      onSaveSettings: savePartialSettings,
      onQuickMode: applyQuickMode,
      onApplyStrategyPreset: async (presetId) => {
        const out = await send({ type: "applyStrategyPreset", presetId });
        if (out && out.settings) {
          st.settings = out.settings;
          st.lastAnalyzedKey = null;
          onSettingsChanged();
          ui.setStatus("Preset: " + presetId.replace(/-/g, " ").toUpperCase());
        }
      },
      onProbeLocalHub: probeLocalGpuHub,
      onResetRl: async () => {
        if (!rl) return;
        const sum = await rl.resetMemory();
        st.rlSummary = sum;
        ui.setRlStatus(sum);
        ui.setStatus("Reset RL learned memory");
      },
      onResetGamification: async () => {
        if (!gamify) return;
        const snap = await gamify.resetAll();
        st.gamifySnap = snap;
        if (ui.setGamificationStatus) ui.setGamificationStatus(snap);
        ui.setStatus("Reset Opening Passport & Awards");
      },
      onCopyStudyLine: (text) => {
        if (!text) return;
        navigator.clipboard.writeText(text).then(() => ui.setStatus("Copied opening line: " + text));
      },
      onPlayBestOnce: () => playBestMoveOnce(),
      onPlaySpecificUci: (uci) => playBestMoveOnce(uci),
      onPreviewPv: previewPvOnBoard,
      onClearPreview: () => arrows.clearPreview(),
      onUploadWeights: uploadCustomWeightsFile,
      onDownloadMaia: async (presetId) => {
        ui.setStatus("Downloading " + presetId + "…");
        const dl = await send({ type: "downloadMaiaPreset", presetId });
        if (dl && dl.ok) {
          ui.setNetworksList(dl.customNets || []);
          savePartialSettings({ lc0Network: presetId });
          ui.setStatus("Installed " + presetId);
        } else {
          ui.setStatus("Download error: " + ((dl && dl.error) || "failed"));
        }
      },
      onDeleteWeights: async (id) => {
        const del = await send({ type: "deleteLc0Weights", id });
        if (del && del.ok) {
          ui.setNetworksList(del.customNets || []);
          savePartialSettings({ lc0Network: "maia-1900" });
          ui.setStatus("Removed custom network");
        }
      },
      onCopyFen: () => {
        if (!st.fen) return;
        navigator.clipboard.writeText(st.fen).then(() => ui.setStatus("Copied FEN to clipboard"));
      },
      onCopyPgn: () => {
        const pgn = intel.buildPgn(st.sans);
        if (!pgn) {
          ui.setStatus("No moves recorded yet");
          return;
        }
        navigator.clipboard.writeText(pgn).then(() => ui.setStatus("Copied PGN to clipboard"));
      },
      onResetReview: () => {
        intel.resetGame();
        ui.updateReview(intel.getSummary(st.myColor));
        ui.setStatus("Cleared game review history");
      },
      onResetAllSettings: async () => {
        const rst = await send({ type: "resetSettings" });
        if (rst && rst.settings) {
          st.settings = rst.settings;
          onSettingsChanged();
          ui.setStatus("Restored factory defaults");
        }
      }
    });

    if (res.offscreen && res.offscreen.customNets) {
      ui.setNetworksList(res.offscreen.customNets);
    }

    st.uiReady = true;
    arrows.configure(st.settings);
    evalbar.configure(st.settings);
    ui.setEngineStatus(st.engineState, st.progress);
    ui.updateReview(intel.getSummary("w"));
    if (cortex) ui.setOpponentProfile(cortex.getOpponentProfile());
    refreshDynamicAndHardwareHud();
    probeLocalGpuHub().catch(() => {});

    wireStorage();
    wireHotkeys();
    moves.observe(onMovesMutated);

    // Request an immediate fresh board-state push from MAIN-world `page-hook.js`!
    try {
      window.postMessage({ source: "rookaxis-req", type: "sync" }, "*");
    } catch (e) {}

    setTick(() => {
      recompute();
    }, 950);

    onDom(document, "visibilitychange", () => {
      if (document.hidden) {
        engine.stop();
        ui.setThinking(false);
      } else {
        st.lastAnalyzedKey = null;
        recompute();
      }
    });

    onDom(window, "pagehide", () => {
      clearWaitTimers();
      engine.shutdown();
    });

    if (guard) {
      guard.onCleanup(() => {
        clearWaitTimers();
        arrows.clear();
        evalbar.hide();
      });
    }

    if (!st.engineState.installed) {
      ui.setStatus("First run — configuring WebGPU-MCTS + SF19 + Lc0…");
      const inst = await send({ type: "install" });
      if (inst && inst.engine) st.engineState = inst.engine;
      ui.setEngineStatus(st.engineState, st.progress);
    }

    recompute();
  }

  init();

  return st;
})();
