// ROOKAXIS v3.0 — Bilingual (English & Banglish/বাংলা) Explainable Chess AI Narrator
// Explains WHICH move was chosen, WHY it was chosen (tactical motifs, SEE sacrifice math,
// 2-ply refutation cliff traps, WDL win odds, opponent psychographic profile & cognitive timing),
// and formats calibrated Softmax selection probability bars across candidate moves.

globalThis.CM = globalThis.CM || {};

CM.explainer = (function () {
  const MOTIF_LABELS_EN = {
    SACRIFICE: "Material Sacrifice",
    FORK: "Double-Attack Fork",
    PIN_SKEWER: "Pin / X-Ray Skewer",
    DISCOVERED: "Discovered Attack",
    KING_RING_HIT: "King-Shield Strike",
    BACK_RANK: "Back-Rank Mate Threat"
  };

  const MOTIF_LABELS_BN = {
    SACRIFICE: "Material Sacrifice",
    FORK: "Double-Attack Fork",
    PIN_SKEWER: "Pin / Skewer X-Ray",
    DISCOVERED: "Discovered Check/Attack",
    KING_RING_HIT: "Direct King-Zone Attack",
    BACK_RANK: "Back-Rank Threat"
  };

  function describeMotifs(motifs, lang) {
    if (!Array.isArray(motifs) || !motifs.length) return "";
    const dict = lang === "bn" ? MOTIF_LABELS_BN : MOTIF_LABELS_EN;
    return motifs.map((m) => dict[m] || m).join(" + ");
  }

  function buildExplanation(params) {
    const {
      fen,
      result,
      bestSan,
      wdl,
      timing,
      oppProfile,
      lang,
      uciToSan,
      applyMoveFen
    } = params;

    if (!result || !result.best) {
      return {
        headlineBadge: "WAITING",
        probBars: [],
        narrative: lang === "bn" ? "Board position analyze kora hocche…" : "Analyzing board position…",
        metaChips: []
      };
    }

    const isBn = lang === "bn";
    const moveName = bestSan || result.best;
    const totalWdl = wdl ? Math.max(1, wdl.w + wdl.d + wdl.l) : 1000;
    const winPct = wdl ? Math.round((wdl.w / totalWdl) * 100) : 52;
    const drawPct = wdl ? Math.round((wdl.d / totalWdl) * 100) : 24;
    const humanFit = result.humanFitPct != null ? result.humanFitPct : 88;

    const tactics = result.tactics || { seeCp: 0, motifs: [], isSacrifice: false };
    const trap = result.trapInfo || null;
    const motifsText = describeMotifs(tactics.motifs, isBn ? "bn" : "en");

    // Translate 2-ply trap defence & bait moves into readable SAN on the post-move FEN
    let onlyDefSan = trap && trap.onlyDefenseUci ? trap.onlyDefenseUci : "";
    let baitSan = trap && trap.baitMoveUci ? trap.baitMoveUci : "";
    if (trap && typeof applyMoveFen === "function" && typeof uciToSan === "function") {
      const nextFen = applyMoveFen(fen, result.best);
      if (nextFen) {
        if (trap.onlyDefenseUci) onlyDefSan = uciToSan(trap.onlyDefenseUci, nextFen);
        if (trap.baitMoveUci) baitSan = uciToSan(trap.baitMoveUci, nextFen);
      }
    }

    // Build Candidate Probability Bars (up to 4 candidates summing cleanly)
    let probBars = [];
    if (Array.isArray(result.candidateProbs) && result.candidateProbs.length) {
      probBars = result.candidateProbs.slice(0, 4).map((c) => ({
        uci: c.uci,
        san: typeof uciToSan === "function" ? uciToSan(c.uci, fen) : c.uci,
        probPct: c.probPct,
        badge: c.badge || "CANDIDATE",
        isBrilliant: !!c.isBrilliant,
        isVenomousTrap: !!c.isVenomousTrap
      }));
    } else {
      probBars = [
        {
          uci: result.best,
          san: moveName,
          probPct: 100,
          badge: result.moveBadge || "BEST",
          isBrilliant: !!result.isBrilliant,
          isVenomousTrap: !!result.isVenomousTrap
        }
      ];
    }

    const topProb = probBars[0] ? probBars[0].probPct : 100;
    let headlineBadge = result.moveBadge || "OPTIMAL";
    if (result.isBrilliant) headlineBadge = "BRILLIANT !!";
    else if (result.isVenomousTrap && trap) headlineBadge = "TRAP " + trap.trapProbPct + "%";
    else if (timing && timing.reflexFast) headlineBadge = "MILLI REFLEX";

    // Generate causal narrative explaining WHY this move was chosen
    let narrative = "";
    if (result.isBrilliant) {
      const sacPawns = (Math.abs(tactics.seeCp || 150) / 100).toFixed(1);
      if (isBn) {
        narrative =
          moveName +
          "!! (" +
          topProb +
          "% AI Confidence) — Brilliant piece sacrifice (~" +
          sacPawns +
          " point material give-up" +
          (motifsText ? ", " + motifsText : "") +
          ")! Opponent er defense venge " +
          winPct +
          "% Win probability lock koreche.";
      } else {
        narrative =
          moveName +
          "!! (" +
          topProb +
          "% AI Confidence) — Brilliant sacrifice (~" +
          sacPawns +
          " pawns SEE investment" +
          (motifsText ? " with " + motifsText : "") +
          ") shattering enemy coordination while locking " +
          winPct +
          "% Win odds.";
      }
    } else if (result.isVenomousTrap && trap) {
      const gainStr = "+" + ((trap.ourGainOnBaitCp || 240) / 100).toFixed(1);
      if (isBn) {
        narrative =
          moveName +
          "?! (" +
          trap.trapProbPct +
          "% Trap Odds) — Tricky practical trap! Opponent shudhu '" +
          (onlyDefSan || "1ta hard move") +
          "' khellei tikbe; kintu natural '" +
          (baitSan || "recapture") +
          "' khellei " +
          gainStr +
          " winning crush!";
      } else {
        narrative =
          moveName +
          "?! (" +
          trap.trapProbPct +
          "% Trap Success) — Venomous human trap! Only '" +
          (onlyDefSan || "one narrow move") +
          "' survives; natural human reply '" +
          (baitSan || "bait") +
          "' collapses into " +
          gainStr +
          " advantage!";
      }
    } else if (motifsText) {
      if (isBn) {
        narrative =
          moveName +
          " (" +
          topProb +
          "% Prob) — " +
          motifsText +
          " create kore opponent k chap-e rakha hoyeche (Win " +
          winPct +
          "%, Human Fit " +
          humanFit +
          "%).";
      } else {
        narrative =
          moveName +
          " (" +
          topProb +
          "% Prob) — Executes " +
          motifsText +
          " to seize tactical initiative (Win " +
          winPct +
          "%, Human Naturalness " +
          humanFit +
          "%).";
      }
    } else if (result.consensus) {
      if (isBn) {
        narrative =
          moveName +
          " (" +
          topProb +
          "% Prob) — Stockfish 19, Leela Lc0 ebong Maia 3-ti engine eksathe ei move lock koreche (Win " +
          winPct +
          "% / Draw " +
          drawPct +
          "%, Human Fit " +
          humanFit +
          "%).";
      } else {
        narrative =
          moveName +
          " (" +
          topProb +
          "% Prob) — Unanimous 3-engine consensus across Stockfish 19, Leela Lc0, and Maia (Win " +
          winPct +
          "% / Draw " +
          drawPct +
          "%, Human Fit " +
          humanFit +
          "%).";
      }
    } else {
      if (isBn) {
        narrative =
          moveName +
          " (" +
          topProb +
          "% Prob) — Blunder-Shield safe rekhe highest Win chance (" +
          winPct +
          "%) ebong " +
          humanFit +
          "% human-style natural play balance kore select kora hoyeche.";
      } else {
        narrative =
          moveName +
          " (" +
          topProb +
          "% Prob) — Selected by Cortex-MLP to maximize Win probability (" +
          winPct +
          "%) with " +
          humanFit +
          "% human naturalness under Blunder-Shield protection.";
      }
    }

    // Add concise timing & opponent adaptation note
    if (timing) {
      if (timing.reflexFast) {
        narrative += isBn
          ? " [Millisecond Reflex mode-e instant dispatch!]"
          : " [Instant Millisecond Reflex dispatch!]";
      } else if (timing.modeTag && timing.targetTotalMs) {
        const sec = (timing.targetTotalMs / 1000).toFixed(2) + "s";
        narrative += isBn
          ? " [Human Think: " + sec + " · " + timing.modeTag + "]"
          : " [Human Think: " + sec + " · " + timing.modeTag + "]";
      }
    }

    // Meta telemetry chips
    const metaChips = [];
    if (result.cacheHit) {
      metaChips.push("Ponder Hit " + (result.decisionLatencyMs || 0.3) + "ms");
    } else if (result.decisionLatencyMs != null) {
      metaChips.push("AI " + Math.round(result.decisionLatencyMs) + "ms");
    }
    if (oppProfile && oppProfile.movesObserved >= 2) {
      metaChips.push("Opp: " + oppProfile.archetype);
    }
    if (result.cortexIntent && result.cortexIntent.dominant) {
      metaChips.push(result.cortexIntent.dominant.replace(/_/g, " "));
    }

    return {
      headlineBadge,
      probBars,
      narrative,
      metaChips
    };
  }

  return {
    buildExplanation,
    describeMotifs
  };
})();
