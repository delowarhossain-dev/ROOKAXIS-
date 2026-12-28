// ROOKAXIS v4.0 — Persistent Cross-Game Reinforcement Learning (TD-Lambda / Contextual Bandit)
// & Automatic Live Opponent Dynamic Elo Scaling Engine.

globalThis.CM = globalThis.CM || {};

(function () {
  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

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

  // =========================================================================
  // 1. PERSISTENT CROSS-GAME REINFORCEMENT LEARNING (CM.rl)
  // =========================================================================
  const DEFAULT_RL_MEMORY = {
    version: 4,
    episodes: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    learningRate: 0.16,
    discountGamma: 0.92,
    qTable: {
      "unbeatable-gm": 0.65,
      "human-gm": 0.56,
      "crazy-tal": 0.58,
      "dynamic-elo": 0.55,
      "milli-reflex": 0.54
    },
    armCounts: {
      "unbeatable-gm": 1,
      "human-gm": 1,
      "crazy-tal": 1,
      "dynamic-elo": 1,
      "milli-reflex": 1
    },
    openingStats: {},
    learnedAdjustments: {
      shieldDeltaCp: 0,
      brillianceDelta: 0,
      winMaxDelta: 0,
      paceDelta: 0
    },
    recentGames: []
  };

  let rlMem = JSON.parse(JSON.stringify(DEFAULT_RL_MEMORY));
  let episodeTrace = [];
  let lastFinishedGameSig = "";
  let loadedFromStorage = false;

  function mergeMemory(raw) {
    if (!raw || typeof raw !== "object") return rlMem;
    rlMem = Object.assign({}, DEFAULT_RL_MEMORY, raw, {
      qTable: Object.assign({}, DEFAULT_RL_MEMORY.qTable, raw.qTable || {}),
      armCounts: Object.assign({}, DEFAULT_RL_MEMORY.armCounts, raw.armCounts || {}),
      openingStats: Object.assign({}, raw.openingStats || {}),
      learnedAdjustments: Object.assign(
        {},
        DEFAULT_RL_MEMORY.learnedAdjustments,
        raw.learnedAdjustments || {}
      ),
      recentGames: Array.isArray(raw.recentGames) ? raw.recentGames.slice(-15) : []
    });
    return rlMem;
  }

  async function loadMemory() {
    const res = await safeSend({ type: "getRlMemory" });
    if (res && res.rlMemory) {
      mergeMemory(res.rlMemory);
      loadedFromStorage = true;
    }
    return getSummary();
  }

  async function persistMemory() {
    await safeSend({ type: "saveRlMemory", rlMemory: rlMem });
  }

  function resolveActiveArm(settings) {
    const s = settings || {};
    if (s.milliReflexMode) return "milli-reflex";
    if (s.dynamicElo) return "dynamic-elo";
    if (s.strategyPreset === "crazy-tal-brilliance" || (!s.strictUnbeatable && Number(s.brillianceBoost || 0) >= 0.8)) {
      return "crazy-tal";
    }
    if (s.strictUnbeatable || s.strategyPreset === "unbeatable-gm" || Number(s.blunderShieldCp) === 0) {
      return "unbeatable-gm";
    }
    return "human-gm";
  }

  function recordStep(step) {
    if (!step || !step.fen) return;
    if (step.ply != null && step.ply <= 2 && episodeTrace.length > 6) {
      episodeTrace = [];
    }
    episodeTrace.push({
      ply: step.ply || episodeTrace.length + 1,
      arm: step.arm || "human-gm",
      evalCp: Number(step.evalCp) || 0,
      isBrilliant: !!step.isBrilliant,
      isVenomousTrap: !!step.isVenomousTrap,
      myClockMs: step.myClockMs != null ? Number(step.myClockMs) : null,
      eco: step.eco || "A00"
    });
    if (episodeTrace.length > 220) episodeTrace.shift();
  }

  function detectDomGameOutcome(myColor, lastEvalHintCp) {
    const color = myColor === "b" ? "b" : "w";
    if (typeof document !== "undefined" && document.querySelector) {
      const selectors = [
        ".game-over-header-header",
        ".game-over-message-component",
        ".modal-game-over-header-component",
        ".rcontrols .result",
        ".result-wrap .result",
        ".game__meta .status",
        ".status"
      ];
      let combined = "";
      for (const sel of selectors) {
        try {
          const el = document.querySelector(sel);
          if (el && el.textContent) combined += " " + el.textContent.trim();
        } catch (e) {}
      }
      const txt = combined.replace(/\s+/g, " ").trim();
      if (txt) {
        if (/you won|white won|1\s*-\s*0/i.test(txt)) {
          if (/you won/i.test(txt)) return "win";
          if (/white won|1\s*-\s*0/i.test(txt)) return color === "w" ? "win" : "loss";
        }
        if (/you lost|black won|0\s*-\s*1/i.test(txt)) {
          if (/you lost/i.test(txt)) return "loss";
          if (/black won|0\s*-\s*1/i.test(txt)) return color === "b" ? "win" : "loss";
        }
        if (/draw|stalemate|repetition|insufficient|1\/2|½/i.test(txt)) {
          return "draw";
        }
      }
    }

    // Fallback to terminal evaluation heuristic
    const cp = Number(lastEvalHintCp) || 0;
    if (cp >= 350) return "win";
    if (cp <= -350) return "loss";
    return "draw";
  }

  // TD(lambda) / Monte-Carlo Return Q-Update after a completed game
  async function finishEpisode(params) {
    params = params || {};
    const plies = Number(params.plies) || episodeTrace.length;
    if (plies < 4 && !params.force) return getSummary();

    const sig = (params.finalFen || "end") + "|" + plies + "|" + (params.outcome || "");
    if (sig === lastFinishedGameSig && !params.force) return getSummary();
    lastFinishedGameSig = sig;

    const outcome =
      params.outcome || detectDomGameOutcome(params.myColor || "w", params.lastEvalHintCp || 0);
    const baseReward = outcome === "win" ? 1.0 : outcome === "draw" ? 0.15 : -1.0;
    const avgCpl = params.avgCpl != null ? Number(params.avgCpl) : null;
    const accBonus = avgCpl != null ? clamp((28 - avgCpl) / 160, -0.18, 0.18) : 0;

    let minClockMs = params.minClockMs != null ? Number(params.minClockMs) : null;
    let hadBrillianceOrTrap = false;
    for (let i = 0; i < episodeTrace.length; i++) {
      const st = episodeTrace[i];
      if (st.isBrilliant || st.isVenomousTrap) hadBrillianceOrTrap = true;
      if (st.myClockMs != null && (minClockMs == null || st.myClockMs < minClockMs)) {
        minClockMs = st.myClockMs;
      }
    }

    const clockPenalty = minClockMs != null && minClockMs < 4500 && outcome === "loss" ? -0.22 : 0;
    const totalReward = clamp(baseReward + accBonus + clockPenalty, -1.25, 1.25);
    // Normalize reward from [-1.25, 1.25] into [0, 1] Q-value scale for smooth display & bandit stability
    const normReturn = clamp((totalReward + 1.0) / 2.0, 0.02, 0.99);

    rlMem.episodes += 1;
    if (outcome === "win") rlMem.wins += 1;
    else if (outcome === "draw") rlMem.draws += 1;
    else rlMem.losses += 1;

    const alpha = clamp(Number(rlMem.learningRate) || 0.16, 0.04, 0.45);
    const gamma = clamp(Number(rlMem.discountGamma) || 0.92, 0.7, 0.99);

    // Backward TD(lambda) trace update across visited strategy arms
    const activeArm = params.arm || (episodeTrace.length ? episodeTrace[episodeTrace.length - 1].arm : "human-gm");
    if (episodeTrace.length > 0) {
      let gReturn = normReturn;
      const startIdx = Math.max(0, episodeTrace.length - 24);
      for (let t = episodeTrace.length - 1; t >= startIdx; t--) {
        const stepArm = episodeTrace[t].arm || activeArm;
        const oldQ = rlMem.qTable[stepArm] != null ? rlMem.qTable[stepArm] : 0.55;
        const stepIntermediate = clamp(0.5 + episodeTrace[t].evalCp / 900, 0.05, 0.95);
        const target = 0.78 * gReturn + 0.22 * stepIntermediate;
        rlMem.qTable[stepArm] = Math.round(clamp(oldQ + (alpha * 0.35) * (target - oldQ), 0.05, 0.99) * 1000) / 1000;
        gReturn = gamma * gReturn + (1 - gamma) * stepIntermediate;
      }
    } else {
      const oldQ = rlMem.qTable[activeArm] != null ? rlMem.qTable[activeArm] : 0.55;
      rlMem.qTable[activeArm] = Math.round(clamp(oldQ + alpha * (normReturn - oldQ), 0.05, 0.99) * 1000) / 1000;
    }
    rlMem.armCounts[activeArm] = (rlMem.armCounts[activeArm] || 0) + 1;

    // Update Opening ECO Q-Score
    const eco = params.eco || (episodeTrace[0] && episodeTrace[0].eco) || "A00";
    const op = rlMem.openingStats[eco] || { games: 0, wins: 0, draws: 0, losses: 0, qScore: 0.55 };
    op.games += 1;
    if (outcome === "win") op.wins += 1;
    else if (outcome === "draw") op.draws += 1;
    else op.losses += 1;
    op.qScore = Math.round((op.qScore + alpha * (normReturn - op.qScore)) * 1000) / 1000;
    rlMem.openingStats[eco] = op;

    // Policy Gradient / Heuristic Hyperparameter Self-Tuning
    const adj = rlMem.learnedAdjustments;
    if (outcome === "loss") {
      if (minClockMs != null && minClockMs < 6500) {
        adj.paceDelta = Math.round(clamp(adj.paceDelta - 0.06, -0.25, 0.20) * 100) / 100;
      }
      if (avgCpl != null && avgCpl > 36) {
        adj.shieldDeltaCp = Math.round(clamp(adj.shieldDeltaCp - 3, -12, 16));
      }
      if (hadBrillianceOrTrap) {
        adj.brillianceDelta = Math.round(clamp(adj.brillianceDelta - 0.03, -0.18, 0.20) * 100) / 100;
      }
    } else if (outcome === "win") {
      if (hadBrillianceOrTrap) {
        adj.brillianceDelta = Math.round(clamp(adj.brillianceDelta + 0.035, -0.18, 0.20) * 100) / 100;
      }
      if (avgCpl != null && avgCpl <= 22) {
        adj.shieldDeltaCp = Math.round(clamp(adj.shieldDeltaCp + 1, -12, 16));
      }
    } else if (outcome === "draw") {
      adj.winMaxDelta = Math.round(clamp(adj.winMaxDelta + 0.025, -0.10, 0.12) * 100) / 100;
    }

    rlMem.recentGames.push({
      at: Date.now(),
      outcome,
      arm: activeArm,
      eco,
      oppElo: params.oppElo || null,
      avgCpl,
      reward: Math.round(totalReward * 100) / 100
    });
    if (rlMem.recentGames.length > 15) rlMem.recentGames.shift();

    episodeTrace = [];
    await persistMemory();
    return getSummary();
  }

  function getBestLearnedArm() {
    let bestArm = "crazy-tal";
    let bestVal = -1;
    const totalN = Object.values(rlMem.armCounts).reduce((a, b) => a + b, 0) || 1;
    for (const arm of Object.keys(rlMem.qTable)) {
      const q = rlMem.qTable[arm];
      const n = rlMem.armCounts[arm] || 1;
      // UCB1 exploration bonus
      const ucb = q + 0.08 * Math.sqrt(Math.log(totalN + 1) / n);
      if (ucb > bestVal) {
        bestVal = ucb;
        bestArm = arm;
      }
    }
    return bestArm;
  }

  function getSummary() {
    const ep = rlMem.episodes || 0;
    const winRatePct = ep > 0 ? Math.round(((rlMem.wins + 0.5 * rlMem.draws) / ep) * 100) : null;
    const bestArm = getBestLearnedArm();
    return {
      loaded: loadedFromStorage,
      episodes: ep,
      wins: rlMem.wins,
      draws: rlMem.draws,
      losses: rlMem.losses,
      winRatePct,
      bestArm,
      qTable: Object.assign({}, rlMem.qTable),
      learnedAdjustments: Object.assign({}, rlMem.learnedAdjustments),
      recentGames: rlMem.recentGames.slice(-5)
    };
  }

  async function resetMemory() {
    rlMem = JSON.parse(JSON.stringify(DEFAULT_RL_MEMORY));
    episodeTrace = [];
    lastFinishedGameSig = "";
    await safeSend({ type: "resetRlMemory" });
    return getSummary();
  }

  // =========================================================================
  // 2. AUTOMATIC DYNAMIC ELO SCALING ENGINE (CM.elo)
  // =========================================================================
  let lastScrapedOppElo = null;
  let lastScrapedMyElo = null;

  function parseRatingNumber(text) {
    if (!text) return null;
    const m = String(text).match(/\b([4-9]\d{2}|[12]\d{3}|3[0-4]\d{2})\b/);
    if (!m) return null;
    const n = parseInt(m[1], 10);
    return n >= 400 && n <= 3400 ? n : null;
  }

  function scrapeRatingFromRoot(root) {
    if (!root || !root.querySelector) return null;
    const ratingSels = [
      '[data-cy="user-tagline-rating"]',
      ".user-tagline-rating",
      ".cc-user-rating-white",
      ".cc-user-rating-black",
      '[class*="user-rating" i]',
      "rating",
      ".rating"
    ];
    for (const sel of ratingSels) {
      try {
        const el = root.querySelector(sel);
        if (el && el.textContent) {
          const val = parseRatingNumber(el.textContent);
          if (val) return val;
        }
      } catch (e) {}
    }
    return null;
  }

  function readDomRatings() {
    if (typeof document === "undefined" || !document.querySelector) {
      return { oppDomElo: lastScrapedOppElo, myDomElo: lastScrapedMyElo };
    }

    const topRoots = [
      document.querySelector("#board-layout-player-top"),
      document.querySelector(".player-component.player-top"),
      document.querySelector(".ruser-top"),
      document.querySelector(".game__meta .player.top")
    ].filter(Boolean);

    const botRoots = [
      document.querySelector("#board-layout-player-bottom"),
      document.querySelector(".player-component.player-bottom"),
      document.querySelector(".ruser-bottom"),
      document.querySelector(".game__meta .player.bottom")
    ].filter(Boolean);

    for (const r of topRoots) {
      const val = scrapeRatingFromRoot(r);
      if (val) {
        lastScrapedOppElo = val;
        break;
      }
    }
    for (const r of botRoots) {
      const val = scrapeRatingFromRoot(r);
      if (val) {
        lastScrapedMyElo = val;
        break;
      }
    }

    return { oppDomElo: lastScrapedOppElo, myDomElo: lastScrapedMyElo };
  }

  function computeDynamicProfile(settings, oppProfile, explicitOppElo) {
    const s = settings || {};
    const dom = readDomRatings();
    const domOpp = explicitOppElo != null ? Number(explicitOppElo) : dom.oppDomElo;

    const movesObs = oppProfile && oppProfile.movesObserved ? oppProfile.movesObserved : 0;
    const oppCpl = oppProfile && oppProfile.emaCpl != null ? oppProfile.emaCpl : 34;
    // Live performance Elo estimated from opponent's average Centipawn Loss
    const perfElo = clamp(Math.round(2520 - oppCpl * 13.5), 800, 2750);

    let estimatedOppElo = 1600;
    if (domOpp && movesObs >= 4) {
      estimatedOppElo = Math.round(0.72 * domOpp + 0.28 * perfElo);
    } else if (domOpp) {
      estimatedOppElo = domOpp;
    } else if (movesObs >= 2) {
      estimatedOppElo = perfElo;
    }

    const edge = clamp(Number(s.dynamicEloEdge != null ? s.dynamicEloEdge : 100), 20, 400);
    const targetElo = clamp(estimatedOppElo + edge, 1000, 2850);

    let recommendedMaia = "maia-1900";
    if (targetElo < 1380) recommendedMaia = "maia-1100";
    else if (targetElo < 1780) recommendedMaia = "maia-1500";

    const sfLimitStrength = targetElo < 2550;
    const sfElo = clamp(targetElo, 1320, 2850);

    let shieldCp = 24;
    let dynamicTemperature = 0.075;
    let dynamicHumanSample = false;
    let depthCap = 14;

    if (targetElo < 1350) {
      shieldCp = 56;
      dynamicTemperature = 0.165;
      dynamicHumanSample = true;
      depthCap = 9;
    } else if (targetElo < 1650) {
      shieldCp = 40;
      dynamicTemperature = 0.12;
      dynamicHumanSample = true;
      depthCap = 11;
    } else if (targetElo < 1950) {
      shieldCp = 28;
      dynamicTemperature = 0.09;
      dynamicHumanSample = true;
      depthCap = 12;
    } else if (targetElo < 2250) {
      shieldCp = 22;
      dynamicTemperature = 0.075;
      dynamicHumanSample = false;
      depthCap = 14;
    } else {
      shieldCp = 16;
      dynamicTemperature = 0.055;
      dynamicHumanSample = false;
      depthCap = 16;
    }

    return {
      enabled: !!s.dynamicElo,
      oppDomElo: domOpp || null,
      myDomElo: dom.myDomElo || null,
      perfElo,
      estimatedOppElo,
      edge,
      targetElo,
      recommendedMaia,
      sfLimitStrength,
      sfElo,
      shieldCp,
      dynamicTemperature,
      dynamicHumanSample,
      depthCap
    };
  }

  function resetScrapedElo() {
    lastScrapedOppElo = null;
    lastScrapedMyElo = null;
  }

  CM.rl = {
    loadMemory,
    recordStep,
    finishEpisode,
    detectDomGameOutcome,
    resolveActiveArm,
    getBestLearnedArm,
    getSummary,
    resetMemory,
    mergeMemory
  };

  CM.elo = {
    readDomRatings,
    parseRatingNumber,
    computeDynamicProfile,
    resetScrapedElo
  };
})();
