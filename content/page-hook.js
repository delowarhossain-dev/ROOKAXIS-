// ROOKAXIS v4.1 — Featherweight Cached Board State Reader (Chess.com & Lichess)
// Uses cached board DOM reference (zero 400-node tree walks!), pauses when tab is hidden,
// and includes direct Chess.com `.piece.square-XY` DOM grid reconstruction fallback.

(() => {
  "use strict";
  const SOURCE = "rookaxis";
  let lastSig = "";
  let lastSentAt = 0;
  let cachedBoard = null;
  if (window.__CM_PAGE_HOOK_TIMER__) {
    try {
      clearInterval(window.__CM_PAGE_HOOK_TIMER__);
    } catch (e) {}
  }

  function inferLegalCastlingFromGrid(grid) {
    let c = "";
    if (grid[7][4] === "K") {
      if (grid[7][7] === "R") c += "K";
      if (grid[7][0] === "R") c += "Q";
    }
    if (grid[0][4] === "k") {
      if (grid[0][7] === "r") c += "k";
      if (grid[0][0] === "r") c += "q";
    }
    return c || "-";
  }
  const isLichess = /(^|\.)lichess\.org$/i.test(location.hostname);
  const site = isLichess ? "lichess" : "chesscom";

  function findBoard() {
    if (cachedBoard && cachedBoard.isConnected) {
      const r = cachedBoard.getBoundingClientRect();
      // Only fast-return cachedBoard if it is a full-size playable board (>=240px);
      // otherwise re-scan so SPA navigation from a small widget upgrades immediately to the main board!
      if (r.width >= 240 && r.height >= 240) return cachedBoard;
    }
    const sel = "wc-chess-board, chess-board, cg-board";
    let els = [];
    try {
      els = Array.prototype.slice.call(document.querySelectorAll(sel));
    } catch (e) {}
    if (!els.length) {
      let examined = 0;
      const roots = [document];
      while (roots.length && examined < 250) {
        const root = roots.pop();
        let found;
        try {
          found = root.querySelectorAll(sel);
        } catch (e) {
          continue;
        }
        for (let i = 0; i < found.length; i++) els.push(found[i]);
        if (els.length) break;
        let all;
        try {
          all = root.getElementsByTagName("*");
        } catch (e) {
          continue;
        }
        for (let i = 0; i < all.length && examined < 250; i++) {
          examined++;
          const n = all[i];
          if (n.shadowRoot && n.tagName && n.tagName.indexOf("-") !== -1) roots.push(n.shadowRoot);
        }
      }
    }
    let best = null;
    let bestArea = 0;
    for (let i = 0; i < els.length; i++) {
      const r = els[i].getBoundingClientRect();
      if (r.width < 140 || r.height < 140) continue;
      const a = r.width * r.height;
      if (a > bestArea) {
        bestArea = a;
        best = els[i];
      }
    }
    cachedBoard = best;
    return best;
  }

  const ROLE_MAP = {
    king: "k",
    queen: "q",
    rook: "r",
    bishop: "b",
    knight: "n",
    pawn: "p"
  };

  function gridToPlacement(grid) {
    const rows = [];
    for (let r = 0; r < 8; r++) {
      let rowStr = "";
      let empty = 0;
      for (let c = 0; c < 8; c++) {
        const ch = grid[r][c];
        if (!ch) {
          empty++;
        } else {
          if (empty > 0) {
            rowStr += empty;
            empty = 0;
          }
          rowStr += ch;
        }
      }
      if (empty > 0) rowStr += empty;
      rows.push(rowStr);
    }
    return rows.join("/");
  }

  function detectPuzzleContext(lichessMode) {
    const path = location.pathname || "";
    if (lichessMode) {
      const isPuzzle =
        /\/(training|streak|storm|racer)/i.test(path) ||
        !!document.querySelector(".puzzle__board, .puzzle__tools, .puz-board, .storm--board");
      const puzzleSolved =
        isPuzzle &&
        !!document.querySelector(
          ".puzzle__feedback.after, .puzzle__feedback .complete, .puz-side .complete, .view_solution.show"
        );
      const puzzleFailed =
        isPuzzle && !!document.querySelector(".puzzle__feedback.fail, .puz-side .fail");
      return { isPuzzle, puzzleSolved, puzzleFailed };
    }
    const isPuzzle =
      /\/(puzzles|daily|practice|drills)/i.test(path) ||
      !!document.querySelector(
        ".puzzle-layout, [data-cy*='puzzle'], .daily-puzzle-component, .tactics-board"
      );
    const puzzleSolved =
      isPuzzle &&
      !!document.querySelector(
        "[data-cy='puzzle-next-button'], [data-cy='next-puzzle-button'], .puzzle-correct, .message-row-component.correct, .streak-indicator-correct"
      );
    const puzzleFailed =
      isPuzzle &&
      !!document.querySelector(
        "[data-cy='puzzle-retry-button'], .puzzle-incorrect, .message-row-component.incorrect"
      );
    return { isPuzzle, puzzleSolved, puzzleFailed };
  }

  function readLichessDomData(board, flipped) {
    const rect = board.getBoundingClientRect();
    if (rect.width < 80) return null;
    const grid = Array.from({ length: 8 }, () => Array(8).fill(null));
    const pieces = board.querySelectorAll("piece");
    let count = 0;

    for (let i = 0; i < pieces.length; i++) {
      const p = pieces[i];
      if (p.classList.contains("ghost") || p.classList.contains("dragging")) continue;
      const cls = p.className || "";
      const isWhite = /\bwhite\b/.test(cls);
      const isBlack = /\bblack\b/.test(cls);
      if (!isWhite && !isBlack) continue;
      let letter = null;
      for (const role of Object.keys(ROLE_MAP)) {
        if (cls.indexOf(role) !== -1) {
          letter = isWhite ? ROLE_MAP[role].toUpperCase() : ROLE_MAP[role];
          break;
        }
      }
      if (!letter) continue;

      let file = -1;
      let rank = -1;
      if (typeof p.cgKey === "string" && p.cgKey.length === 2) {
        file = p.cgKey.charCodeAt(0) - 97;
        rank = parseInt(p.cgKey.charAt(1), 10) - 1;
      } else {
        const pr = p.getBoundingClientRect();
        const cx = pr.left + pr.width / 2 - rect.left;
        const cy = pr.top + pr.height / 2 - rect.top;
        const cell = rect.width / 8;
        const col = Math.floor(cx / cell);
        const row = Math.floor(cy / cell);
        file = flipped ? 7 - col : col;
        rank = flipped ? row : 7 - row;
      }

      if (file >= 0 && file <= 7 && rank >= 0 && rank <= 7) {
        grid[7 - rank][file] = letter;
        count++;
      }
    }

    if (count < 2) return null;

    // Infer side-to-move from `square.last-move` highlight on cg-board (crucial for Lichess Puzzles!)
    let lastMovedColor = null;
    const lastSquares = board.querySelectorAll("square.last-move");
    for (let i = 0; i < lastSquares.length; i++) {
      const sqEl = lastSquares[i];
      let file = -1;
      let rank = -1;
      if (typeof sqEl.cgKey === "string" && sqEl.cgKey.length === 2) {
        file = sqEl.cgKey.charCodeAt(0) - 97;
        rank = parseInt(sqEl.cgKey.charAt(1), 10) - 1;
      } else {
        const sr = sqEl.getBoundingClientRect();
        const cx = sr.left + sr.width / 2 - rect.left;
        const cy = sr.top + sr.height / 2 - rect.top;
        const cell = rect.width / 8;
        const col = Math.floor(cx / cell);
        const row = Math.floor(cy / cell);
        file = flipped ? 7 - col : col;
        rank = flipped ? row : 7 - row;
      }
      if (file >= 0 && file <= 7 && rank >= 0 && rank <= 7) {
        const pieceOnSq = grid[7 - rank][file];
        if (pieceOnSq) {
          lastMovedColor = pieceOnSq === pieceOnSq.toUpperCase() ? "w" : "b";
          break;
        }
      }
    }

    return {
      grid,
      placement: gridToPlacement(grid),
      castling: inferLegalCastlingFromGrid(grid),
      lastMovedColor
    };
  }

  function getClassString(el) {
    if (!el) return "";
    if (typeof el.className === "string") return el.className;
    return (el.getAttribute && el.getAttribute("class")) || "";
  }

  // Direct Chess.com `.piece.wp.square-52` DOM fallback if `board.game.getFEN()` is ever unavailable!
  function readChessComDomFen(board, flipped) {
    const scope = board.shadowRoot || board;
    const pieces = scope.querySelectorAll(".piece");
    if (!pieces || pieces.length < 2) return null;
    const grid = Array.from({ length: 8 }, () => Array(8).fill(null));
    let count = 0;

    for (let i = 0; i < pieces.length; i++) {
      const cls = getClassString(pieces[i]);
      const pm = cls.match(/\b([wb])([pnbrqk])\b/i);
      const sm = cls.match(/\bsquare-0?([1-8])0?([1-8])\b/);
      if (!pm || !sm) continue;
      const color = pm[1].toLowerCase();
      const role = pm[2].toLowerCase();
      const file = parseInt(sm[1], 10) - 1;
      const rank = parseInt(sm[2], 10) - 1;
      grid[7 - rank][file] = color === "w" ? role.toUpperCase() : role;
      count++;
    }
    if (count < 2) return null;

    // Infer whose turn it is by checking which color piece currently sits on a `.highlight` square!
    let lastMovedColor = null;
    const highlights = scope.querySelectorAll(".highlight");
    for (let i = 0; i < highlights.length; i++) {
      const hm = getClassString(highlights[i]).match(/\bsquare-0?([1-8])0?([1-8])\b/);
      if (!hm) continue;
      const f = parseInt(hm[1], 10) - 1;
      const r = parseInt(hm[2], 10) - 1;
      const pieceOnHl = grid[7 - r][f];
      if (pieceOnHl) {
        lastMovedColor = pieceOnHl === pieceOnHl.toUpperCase() ? "w" : "b";
        break;
      }
    }
    const turn = lastMovedColor === "w" ? "b" : lastMovedColor === "b" ? "w" : flipped ? "b" : "w";
    const castling = inferLegalCastlingFromGrid(grid);
    return gridToPlacement(grid) + " " + turn + " " + castling + " - 0 1";
  }

  function readLichessState(board) {
    const wrap = board.closest(".cg-wrap");
    const flipped = !!(wrap && wrap.classList.contains("orientation-black"));
    const puz = detectPuzzleContext(true);
    const gameOver = puz.isPuzzle
      ? puz.puzzleSolved
      : !!document.querySelector(".rcontrols .result, .result-wrap .result, .game__meta .status");
    const domData = readLichessDomData(board, flipped);
    const plies = document.querySelectorAll("kwdb, l4x kwdb, .tview2 move:not(.empty)").length;
    let turn = null;
    if (domData && domData.lastMovedColor) {
      turn = domData.lastMovedColor === "w" ? "b" : "w";
    } else if (!puz.isPuzzle && plies > 0) {
      turn = plies % 2 === 0 ? "w" : "b";
    } else {
      turn = flipped ? "b" : "w";
    }
    const domFen = domData
      ? domData.placement + " " + turn + " " + domData.castling + " - 0 1"
      : null;
    return {
      site,
      fen: null,
      domFen,
      fenLive: true,
      flipped,
      gameOver,
      isPuzzle: puz.isPuzzle,
      puzzleSolved: puz.puzzleSolved,
      puzzleFailed: puz.puzzleFailed,
      myColor: flipped ? "b" : "w",
      plies: plies || null
    };
  }

  function read() {
    const board = findBoard();
    if (!board) return null;
    if (isLichess || board.tagName.toLowerCase() === "cg-board") {
      return readLichessState(board);
    }
    const puz = detectPuzzleContext(false);
    let fen = null;
    let myColor = null;
    let plies = null;
    try {
      const g = board.game;
      if (g) {
        if (typeof g.getFEN === "function") fen = String(g.getFEN());
        else if (typeof g.getPosition === "function") {
          const pos = g.getPosition();
          if (pos && pos.fen) fen = String(pos.fen);
        }
        if (typeof g.getPlayingAs === "function") {
          const pa = g.getPlayingAs();
          if (pa === 1 || pa === "w" || pa === "white") myColor = "w";
          else if (pa === 2 || pa === "b" || pa === "black") myColor = "b";
        }
      }
    } catch (e) {}
    const flipped = board.classList.contains("flipped");
    if (puz.isPuzzle && !myColor) {
      myColor = flipped ? "b" : "w";
    }
    const domFen = fen || readChessComDomFen(board, flipped);
    const gameOver = puz.isPuzzle
      ? puz.puzzleSolved
      : !!document.querySelector(".game-over-message-component, .modal-game-over-component");
    return {
      site,
      fen,
      domFen,
      fenLive: true,
      flipped,
      gameOver,
      isPuzzle: puz.isPuzzle,
      puzzleSolved: puz.puzzleSolved,
      puzzleFailed: puz.puzzleFailed,
      myColor,
      plies
    };
  }

  function broadcastBoardState(force) {
    if (!force && document.hidden) return;
    try {
      const s = read();
      const sig = s
        ? [
            s.fen,
            s.domFen,
            s.flipped,
            s.gameOver,
            s.isPuzzle,
            s.puzzleSolved,
            s.puzzleFailed,
            s.myColor,
            s.plies
          ].join("|")
        : "none";
      const now = Date.now();
      if (!force && sig === lastSig && now - lastSentAt < 2000) return;
      lastSig = sig;
      lastSentAt = now;
      window.postMessage({ source: SOURCE, type: "state", state: s }, "*");
    } catch (e) {
      lastSig = "";
    }
  }

  if (window.__CM_PAGE_HOOK_SYNC_LISTENER__) {
    try {
      window.removeEventListener("message", window.__CM_PAGE_HOOK_SYNC_LISTENER__);
    } catch (e) {}
  }
  window.__CM_PAGE_HOOK_SYNC_LISTENER__ = (ev) => {
    if (ev && ev.source === window && ev.data && ev.data.source === "rookaxis-req") {
      broadcastBoardState(true);
    }
  };
  window.addEventListener("message", window.__CM_PAGE_HOOK_SYNC_LISTENER__);

  setTimeout(() => broadcastBoardState(true), 20);
  window.__CM_PAGE_HOOK_TIMER__ = setInterval(() => broadcastBoardState(false), 240);
})();
