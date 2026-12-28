// ROOKAXIS v3.0 — Dual-Speed Cognitive Human Thinker & Millisecond Reflex Clock Engine
// Combines:
//   1. Sub-Millisecond / <12ms Reflex Override (`milliReflexMode` or `<8s` Panic Scramble)
//   2. 4-Stage Human Cognitive Load Estimator (Ponder-Hit Anticipation Speedup, Candidate Branching,
//      Opponent-Blunder "Surprise Double-Take" Pause, and Brilliant/Trap Sacrifice Verification Pause)
//   3. Dynamic Clock-Aware Engine Search Budget Scaling (SF19 Depth & Lc0 MCTS Nodes).

globalThis.CM = globalThis.CM || {};

CM.clock = (function () {
  let streakFastCount = 0;
  let wasInBook = true;
  let initialClockGuessedMs = 180000;
  let highestObservedClockMs = 0;

  function randNormal() {
    let u = 0;
    let v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  }

  function sampleLogNormal(medianMs, sigma, minMs, maxMs) {
    const z = randNormal();
    const val = medianMs * Math.exp(sigma * z);
    return Math.round(Math.max(minMs, Math.min(maxMs, val)));
  }

  function parseClockText(raw) {
    if (!raw) return null;
    const cleaned = String(raw)
      .replace(/[^\d:.]/g, " ")
      .trim();
    const m = cleaned.match(/(\d+:)?(\d{1,2}):(\d{2})(?:\.(\d))?/);
    if (!m) return null;
    const hours = m[1] ? parseInt(m[1].replace(":", ""), 10) : 0;
    const mins = parseInt(m[2], 10);
    const secs = parseInt(m[3], 10);
    const tenths = m[4] ? parseInt(m[4], 10) : 0;
    if (isNaN(mins) || isNaN(secs)) return null;
    return (hours * 3600 + mins * 60 + secs) * 1000 + tenths * 100;
  }

  function formatMs(ms) {
    if (ms == null || isNaN(ms)) return "--:--";
    const clamped = Math.max(0, Math.round(ms));
    const totalSec = Math.floor(clamped / 1000);
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    if (clamped < 20000) {
      const tenths = Math.floor((clamped % 1000) / 100);
      return mins + ":" + String(secs).padStart(2, "0") + "." + tenths;
    }
    return String(mins).padStart(2, "0") + ":" + String(secs).padStart(2, "0");
  }

  function readClocks() {
    let myMs = null;
    let oppMs = null;

    const botRoot =
      document.querySelector("#board-layout-player-bottom") ||
      document.querySelector(".player-component.player-bottom");
    const topRoot =
      document.querySelector("#board-layout-player-top") ||
      document.querySelector(".player-component.player-top");

    const clockSel =
      '[data-cy="clock-time"], .clock-time-monospace, .clock-component, [class*="clock-time" i]';

    if (botRoot) {
      const el = botRoot.querySelector(clockSel);
      if (el) myMs = parseClockText(el.textContent);
    }
    if (topRoot) {
      const el = topRoot.querySelector(clockSel);
      if (el) oppMs = parseClockText(el.textContent);
    }

    if (myMs == null) {
      const clocks = document.querySelectorAll(".clock-component, .clock-time-monospace");
      if (clocks.length >= 2) {
        const arr = Array.from(clocks)
          .map((c) => ({ el: c, top: c.getBoundingClientRect().top, ms: parseClockText(c.textContent) }))
          .filter((x) => x.ms != null)
          .sort((a, b) => a.top - b.top);
        if (arr.length >= 2) {
          oppMs = arr[0].ms;
          myMs = arr[arr.length - 1].ms;
        }
      }
    }

    if (myMs == null) {
      const liBot = document.querySelector(".rclock-bottom .time, .rclock-bottom");
      const liTop = document.querySelector(".rclock-top .time, .rclock-top");
      if (liBot) myMs = parseClockText(liBot.textContent);
      if (liTop) oppMs = parseClockText(liTop.textContent);
    }

    if (myMs != null && myMs > highestObservedClockMs) {
      highestObservedClockMs = myMs;
      initialClockGuessedMs = myMs;
    }

    let tier = "normal";
    let category = "Blitz";
    const refInit = Math.max(initialClockGuessedMs, myMs || 180000);
    if (refInit <= 45000) category = "HyperBullet";
    else if (refInit <= 130000) category = "Bullet";
    else if (refInit <= 360000) category = "Blitz";
    else if (refInit <= 960000) category = "Rapid";
    else category = "Classical";

    if (myMs != null) {
      if (myMs < 8000) tier = "panic";
      else if (myMs < 22000) tier = "scramble";
      else if (myMs < 55000) tier = "focused";
      else tier = "normal";
    }

    return {
      myMs,
      oppMs,
      myFormatted: formatMs(myMs),
      oppFormatted: formatMs(oppMs),
      tier,
      category
    };
  }

  function inspectPositionContext(fen, sans, bestUci, result, inBook, oppJustBlundered) {
    const ctx = {
      legalCount: 25,
      isForced: false,
      isRecapture: false,
      inCheck: false,
      isCapture: false,
      isCheckMove: false,
      isBrilliant: !!(result && result.isBrilliant),
      isVenomousTrap: !!(result && result.isVenomousTrap),
      cacheHit: !!(result && result.cacheHit),
      oppJustBlundered: !!oppJustBlundered,
      pieceCount: 32,
      phase: "Opening",
      cpGap: 0,
      complexity: 0.45,
      reasonTag: "Standard"
    };

    if (!fen) return ctx;
    const boardPart = fen.split(" ")[0] || "";
    ctx.pieceCount = boardPart.replace(/[^pnbrqkPNBRQK]/g, "").length;
    const ply = Array.isArray(sans) ? sans.length : 0;

    if (ply <= 12 && ctx.pieceCount >= 26) ctx.phase = "Opening";
    else if (ctx.pieceCount <= 12 || ply >= 56) ctx.phase = "Endgame";
    else if (ply >= 24) ctx.phase = "Critical Mid";
    else ctx.phase = "Middlegame";

    if (typeof Chess !== "undefined") {
      try {
        const g = new Chess(fen);
        const legals = g.moves({ verbose: true });
        ctx.legalCount = legals.length;
        ctx.inCheck = g.in_check();
        if (legals.length === 1) {
          ctx.isForced = true;
        }
        if (bestUci && bestUci.length >= 4) {
          const from = bestUci.slice(0, 2);
          const to = bestUci.slice(2, 4);
          const found = legals.find((m) => m.from === from && m.to === to);
          if (found) {
            ctx.isCapture = !!(found.captured || (found.flags && found.flags.indexOf("c") !== -1));
            ctx.isCheckMove = /[+#]$/.test(found.san || "");
          }
          if (ctx.isCapture && Array.isArray(sans) && sans.length > 0) {
            const lastOpponentSan = String(sans[sans.length - 1] || "").replace(/[+#!?]=?[QRBN]?/g, "");
            const destMatch = lastOpponentSan.match(/([a-h][1-8])$/);
            if (destMatch && destMatch[1] === to && /x/.test(sans[sans.length - 1])) {
              ctx.isRecapture = true;
            }
          }
        }
      } catch (e) {}
    }

    const lines = (result && result.lines) || {};
    const l1 = lines[1];
    const l2 = lines[2];
    if (l1 && l2 && l1.score && l2.score) {
      const s1 = typeof l1.score.mate === "number" ? (l1.score.mate > 0 ? 1200 : -1200) : l1.score.cp || 0;
      const s2 = typeof l2.score.mate === "number" ? (l2.score.mate > 0 ? 1200 : -1200) : l2.score.cp || 0;
      ctx.cpGap = Math.abs(s1 - s2);
    }

    let comp = 0.38;
    if (ctx.isForced) {
      comp = 0.08;
      ctx.reasonTag = "Forced Only-Move";
    } else if (ctx.isRecapture && ctx.cpGap >= 80 && !ctx.isBrilliant) {
      comp = 0.14;
      ctx.reasonTag = "Snap Recapture";
    } else if (inBook && ply <= 12) {
      comp = 0.18;
      ctx.reasonTag = "Opening Theory";
    } else {
      if (ctx.isBrilliant) {
        comp += 0.32;
        ctx.reasonTag = "Brilliant Sac Check";
      } else if (ctx.isVenomousTrap) {
        comp += 0.24;
        ctx.reasonTag = "Trap Setup";
      } else if (ctx.oppJustBlundered) {
        comp += 0.22;
        ctx.reasonTag = "Blunder Punish Check";
      } else if (wasInBook && !inBook && ply >= 6 && ply <= 18) {
        comp += 0.24;
        ctx.reasonTag = "Book Exit Plan";
      }

      if (ctx.cpGap >= 140) {
        comp += 0.24;
        if (ctx.reasonTag === "Standard") ctx.reasonTag = "Critical Only-Line";
      } else if (ctx.cpGap >= 60) {
        comp += 0.13;
        if (ctx.reasonTag === "Standard") ctx.reasonTag = "Tactical Tension";
      }
      if (ctx.legalCount >= 34 && ctx.phase !== "Opening") comp += 0.10;
      if (
        result &&
        (result.engine === "fusion" || result.engine === "tri") &&
        result.sfBest &&
        result.lcBest &&
        result.sfBest !== result.lcBest
      ) {
        comp += 0.13;
        if (ctx.reasonTag === "Standard") ctx.reasonTag = "Strategic Split";
      }
    }

    wasInBook = !!inBook;
    ctx.complexity = Math.max(0.08, Math.min(0.98, Math.round(comp * 100) / 100));
    return ctx;
  }

  function planSearchBudget(settings, clocks, ply, pieceCount) {
    const s = settings || {};
    const baseDepth = Number(s.depth) || 18;
    const baseNodes = Number(s.lc0Nodes) || 90;
    const baseSfTime = Number(s.sfMoveTime) || 850;
    const baseLc0Time = Number(s.lc0MoveTime) || 1400;

    // Millisecond Hyper-Reflex Override: ultra-low-latency search when Ponder Cache misses
    if (s.milliReflexMode) {
      return {
        depth: Math.min(baseDepth, 9),
        lc0Nodes: 1,
        sfMoveTime: 90,
        lc0MoveTime: 110,
        forceFastEngine: "sf19",
        profileTag: "MILLI REFLEX"
      };
    }

    // Untimed / Computer Bot Games (e.g. 2800 Hikaru Bot, 2882 Magnus Bot, Coach, Analysis):
    // Maximize Grandmaster search depth & NNUE precision with zero artificial opening depth cap!
    if (!clocks || clocks.myMs == null) {
      return {
        depth: Math.max(baseDepth, 18),
        lc0Nodes: baseNodes,
        sfMoveTime: Math.max(baseSfTime, 900),
        lc0MoveTime: baseLc0Time,
        profileTag: "UNBEATABLE GM"
      };
    }

    if (s.dynamicSearchScaling === false) {
      return {
        depth: baseDepth,
        lc0Nodes: baseNodes,
        sfMoveTime: baseSfTime,
        lc0MoveTime: baseLc0Time,
        profileTag: "Fixed Budget"
      };
    }

    const myMs = clocks.myMs;
    const panicMs = Math.max(3, Number(s.panicThresholdSec) || 8) * 1000;

    if (myMs <= panicMs) {
      return {
        depth: Math.min(baseDepth, 10),
        lc0Nodes: 1,
        sfMoveTime: 90,
        lc0MoveTime: 110,
        forceFastEngine: "sf19",
        profileTag: "PANIC OVERDRIVE"
      };
    }

    if (myMs <= 22000) {
      return {
        depth: Math.min(baseDepth, 12),
        lc0Nodes: Math.min(baseNodes, 16),
        sfMoveTime: 210,
        lc0MoveTime: 300,
        forceFastEngine: "sf19",
        profileTag: "Scramble GM"
      };
    }

    if (myMs <= 60000) {
      return {
        depth: Math.max(14, Math.min(baseDepth, 15)),
        lc0Nodes: Math.min(baseNodes, 40),
        sfMoveTime: 360,
        lc0MoveTime: 650,
        profileTag: "Bullet GM"
      };
    }

    if (myMs <= 150000) {
      return {
        depth: Math.max(16, Math.min(baseDepth, 17)),
        lc0Nodes: Math.min(baseNodes, 85),
        sfMoveTime: 580,
        lc0MoveTime: 900,
        profileTag: "Blitz GM"
      };
    }

    if (myMs >= 180000 && ply >= 10 && pieceCount >= 10) {
      return {
        depth: Math.min(20, Math.max(18, baseDepth + 1)),
        lc0Nodes: Math.min(500, Math.round(baseNodes * 1.45)),
        sfMoveTime: Math.max(950, Math.round(baseSfTime * 1.2)),
        lc0MoveTime: Math.round(baseLc0Time * 1.35),
        profileTag: "Deep GM Lock"
      };
    }

    return {
      depth: Math.max(16, baseDepth),
      lc0Nodes: baseNodes,
      sfMoveTime: Math.max(700, baseSfTime),
      lc0MoveTime: baseLc0Time,
      profileTag: "Balanced GM"
    };
  }

  function planMoveTiming(params) {
    const { settings, clocks, posCtx, movesLeftEst, elapsedEngineMs } = params;
    const s = settings || {};
    const spent = Math.max(0, Math.round(elapsedEngineMs || 0));
    const panicMs = Math.max(3, Number(s.panicThresholdSec) || 8) * 1000;
    const myMs = clocks && clocks.myMs != null ? clocks.myMs : null;
    const oppMs = clocks && clocks.oppMs != null ? clocks.oppMs : null;

    // 1. Sub-Millisecond / Instant Reflex Mode (or <8s Hyper-Panic Scramble!)
    if (s.milliReflexMode || (myMs != null && myMs <= panicMs)) {
      const reflexTag = s.milliReflexMode ? "Milli-Reflex" : "Panic Overdrive";
      return {
        targetTotalMs: spent,
        waitMs: 0,
        elapsedEngineMs: spent,
        reflexFast: true,
        modeTag: reflexTag,
        complexityPct: Math.round((posCtx ? posCtx.complexity : 0.2) * 100)
      };
    }

    // 2. Human Cognitive 4-Stage Move-Dependent Thinking Model
    const paceMult = Math.max(0.3, Math.min(2.5, Number(s.humanPaceMultiplier) || 1.0));
    const minCfg = Math.max(70, Number(s.autoMoveMinMs) || 350);
    const maxCfg = Math.max(minCfg + 100, Number(s.autoMoveMaxMs) || 1750);

    let clockBudgetMedian = (minCfg + maxCfg) * 0.5;
    let hardCapMs = maxCfg * 2.45;

    if (myMs != null) {
      const estMoves = Math.max(
        12,
        Math.min(48, Number(movesLeftEst) || Math.max(15, Math.round(((posCtx && posCtx.pieceCount) || 24) * 1.15)))
      );
      const safetyReserve = Math.min(12000, myMs * 0.16);
      const usableMs = Math.max(1500, myMs - safetyReserve);
      const sustainablePerMove = usableMs / estMoves;

      clockBudgetMedian = Math.min(maxCfg * 1.35, Math.max(minCfg * 0.75, sustainablePerMove * 0.72));
      hardCapMs = Math.min(myMs * 0.22, Math.max(900, sustainablePerMove * 2.85));

      if (oppMs != null && oppMs < 15000 && myMs > 30000) {
        clockBudgetMedian *= 0.72;
      }
    }

    let targetMedian = clockBudgetMedian * paceMult;
    let sigma = 0.36;
    let modeTag = (posCtx && posCtx.reasonTag) || "Natural Rhythm";

    if (posCtx) {
      // Stage A: Ponder-Hit Perceptual Anticipation Speedup (opponent played expected move!)
      if (posCtx.cacheHit && !posCtx.isBrilliant && !posCtx.oppJustBlundered) {
        targetMedian *= 0.76;
      }

      if (posCtx.isForced) {
        targetMedian = Math.min(targetMedian, 270 * paceMult);
        sigma = 0.22;
        streakFastCount++;
      } else if (posCtx.isRecapture && s.fastRecaptures !== false && !posCtx.isBrilliant) {
        const snapBase = Math.max(170, Number(s.recaptureSnapMs) || 260);
        targetMedian = Math.min(targetMedian, snapBase * paceMult);
        sigma = 0.25;
        streakFastCount++;
      } else if (posCtx.isBrilliant && (myMs == null || myMs > 24000)) {
        // Stage B: Sacrifice Double-Check Contemplation (humans verify sacrifices before committing!)
        targetMedian *= 1.55 + Math.random() * 0.40;
        sigma = 0.38;
        modeTag = "Brilliant Sac Verify";
        streakFastCount = 0;
      } else if (posCtx.oppJustBlundered && !posCtx.isRecapture && (myMs == null || myMs > 20000)) {
        // Stage C: Post-Blunder "Surprise Double-Take" Pause (avoids robotic 0.15s tactical snaps!)
        targetMedian = Math.max(targetMedian * 1.25, 780 * paceMult);
        sigma = 0.32;
        modeTag = "Blunder Double-Check";
        streakFastCount = 0;
      } else if (posCtx.complexity <= 0.22) {
        targetMedian *= 0.62;
        sigma = 0.30;
        streakFastCount++;
      } else if (posCtx.complexity >= 0.72) {
        const deepProb = Math.max(0, Math.min(1, Number(s.deepThinkChance ?? 0.68)));
        if (Math.random() < deepProb && (myMs == null || myMs > 25000)) {
          targetMedian *= 1.65 + (posCtx.complexity - 0.7) * 1.9;
          sigma = 0.42;
          modeTag = posCtx.isVenomousTrap ? "Trap Calculation" : "Deep Think Tank";
          streakFastCount = 0;
        } else {
          targetMedian *= 1.18;
          streakFastCount = 0;
        }
      } else {
        if (streakFastCount >= 3 && Math.random() < 0.55) {
          targetMedian *= 1.35;
          modeTag = "Regroup Breath";
          streakFastCount = 0;
        } else {
          targetMedian *= 0.85 + posCtx.complexity * 0.55;
          streakFastCount = 0;
        }
      }
    }

    const floorMs = posCtx && (posCtx.isForced || posCtx.isRecapture) ? 130 : Math.max(135, minCfg * 0.55);
    const ceilMs = Math.max(floorMs + 150, hardCapMs);
    const targetTotalMs = sampleLogNormal(targetMedian, sigma, floorMs, ceilMs);

    const minPostEngineFloor = posCtx && (posCtx.isForced || posCtx.isRecapture) ? 45 : 85;
    const waitMs = Math.max(minPostEngineFloor, targetTotalMs - spent);

    return {
      targetTotalMs,
      waitMs,
      elapsedEngineMs: spent,
      reflexFast: false,
      modeTag,
      complexityPct: Math.round((posCtx ? posCtx.complexity : 0.45) * 100)
    };
  }

  function resetSession() {
    streakFastCount = 0;
    wasInBook = true;
    highestObservedClockMs = 0;
  }

  return {
    readClocks,
    parseClockText,
    formatMs,
    inspectPositionContext,
    planSearchBudget,
    planMoveTiming,
    resetSession
  };
})();
