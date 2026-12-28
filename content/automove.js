// ROOKAXIS v4.0 — Self-Healing 3-Stage Motor Kinematics & Direct Piece-Element Board Dispatcher
// Upgrades:
//   1. Direct Piece DOM Resolution: targets Chess.com `.piece.square-XY` & Lichess `cg-board piece` directly
//      so board overlays, highlights, or animations never swallow pointerdown events.
//   2. 3-Stage Self-Healing Execution inside `play()` (Primary Kinematics -> Alternate Mode -> Center Recovery)
//   3. Sub-10ms `reflexFast` Direct Dispatch + 2D Gaussian Fitts's-Law Bezier Micro-Tremor Trajectories.

globalThis.CM = globalThis.CM || {};

CM.automove = (function () {
  function randNormal() {
    let u = 0;
    let v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  }

  function clamp(val, lo, hi) {
    return Math.max(lo, Math.min(hi, val));
  }

  function findBoard() {
    if (CM.arrows && typeof CM.arrows.boardEl === "function") {
      const shared = CM.arrows.boardEl();
      if (shared) return shared;
    }
    const els = document.querySelectorAll("wc-chess-board, chess-board, cg-board");
    let best = null;
    let bestArea = 0;
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (r.width < 80 || r.height < 80) continue;
      const a = r.width * r.height;
      if (a > bestArea) {
        bestArea = a;
        best = el;
      }
    }
    return best;
  }

  function isFlipped(board) {
    if (CM.arrows && typeof CM.arrows.detectFlipped === "function") {
      return CM.arrows.detectFlipped(board);
    }
    return !!(board && board.classList && board.classList.contains("flipped"));
  }

  function squareCoords(sq, flipped, rect) {
    if (!sq || sq.length < 2) return null;
    const file = sq.charCodeAt(0) - 97;
    const rank = parseInt(sq.charAt(1), 10) - 1;
    if (file < 0 || file > 7 || !(rank >= 0 && rank <= 7)) return null;
    const col = flipped ? 7 - file : file;
    const row = flipped ? rank : 7 - rank;
    const cell = rect.width / 8;
    return {
      left: rect.left + col * cell,
      top: rect.top + row * cell,
      cx: rect.left + (col + 0.5) * cell,
      cy: rect.top + (row + 0.5) * cell,
      cell,
      col,
      row,
      file,
      rank
    };
  }

  function gaussianTarget(sqBox, fromBox) {
    const cell = sqBox.cell;
    let biasX = 0;
    let biasY = 0;
    if (fromBox) {
      const dx = fromBox.cx - sqBox.cx;
      const dy = fromBox.cy - sqBox.cy;
      const dist = Math.hypot(dx, dy) || 1;
      biasX = (dx / dist) * (cell * 0.055);
      biasY = (dy / dist) * (cell * 0.055);
    }
    const gx = randNormal() * (cell * 0.105) + biasX;
    const gy = randNormal() * (cell * 0.105) + biasY;
    const maxOff = cell * 0.26;
    return {
      x: sqBox.cx + clamp(gx, -maxOff, maxOff),
      y: sqBox.cy + clamp(gy, -maxOff, maxOff)
    };
  }

  function centerOf(sq, flipped, rect) {
    const box = squareCoords(sq, flipped, rect);
    return box ? { x: box.cx, y: box.cy } : null;
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function visible(el) {
    if (!el || !el.isConnected) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function mk(type, x, y, dragging) {
    const base = {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: typeof window !== "undefined" ? window : null,
      clientX: x,
      clientY: y,
      screenX: x,
      screenY: y,
      button: 0,
      buttons: dragging ? 1 : 0
    };
    if (type.indexOf("pointer") === 0 && typeof PointerEvent !== "undefined") {
      try {
        return new PointerEvent(
          type,
          Object.assign(base, {
            pointerId: 1,
            pointerType: "mouse",
            isPrimary: true,
            pressure: dragging ? 0.5 : 0,
            width: 1,
            height: 1
          })
        );
      } catch (e) {}
    }
    if (typeof MouseEvent !== "undefined") {
      return new MouseEvent(type, base);
    }
    return Object.assign({ type }, base);
  }

  function isOverlay(el) {
    return !!(
      el &&
      el.closest &&
      (el.closest("#cm-panel") || el.closest("#cm-evalbar") || el.closest("svg.cm-arrows"))
    );
  }

  function hitAt(x, y, board) {
    let el = null;
    try {
      if (typeof document !== "undefined" && typeof document.elementFromPoint === "function") {
        el = document.elementFromPoint(x, y);
      }
    } catch (e) {}
    if (el && el !== document.documentElement && el !== document.body && !isOverlay(el)) return el;
    return board;
  }

  // Direct Piece DOM Resolution for Chess.com (`.piece.square-XY`) and Lichess (`cg-board piece`)
  function findPieceElementOnSquare(sq, box, board) {
    if (!sq || sq.length < 2 || !board) return null;
    const fileNum = sq.charCodeAt(0) - 96; // a=1 .. h=8
    const rankNum = parseInt(sq.charAt(1), 10); // 1 .. 8
    const ccCode = String(fileNum) + String(rankNum); // e.g. e2 -> "52"
    const ccPadded = "0" + fileNum + "0" + rankNum; // legacy 4-digit fallback "0502"

    const scopes = [board];
    if (board.shadowRoot) scopes.push(board.shadowRoot);

    for (const scope of scopes) {
      if (!scope.querySelectorAll) continue;
      // 1. Chess.com `.piece.square-52` or `[data-square="e2"]`
      try {
        const direct =
          scope.querySelector(".piece.square-" + ccCode) ||
          scope.querySelector("div.piece.square-" + ccCode) ||
          scope.querySelector(".piece.square-" + ccPadded) ||
          scope.querySelector('[data-square="' + sq + '"]');
        if (direct && visible(direct)) return direct;
      } catch (e) {}

      // 2. Lichess `cg-board > piece` matching `cgKey` or bounding box center
      try {
        const pieces = scope.querySelectorAll("piece");
        for (let i = 0; i < pieces.length; i++) {
          const p = pieces[i];
          if (p.classList && (p.classList.contains("ghost") || p.classList.contains("dragging"))) continue;
          if (p.cgKey === sq && visible(p)) return p;
          if (box && visible(p)) {
            const pr = p.getBoundingClientRect();
            const px = pr.left + pr.width * 0.5;
            const py = pr.top + pr.height * 0.5;
            if (Math.abs(px - box.cx) <= box.cell * 0.45 && Math.abs(py - box.cy) <= box.cell * 0.45) {
              return p;
            }
          }
        }
      } catch (e) {}
    }

    return null;
  }

  function resolveOriginTarget(sq, box, pt, board) {
    const pieceEl = findPieceElementOnSquare(sq, box, board);
    if (pieceEl) return pieceEl;
    return hitAt(pt.x, pt.y, board);
  }

  function fire(el, types, x, y, dragging) {
    if (!el || typeof el.dispatchEvent !== "function") return;
    for (const t of types) el.dispatchEvent(mk(t, x, y, dragging));
  }

  // Ultra-fast <5ms synchronous pointer sequence for Millisecond Reflex Mode & Stage-3 Recovery
  function instantReflexDrag(a, b, board, fromSq, boxA) {
    const elA = resolveOriginTarget(fromSq, boxA, a, board);
    const mx = (a.x + b.x) * 0.5;
    const my = (a.y + b.y) * 0.5;
    fire(elA, ["pointerdown", "mousedown"], a.x, a.y, true);
    if (elA !== board) fire(board, ["pointermove", "mousemove"], mx, my, true);
    fire(elA, ["pointermove", "mousemove"], mx, my, true);
    fire(elA, ["pointermove", "mousemove"], b.x, b.y, true);
    const elB = hitAt(b.x, b.y, board);
    if (elB !== elA) fire(elB, ["pointermove", "mousemove"], b.x, b.y, true);
    fire(elB, ["pointerup", "mouseup"], b.x, b.y, false);
    if (elB !== board) fire(board, ["pointerup", "mouseup"], b.x, b.y, false);
  }

  function buildBezierControl(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 1;
    const px = -dy / dist;
    const py = dx / dist;
    const sign = Math.random() < 0.5 ? -1 : 1;
    const arcMag = dist * (0.06 + Math.random() * 0.085) * sign;
    const midT = 0.44 + Math.random() * 0.14;
    return {
      x: a.x + dx * midT + px * arcMag,
      y: a.y + dy * midT + py * arcMag,
      dist
    };
  }

  function evalQuadBezier(a, ctrl, b, t) {
    const inv = 1 - t;
    return {
      x: inv * inv * a.x + 2 * inv * t * ctrl.x + t * t * b.x,
      y: inv * inv * a.y + 2 * inv * t * ctrl.y + t * t * b.y
    };
  }

  function easeHuman(t) {
    return t * t * (3 - 2 * t);
  }

  function fittsDurationMs(distPx, snapFast) {
    if (snapFast) {
      return Math.round(clamp(32 + 11 * Math.log2(1 + distPx / 32), 34, 82));
    }
    const base = 54 + 23 * Math.log2(1 + distPx / 28);
    const jitter = base * (0.88 + Math.random() * 0.24);
    return Math.round(clamp(jitter, 62, 210));
  }

  async function glidePointer(a, b, board, originEl, dragging, snapFast) {
    const ctrl = buildBezierControl(a, b);
    const totalMs = fittsDurationMs(ctrl.dist, snapFast);
    const steps = snapFast ? 5 : Math.round(clamp(ctrl.dist / 26, 6, 14));
    const stepDelay = Math.max(5, Math.round(totalMs / steps));

    for (let i = 1; i <= steps; i++) {
      const frac = i / steps;
      const eased = easeHuman(frac);
      const pt = evalQuadBezier(a, ctrl, b, eased);
      const tremorScale = snapFast ? 0 : (1 - frac) * 1.1;
      const tx = i === steps ? b.x : pt.x + (tremorScale ? randNormal() * tremorScale : 0);
      const ty = i === steps ? b.y : pt.y + (tremorScale ? randNormal() * tremorScale : 0);
      const targetEl = i === steps ? hitAt(b.x, b.y, board) : originEl;
      fire(targetEl, ["pointermove", "mousemove"], tx, ty, dragging);
      if (dragging && targetEl !== board) {
        fire(board, ["pointermove", "mousemove"], tx, ty, true);
      }
      if (i < steps) await sleep(stepDelay);
    }
  }

  async function preHoverOrigin(a, originEl) {
    const approachX = a.x + randNormal() * 16;
    const approachY = a.y + 12 + Math.abs(randNormal() * 12);
    fire(originEl, ["pointermove", "mousemove"], approachX, approachY, false);
    await sleep(18 + Math.floor(Math.random() * 20));
    fire(originEl, ["pointermove", "mousemove"], a.x, a.y, false);
    await sleep(12 + Math.floor(Math.random() * 18));
  }

  async function humanBezierDrag(a, b, board, opts) {
    const snapFast = !!(opts && opts.snapFast);
    const originEl = resolveOriginTarget(opts && opts.fromSq, opts && opts.boxA, a, board);
    if (opts && opts.preHover && !snapFast) {
      await preHoverOrigin(a, originEl);
    }
    fire(originEl, ["pointerdown", "mousedown"], a.x, a.y, true);
    await sleep(snapFast ? 8 : 15 + Math.floor(Math.random() * 16));
    await glidePointer(a, b, board, originEl, true, snapFast);
    await sleep(snapFast ? 6 : 11 + Math.floor(Math.random() * 15));
    const elB = hitAt(b.x, b.y, board);
    fire(elB, ["pointerup", "mouseup"], b.x, b.y, false);
    if (elB !== originEl) fire(originEl, ["pointerup", "mouseup"], b.x, b.y, false);
  }

  async function humanTwoClickMove(a, b, board, opts) {
    const snapFast = !!(opts && opts.snapFast);
    const originEl = resolveOriginTarget(opts && opts.fromSq, opts && opts.boxA, a, board);
    if (opts && opts.preHover && !snapFast) {
      await preHoverOrigin(a, originEl);
    }
    fire(originEl, ["pointerdown", "mousedown"], a.x, a.y, true);
    await sleep(snapFast ? 14 : 26 + Math.floor(Math.random() * 24));
    fire(originEl, ["pointerup", "mouseup", "click"], a.x, a.y, false);

    await sleep(snapFast ? 10 : 20 + Math.floor(Math.random() * 24));
    await glidePointer(a, b, board, originEl, false, snapFast);
    await sleep(snapFast ? 8 : 14 + Math.floor(Math.random() * 18));

    const elB = hitAt(b.x, b.y, board);
    fire(elB, ["pointerdown", "mousedown"], b.x, b.y, true);
    await sleep(snapFast ? 12 : 22 + Math.floor(Math.random() * 20));
    fire(elB, ["pointerup", "mouseup", "click"], b.x, b.y, false);
    if (elB !== board) {
      fire(board, ["pointerdown", "mousedown"], b.x, b.y, true);
      fire(board, ["pointerup", "mouseup", "click"], b.x, b.y, false);
    }
  }

  function clickEl(el) {
    if (!visible(el)) return false;
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    fire(el, ["pointerdown", "mousedown"], x, y, true);
    fire(el, ["pointerup", "mouseup"], x, y, false);
    fire(el, ["click"], x, y, false);
    return true;
  }

  function pieceName(p) {
    if (p === "r") return "rook";
    if (p === "b") return "bishop";
    if (p === "n") return "knight";
    return "queen";
  }

  function pieceLetter(p) {
    const s = String(p || "q").toLowerCase();
    return "qrnb".indexOf(s) !== -1 ? s : "q";
  }

  function collectPromotionRoots() {
    const sel =
      '#promotion-choice, [class*="promotion" i], [class*="promote" i], [data-test-element*="promotion" i], ' +
      '[data-testid*="promotion" i], wc-promotion-dialog, .promotion-dialog, ' +
      '[class*="promotion-dialog" i], [class*="promotion-choice" i], [class*="promote-dialog" i]';
    const roots = [];
    try {
      const found = document.querySelectorAll(sel);
      for (let i = 0; i < found.length; i++) {
        if (visible(found[i])) roots.push(found[i]);
      }
    } catch (e) {}
    if (roots.length) return roots;
    let examined = 0;
    const queue = [document];
    while (queue.length && examined < 400 && roots.length < 8) {
      const root = queue.pop();
      let hits;
      try {
        hits = root.querySelectorAll(sel);
      } catch (e) {
        continue;
      }
      for (let i = 0; i < hits.length && roots.length < 8; i++) {
        if (visible(hits[i])) roots.push(hits[i]);
      }
      let all;
      try {
        all = root.getElementsByTagName("*");
      } catch (e) {
        continue;
      }
      for (let i = 0; i < all.length && examined < 400; i++) {
        examined++;
        const n = all[i];
        if (n.shadowRoot && n.tagName && n.tagName.indexOf("-") !== -1) queue.push(n.shadowRoot);
      }
    }
    return roots;
  }

  function findPieceIn(root, letter) {
    const name = pieceName(letter);
    const chessComPromoCls = ".promotion-piece.w" + letter + ", .promotion-piece.b" + letter;
    try {
      const sels = [
        chessComPromoCls,
        "piece." + name,
        "square piece." + name,
        '[data-piece="' + letter + '" i]',
        '[data-promotion="' + letter + '" i]',
        '[data-promote="' + letter + '" i]',
        '[class~="' + letter + '"]',
        '[class*="' + name + '" i]',
        'img[alt*="' + name + '" i]',
        'img[aria-label*="' + name + '" i]',
        '[aria-label*="' + name + '" i]',
        '[title*="' + name + '" i]'
      ];
      for (let i = 0; i < sels.length; i++) {
        let el;
        try {
          el = root.querySelector(sels[i]);
        } catch (e) {
          continue;
        }
        if (el && visible(el)) return el;
      }
    } catch (e) {}
    return null;
  }

  function clickPromotionPiece(promo) {
    const want = pieceLetter(promo);
    const roots = collectPromotionRoots();
    for (let i = 0; i < roots.length; i++) {
      const root = roots[i];
      const exact = findPieceIn(root, want);
      if (exact && clickEl(exact)) return true;
    }
    if (want !== "q") {
      for (let i = 0; i < roots.length; i++) {
        const q = findPieceIn(roots[i], "q");
        if (q && clickEl(q)) return true;
      }
    }
    for (let i = 0; i < roots.length; i++) {
      const root = roots[i];
      let el = null;
      try {
        el =
          root.querySelector("piece") ||
          root.querySelector('[class*="piece" i]') ||
          root.querySelector("button") ||
          root.querySelector('[role="button"]');
      } catch (e) {}
      if (el && visible(el) && clickEl(el)) return true;
    }
    return false;
  }

  async function waitChange(changed, timeout, stepMs, abortIf) {
    try {
      if (changed && changed()) return true;
      if (abortIf && abortIf()) return false;
    } catch (e) {}
    const step = stepMs || 35;
    let waited = 0;
    while (waited < timeout) {
      await sleep(step);
      waited += step;
      try {
        if (changed && changed()) return true;
        if (abortIf && abortIf()) return false;
      } catch (e) {}
    }
    try {
      return !!(changed && changed());
    } catch (e) {
      return false;
    }
  }

  async function play(from, to, opts) {
    opts = opts || {};
    const board = findBoard();
    if (!board) return false;
    const rect = board.getBoundingClientRect();
    const flipped = opts.flipped != null ? !!opts.flipped : isFlipped(board);
    const boxA = squareCoords(from, flipped, rect);
    const boxB = squareCoords(to, flipped, rect);
    if (!boxA || !boxB) return false;

    const a = gaussianTarget(boxA, null);
    const b = gaussianTarget(boxB, boxA);
    const exactA = { x: boxA.cx, y: boxA.cy };
    const exactB = { x: boxB.cx, y: boxB.cy };
    const changed = opts.changed || null;
    if (!changed) return false;

    const abortIf = opts.abortIf || null;

    // 0. Sub-10ms Millisecond Reflex Fast-Path (`Alt+R` or HyperBullet Panic)
    if (opts.reflexFast) {
      instantReflexDrag(a, b, board, from, boxA);
      if (changed()) return true;
      if (await waitChange(changed, 160, 14, abortIf)) return true;
      if (abortIf && abortIf()) return false;
      if (clickPromotionPiece(opts.promotion) && (await waitChange(changed, 200, 16, abortIf))) return true;
    }

    const sqDist = Math.hypot(boxB.col - boxA.col, boxB.row - boxA.row);
    const mode = opts.interactionMode || "naturalMix";
    let preferTwoClick = false;
    if (mode === "humanTwoClick") {
      preferTwoClick = true;
    } else if (mode === "naturalMix" && !opts.snapFast) {
      const prob = sqDist >= 4 ? 0.34 : 0.16;
      preferTwoClick = Math.random() < prob;
    }

    const kOpts = {
      fromSq: from,
      boxA,
      snapFast: !!(opts.snapFast || opts.reflexFast),
      preHover: opts.preHover !== false && !opts.reflexFast
    };

    // Stage 1: Primary Human Kinematic Dispatch
    if (preferTwoClick) {
      await humanTwoClickMove(a, b, board, kOpts);
    } else {
      await humanBezierDrag(a, b, board, kOpts);
    }
    if (await waitChange(changed, 340, 35, abortIf)) return true;
    if (abortIf && abortIf()) return false;
    if (clickPromotionPiece(opts.promotion) && (await waitChange(changed, 340, 35, abortIf))) return true;

    // Stage 2: Alternate Kinematic Mode on Exact Square Centers
    if (abortIf && abortIf()) return false;
    const stage2Opts = { fromSq: from, boxA, snapFast: true, preHover: false };
    if (preferTwoClick) {
      await humanBezierDrag(exactA, exactB, board, stage2Opts);
    } else {
      await humanTwoClickMove(exactA, exactB, board, stage2Opts);
    }
    if (await waitChange(changed, 340, 35, abortIf)) return true;
    if (abortIf && abortIf()) return false;
    if (clickPromotionPiece(opts.promotion) && (await waitChange(changed, 340, 35, abortIf))) return true;

    // Stage 3: Direct Center Click + Instant Drag Recovery
    if (abortIf && abortIf()) return false;
    instantReflexDrag(exactA, exactB, board, from, boxA);
    if (await waitChange(changed, 360, 35, abortIf)) return true;
    if (clickPromotionPiece(opts.promotion) && (await waitChange(changed, 340, 35, abortIf))) return true;

    return false;
  }

  return {
    play,
    centerOf,
    findBoard,
    findPieceElementOnSquare,
    pieceName,
    pieceLetter,
    gaussianTarget
  };
})();
