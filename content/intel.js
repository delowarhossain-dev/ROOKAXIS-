// ROOKAXIS — Chess Intelligence, Offline ECO Opening Book, Accuracy & Game Review Engine

globalThis.CM = globalThis.CM || {};

CM.intel = (function () {
  // Prefix-sorted canonical opening book (longest move sequences matched first)
  const RAW_OPENINGS = [
    ["A00", "Starting Position", ""],
    ["B20", "Sicilian Defense", "e4 c5"],
    ["B22", "Sicilian Defense: Alapin Variation", "e4 c5 c3"],
    ["B23", "Sicilian Defense: Closed", "e4 c5 Nc3"],
    ["B21", "Sicilian Defense: Smith-Morra Gambit", "e4 c5 d4 cxd4 c3"],
    ["B30", "Sicilian Defense: Rossolimo Variation", "e4 c5 Nf3 Nc6 Bb5"],
    ["B33", "Sicilian Defense: Sveshnikov Variation", "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5"],
    ["B40", "Sicilian Defense: French Variation", "e4 c5 Nf3 e6"],
    ["B50", "Sicilian Defense: Modern Variations", "e4 c5 Nf3 d6"],
    ["B70", "Sicilian Defense: Dragon Variation", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6"],
    ["B80", "Sicilian Defense: Scheveningen", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6"],
    ["B90", "Sicilian Defense: Najdorf Variation", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6"],
    ["C00", "French Defense", "e4 e6"],
    ["C01", "French Defense: Exchange Variation", "e4 e6 d4 d5 exd5 exd5"],
    ["C02", "French Defense: Advance Variation", "e4 e6 d4 d5 e5"],
    ["C03", "French Defense: Tarrasch Variation", "e4 e6 d4 d5 Nd2"],
    ["C11", "French Defense: Classical", "e4 e6 d4 d5 Nc3 Nf6"],
    ["C15", "French Defense: Winawer Variation", "e4 e6 d4 d5 Nc3 Bb4"],
    ["B10", "Caro-Kann Defense", "e4 c6"],
    ["B12", "Caro-Kann Defense: Advance Variation", "e4 c6 d4 d5 e5"],
    ["B13", "Caro-Kann Defense: Exchange Variation", "e4 c6 d4 d5 exd5 cxd5"],
    ["B14", "Caro-Kann Defense: Panov Attack", "e4 c6 d4 d5 exd5 cxd5 c4"],
    ["B18", "Caro-Kann Defense: Classical", "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5"],
    ["B01", "Scandinavian Defense", "e4 d5"],
    ["B02", "Alekhine Defense", "e4 Nf6"],
    ["B06", "Modern Defense", "e4 g6"],
    ["B07", "Pirc Defense", "e4 d6 d4 Nf6 Nc3 g6"],
    ["C20", "King's Pawn Game", "e4 e5"],
    ["C21", "Center Game", "e4 e5 d4 exd4"],
    ["C23", "Bishop's Opening", "e4 e5 Bc4"],
    ["C25", "Vienna Game", "e4 e5 Nc3"],
    ["C30", "King's Gambit", "e4 e5 f4"],
    ["C41", "Philidor Defense", "e4 e5 Nf3 d6"],
    ["C42", "Petrov's Defense", "e4 e5 Nf3 Nf6"],
    ["C44", "Scotch Game", "e4 e5 Nf3 Nc6 d4"],
    ["C47", "Four Knights Game", "e4 e5 Nf3 Nc6 Nc3 Nf6"],
    ["C50", "Italian Game", "e4 e5 Nf3 Nc6 Bc4"],
    ["C51", "Italian Game: Evans Gambit", "e4 e5 Nf3 Nc6 Bc4 Bc5 b4"],
    ["C53", "Italian Game: Giuoco Piano", "e4 e5 Nf3 Nc6 Bc4 Bc5 c3"],
    ["C55", "Italian Game: Two Knights Defense", "e4 e5 Nf3 Nc6 Bc4 Nf6"],
    ["C57", "Italian Game: Fried Liver Attack", "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7"],
    ["C60", "Ruy Lopez", "e4 e5 Nf3 Nc6 Bb5"],
    ["C65", "Ruy Lopez: Berlin Defense", "e4 e5 Nf3 Nc6 Bb5 Nf6"],
    ["C68", "Ruy Lopez: Exchange Variation", "e4 e5 Nf3 Nc6 Bb5 a6 Bxc6"],
    ["C78", "Ruy Lopez: Morphy Defense", "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O"],
    ["C89", "Ruy Lopez: Marshall Attack", "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d5"],
    ["D00", "Queen's Pawn Game", "d4 d5"],
    ["D02", "London System", "d4 d5 Nf3 Nf6 Bf4"],
    ["A45", "London System", "d4 Nf6 Bf4"],
    ["A45", "Trompowsky Attack", "d4 Nf6 Bg5"],
    ["D06", "Queen's Gambit", "d4 d5 c4"],
    ["D10", "Slav Defense", "d4 d5 c4 c6"],
    ["D20", "Queen's Gambit Accepted", "d4 d5 c4 dxc4"],
    ["D30", "Queen's Gambit Declined", "d4 d5 c4 e6"],
    ["D43", "Semi-Slav Defense", "d4 d5 c4 c6 Nf3 Nf6 Nc3 e6"],
    ["E00", "Catalan Opening", "d4 Nf6 c4 e6 g3"],
    ["E12", "Queen's Indian Defense", "d4 Nf6 c4 e6 Nf3 b6"],
    ["E11", "Bogo-Indian Defense", "d4 Nf6 c4 e6 Nf3 Bb4+"],
    ["E20", "Nimzo-Indian Defense", "d4 Nf6 c4 e6 Nc3 Bb4"],
    ["E60", "King's Indian Defense", "d4 Nf6 c4 g6"],
    ["E70", "King's Indian Defense: Classical", "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6"],
    ["D80", "Grunfeld Defense", "d4 Nf6 c4 g6 Nc3 d5"],
    ["A56", "Benoni Defense", "d4 Nf6 c4 c5"],
    ["A57", "Benko Gambit", "d4 Nf6 c4 c5 d5 b5"],
    ["A80", "Dutch Defense", "d4 f5"],
    ["A10", "English Opening", "c4"],
    ["A20", "English Opening: Reversed Sicilian", "c4 e5"],
    ["A30", "English Opening: Symmetrical", "c4 c5"],
    ["A04", "Reti Opening", "Nf3"],
    ["A07", "King's Indian Attack", "Nf3 d5 g3"],
    ["A02", "Bird's Opening", "f4"],
    ["A01", "Nimzo-Larsen Attack", "b3"]
  ].sort((a, b) => b[2].length - a[2].length);

  let currentOpening = { eco: "A00", name: "Starting Position" };
  let evalByPly = new Map(); // ply -> { ply, fen, whiteCp, bestUci, san, mover }
  let moveReviews = new Map(); // ply -> { ply, san, mover, cpl, accuracy, grade }
  let audioCtx = null;

  function detectLocalOpening(sans) {
    if (!sans || !sans.length) {
      currentOpening = { eco: "A00", name: "Starting Position" };
      return currentOpening;
    }
    const cleanStr = sans
      .slice(0, 24)
      .map((s) => String(s).replace(/[+#!?]/g, ""))
      .join(" ");
    for (let i = 0; i < RAW_OPENINGS.length; i++) {
      const [eco, name, seq] = RAW_OPENINGS[i];
      if (!seq) continue;
      if (cleanStr === seq || cleanStr.indexOf(seq + " ") === 0) {
        currentOpening = { eco, name };
        return currentOpening;
      }
    }
    return currentOpening;
  }

  function scoreToWhiteCp(score, sideToMove) {
    if (!score) return null;
    const sign = sideToMove === "b" ? -1 : 1;
    if (typeof score.mate === "number") {
      const m = score.mate * sign;
      if (m === 0) return 0;
      return m > 0 ? 1500 - Math.min(20, Math.abs(m)) * 10 : -1500 + Math.min(20, Math.abs(m)) * 10;
    }
    if (typeof score.cp === "number") {
      return score.cp * sign;
    }
    return null;
  }

  function winPctFromCp(cp) {
    const clamped = Math.max(-1200, Math.min(1200, cp));
    return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
  }

  function classifyMove(cpl, matchedBest) {
    if (matchedBest || cpl <= 10) return "Best";
    if (cpl <= 26) return "Excellent";
    if (cpl <= 55) return "Good";
    if (cpl <= 110) return "Inaccuracy";
    if (cpl <= 230) return "Mistake";
    return "Blunder";
  }

  function resetGame() {
    evalByPly.clear();
    moveReviews.clear();
    currentOpening = { eco: "A00", name: "Starting Position" };
  }

  function recordEval(ply, fen, score, bestUci, sans) {
    if (ply == null || ply < 0 || !fen || !score) return null;
    const turn = fen.split(" ")[1] || "w";
    const whiteCp = scoreToWhiteCp(score, turn);
    if (whiteCp == null) return null;

    // Detect new game reset
    if (ply <= 1 && evalByPly.size > 6) {
      resetGame();
    }

    const lastSan = sans && sans.length >= ply && ply > 0 ? sans[ply - 1] : "";
    const mover = ply > 0 ? (ply % 2 === 1 ? "w" : "b") : null;

    evalByPly.set(ply, {
      ply,
      fen,
      whiteCp,
      bestUci: bestUci || null,
      san: lastSan,
      mover
    });

    // Compare against ply - 1 to evaluate the move that reached `ply`
    let latestReview = null;
    if (ply > 0 && evalByPly.has(ply - 1)) {
      const prev = evalByPly.get(ply - 1);
      const rawLoss = mover === "w" ? prev.whiteCp - whiteCp : whiteCp - prev.whiteCp;
      const cpl = Math.max(0, Math.round(rawLoss));

      const prevWin = mover === "w" ? winPctFromCp(prev.whiteCp) : 100 - winPctFromCp(prev.whiteCp);
      const nowWin = mover === "w" ? winPctFromCp(whiteCp) : 100 - winPctFromCp(whiteCp);
      const winLoss = Math.max(0, prevWin - nowWin);
      const acc = Math.max(
        0,
        Math.min(100, Math.round((103.1668 * Math.exp(-0.04354 * winLoss) - 3.1669) * 10) / 10)
      );
      const grade = classifyMove(cpl, cpl <= 5);
      latestReview = {
        ply,
        san: lastSan,
        mover,
        cpl,
        accuracy: acc,
        grade
      };
      moveReviews.set(ply, latestReview);
    }

    return latestReview;
  }

  function getSummary(myColor) {
    const color = myColor === "b" ? "b" : "w";
    const counts = {
      Best: 0,
      Excellent: 0,
      Good: 0,
      Inaccuracy: 0,
      Mistake: 0,
      Blunder: 0
    };
    let accSum = 0;
    let cplSum = 0;
    let n = 0;
    let lastGrade = null;

    const sortedPlies = Array.from(moveReviews.keys()).sort((a, b) => a - b);
    for (const p of sortedPlies) {
      const r = moveReviews.get(p);
      if (!r) continue;
      lastGrade = r;
      if (r.mover === color) {
        counts[r.grade] = (counts[r.grade] || 0) + 1;
        accSum += r.accuracy;
        cplSum += r.cpl;
        n++;
      }
    }

    const points = Array.from(evalByPly.values())
      .sort((a, b) => a.ply - b.ply)
      .map((e) => ({ ply: e.ply, whiteCp: e.whiteCp, san: e.san }));

    return {
      movesEvaluated: n,
      accuracy: n ? Math.round((accSum / n) * 10) / 10 : null,
      avgCpl: n ? Math.round(cplSum / n) : null,
      counts,
      lastMoveReview: lastGrade,
      points
    };
  }

  function renderSparklineSvg(points) {
    const w = 276;
    const h = 64;
    const mid = h / 2;
    if (!points || points.length < 2) {
      return (
        '<svg viewBox="0 0 ' +
        w +
        " " +
        h +
        '" class="cm-spark-svg" aria-label="Evaluation Graph">' +
        '<rect x="0" y="0" width="' +
        w +
        '" height="' +
        h +
        '" rx="6" fill="#0F0F11" />' +
        '<line x1="0" y1="' +
        mid +
        '" x2="' +
        w +
        '" y2="' +
        mid +
        '" stroke="#27272A" stroke-dasharray="3 3" />' +
        '<text x="' +
        w / 2 +
        '" y="' +
        (mid + 4) +
        '" text-anchor="middle" fill="#8F8A83" font-size="10.5">Play moves to populate live eval curve</text>' +
        "</svg>"
      );
    }

    const coords = points.map((pt, idx) => {
      const x = Math.round((idx / Math.max(1, points.length - 1)) * (w - 12) + 6);
      const norm = Math.max(-700, Math.min(700, pt.whiteCp)) / 700; // -1..1
      const y = Math.round(mid - norm * (mid - 6));
      return { x, y, ply: pt.ply };
    });

    const linePts = coords.map((c) => c.x + "," + c.y).join(" ");
    const areaPts =
      coords[0].x +
      "," +
      mid +
      " " +
      linePts +
      " " +
      coords[coords.length - 1].x +
      "," +
      mid;

    return (
      '<svg viewBox="0 0 ' +
      w +
      " " +
      h +
      '" class="cm-spark-svg" aria-label="Evaluation Graph">' +
      '<rect x="0" y="0" width="' +
      w +
      '" height="' +
      h +
      '" rx="6" fill="#0F0F11" />' +
      '<line x1="0" y1="' +
      mid +
      '" x2="' +
      w +
      '" y2="' +
      mid +
      '" stroke="#2E2E32" stroke-width="1" stroke-dasharray="3 3" />' +
      '<polygon points="' +
      areaPts +
      '" fill="#F5C518" fill-opacity="0.16" />' +
      '<polyline points="' +
      linePts +
      '" fill="none" stroke="#F5C518" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />' +
      '<circle cx="' +
      coords[coords.length - 1].x +
      '" cy="' +
      coords[coords.length - 1].y +
      '" r="3" fill="#F5C518" />' +
      "</svg>"
    );
  }

  function buildPgn(sans, opening) {
    if (!sans || !sans.length) return "";
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, ".");
    const headers = [
      '[Event "Live Chess Analysis"]',
      '[Site "' + (location.hostname || "Online") + '"]',
      '[Date "' + date + '"]',
      '[ECO "' + ((opening && opening.eco) || currentOpening.eco || "A00") + '"]',
      '[Opening "' +
        String((opening && opening.name) || currentOpening.name || "Unknown").replace(/"/g, "'") +
        '"]'
    ];
    const body = [];
    for (let i = 0; i < sans.length; i += 2) {
      const num = Math.floor(i / 2) + 1;
      const wMove = sans[i];
      const bMove = sans[i + 1] ? " " + sans[i + 1] : "";
      body.push(num + ". " + wMove + bMove);
    }
    return headers.join("\n") + "\n\n" + body.join(" ");
  }

  function playTone(kind) {
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return;
      if (!audioCtx) audioCtx = new AudioCtor();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      const now = audioCtx.currentTime;
      if (kind === "blunder") {
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(760, now + 0.14);
      } else {
        osc.frequency.setValueAtTime(640, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.09);
      }
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    } catch (e) {}
  }

  // Offline local 3-to-5 piece basic endgame solver fallback (KQK, KRK, KPK, KBBK)
  // Used automatically when `tablebase.lichess.ovh` is offline or unreachable!
  function solveOfflineBasicEndgame(fen) {
    if (!fen || typeof Chess === "undefined") return null;
    const boardPart = String(fen).split(" ")[0] || "";
    const pieces = boardPart.replace(/[^pnbrqkPNBRQK]/g, "");
    if (pieces.length > 5 || pieces.length < 2) return null;

    let g;
    try {
      g = new Chess(fen);
    } catch (e) {
      return null;
    }
    const legals = g.moves({ verbose: true });
    if (!legals.length) return null;

    const side = g.turn(); // 'w' or 'b'
    const vals = { p: 100, n: 310, b: 330, r: 520, q: 980, k: 0 };

    function evalEndgameAfter(moveObj) {
      const sim = new Chess(fen);
      sim.move(moveObj);
      if (sim.in_checkmate()) return { score: 9999, cat: "win", dtz: 1 };
      if (sim.in_stalemate() || sim.in_threefold_repetition() || sim.insufficient_material()) {
        return { score: 0, cat: "draw", dtz: 0 };
      }

      const b = sim.board();
      let ourMat = 0;
      let oppMat = 0;
      let ourKing = { r: 0, f: 0 };
      let oppKing = { r: 0, f: 0 };
      let pawnAdvance = 0;

      for (let r = 0; r < 8; r++) {
        for (let f = 0; f < 8; f++) {
          const sq = b[r][f];
          if (!sq) continue;
          const rankFrom1 = 7 - r;
          if (sq.color === side) {
            ourMat += vals[sq.type] || 0;
            if (sq.type === "k") ourKing = { r: rankFrom1, f };
            if (sq.type === "p") {
              const adv = side === "w" ? rankFrom1 : 7 - rankFrom1;
              pawnAdvance += adv * 35;
            }
          } else {
            oppMat += vals[sq.type] || 0;
            if (sq.type === "k") oppKing = { r: rankFrom1, f };
          }
        }
      }

      const matDiff = ourMat - oppMat;
      const oppCenterDist = Math.abs(oppKing.f - 3.5) + Math.abs(oppKing.r - 3.5);
      const kingDist = Math.abs(ourKing.f - oppKing.f) + Math.abs(ourKing.r - oppKing.r);

      if (matDiff >= 100) {
        // Winning conversion: drive lone king to edge/corner, bring our king close, push passed pawns!
        const checkBonus = sim.in_check() ? 18 : 0;
        const score = matDiff + oppCenterDist * 28 + (14 - kingDist) * 14 + pawnAdvance + checkBonus;
        return { score, cat: "win", dtz: Math.max(2, Math.round(18 - oppCenterDist * 2)) };
      }
      if (matDiff <= -100) {
        // Stubborn defense: keep our king near center!
        const ourCenterDist = Math.abs(ourKing.f - 3.5) + Math.abs(ourKing.r - 3.5);
        const oppReplies = sim.moves().length;
        const score = matDiff - ourCenterDist * 30 - oppReplies * 0.5;
        return { score, cat: "loss", dtz: -Math.max(2, Math.round(20 - ourCenterDist * 2)) };
      }
      return { score: 0, cat: "draw", dtz: 0 };
    }

    const scored = legals.map((m) => {
      const uci = m.from + m.to + (m.promotion || "");
      const res = evalEndgameAfter(m);
      return { uci, san: m.san, category: res.cat, dtz: res.dtz, score: res.score };
    });

    scored.sort((a, b) => b.score - a.score);
    const best = scored[0];
    return {
      source: "offline-endgame",
      category: best.category,
      dtz: best.dtz,
      dtm: null,
      bestMove: best.uci,
      bestSan: best.san,
      topMoves: scored.slice(0, 5).map((x) => ({
        uci: x.uci,
        san: x.san,
        category: x.category,
        dtz: x.dtz
      }))
    };
  }

  return {
    detectLocalOpening,
    scoreToWhiteCp,
    recordEval,
    getSummary,
    renderSparklineSvg,
    buildPgn,
    resetGame,
    playTone,
    solveOfflineBasicEndgame
  };
})();
