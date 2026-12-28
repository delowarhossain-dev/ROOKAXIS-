globalThis.CM = globalThis.CM || {};

CM.moves = (function () {
  const HOST_SELECTORS = [
    "wc-simple-move-list",
    "vertical-move-list",
    "wc-chess-board",
    "chess-board",
    "cg-board",
    ".moves",
    "rm6",
    "l4x"
  ];
  const SAN_RE =
    /^(?:[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]?[1-8]?x?[a-h][1-8]|O-O(?:-O)?)(?:=[QRBN])?[+#]?$/;
  const FIGURINES = {
    "\u2654": "K",
    "\u2655": "Q",
    "\u2656": "R",
    "\u2657": "B",
    "\u2658": "N",
    "\u2659": "P",
    "\u265A": "K",
    "\u265B": "Q",
    "\u265C": "R",
    "\u265D": "B",
    "\u265E": "N",
    "\u265F": "P"
  };
  const PIECE_ROLES = { king: "K", queen: "Q", rook: "R", bishop: "B", knight: "N", pawn: "P" };

  function roots() {
    const list = [document];
    for (const sel of HOST_SELECTORS) {
      let els;
      try {
        els = document.querySelectorAll(sel);
      } catch (e) {
        continue;
      }
      for (const el of els) {
        if (el.shadowRoot) list.push(el.shadowRoot);
      }
    }
    return list;
  }

  function qsa(selector) {
    const out = [];
    for (const r of roots()) {
      try {
        const found = r.querySelectorAll(selector);
        for (const el of found) out.push(el);
      } catch (e) {}
    }
    return out;
  }

  function extractText(el) {
    function walk(n) {
      if (n.nodeType === 3) return n.nodeValue || "";
      if (n.nodeType !== 1) return "";
      const cls = typeof n.className === "string" ? n.className : "";
      if (
        n.tagName === "TIME" ||
        n.tagName === "GLYPH" ||
        /(?:time|clock|eval|classification|timestamp|move-number)/i.test(cls)
      ) {
        return "";
      }
      let inner = "";
      for (const c of n.childNodes) inner += walk(c);
      const fig = n.getAttribute ? n.getAttribute("data-figurine") : null;
      if (fig && inner.indexOf(fig) === -1) inner = fig + inner;
      if (!inner.trim() && cls.indexOf("icon-font-chess") !== -1) {
        for (const role of Object.keys(PIECE_ROLES)) {
          if (cls.indexOf(role) !== -1) return PIECE_ROLES[role];
        }
      }
      return inner;
    }
    return walk(el);
  }

  function normalizeSan(raw) {
    if (!raw) return null;
    let s = String(raw).replace(/\u00a0/g, " ").trim();
    if (!s) return null;
    if (/^(1-0|0-1|1\/2-1\/2|½-½|\u00bd-\u00bd)$/.test(s)) return null;
    s = s.replace(/[!?]+/g, "");
    s = s.replace(/^\s*\d+\s*\.+\s*/, "");
    s = s.replace(/^\s*\.{2,}\s*/, "");
    s = s.replace(/\s*e\.p\.?\s*$/i, "");
    s = s.replace(/[♔♕♖♗♘♙♚♛♜♝♞♟]/g, (c) => FIGURINES[c] || c);
    s = s.replace(/^0(-0)+/, (m) => m.replace(/0/g, "O"));
    s = s.replace(/\s+/g, "");
    s = s.trim();
    if (!s || s.length > 12) return null;
    if (!/[a-h1-8KQRBNOM]/.test(s)) return null;
    return s;
  }

  function isSanCandidate(s) {
    if (!s) return false;
    const t = normalizeSan(s);
    if (!t) return false;
    if (/^[+-]?\d+\.?\d*$/.test(t) || /^\d+$/.test(t)) return false;
    return SAN_RE.test(t);
  }

  function collectSans() {
    // 1. Lichess live / round move list (<kwdb> elements)
    const lichessMoves = document.querySelectorAll("l4x kwdb, rm6 kwdb, kwdb");
    if (lichessMoves && lichessMoves.length) {
      const sans = [];
      for (const node of lichessMoves) {
        const text = normalizeSan(extractText(node));
        if (text && isSanCandidate(text)) sans.push(text);
      }
      if (sans.length) return sans;
    }

    // 2. Lichess analysis / study move tree (.tview2 move)
    const lichessTree = document.querySelectorAll(".tview2 > move:not(.empty)");
    if (lichessTree && lichessTree.length) {
      const sans = [];
      for (const node of lichessTree) {
        const sanEl = node.querySelector("san") || node;
        const text = normalizeSan(extractText(sanEl));
        if (text && isSanCandidate(text)) sans.push(text);
      }
      if (sans.length) return sans;
    }

    // 3. Chess.com structured rows
    const rows = qsa(".main-line-row");
    if (rows.length) {
      const sans = [];
      for (const row of rows) {
        for (const cls of ["white-move", "black-move"]) {
          const node = row.querySelector(".node." + cls);
          if (!node) continue;
          if (node.closest && node.closest(".variation")) continue;
          const span = node.querySelector(".node-highlight-content") || node;
          const text = normalizeSan(extractText(span));
          if (text) sans.push(text);
        }
      }
      return sans;
    }

    // 4. Chess.com ply nodes
    const nodes = qsa(".node.main-line-ply, [data-ply]");
    if (nodes.length) {
      const sans = [];
      for (const n of nodes) {
        if (n.closest && n.closest(".variation")) continue;
        const target = n.querySelector(".node-highlight-content") || n;
        const text = normalizeSan(extractText(target));
        if (text) sans.push(text);
      }
      return sans;
    }

    // 5. Generic move text
    const generic = qsa(".move-text-component, .move-list .move");
    if (generic.length) {
      const sans = [];
      for (const n of generic) {
        if (n.closest && n.closest(".variation")) continue;
        const text = normalizeSan(extractText(n));
        if (text) sans.push(text);
      }
      return sans;
    }
    return null;
  }

  function plyCountFast() {
    const li = document.querySelectorAll("l4x kwdb, rm6 kwdb, kwdb").length;
    if (li) return li;
    let n = qsa(".node.main-line-ply").length;
    if (n) return n;
    const rows = qsa(".main-line-row");
    let total = 0;
    for (const row of rows) total += row.querySelectorAll(".node").length;
    return total;
  }

  // O(1) Incremental SAN Replay Cache — avoids replaying 40-80 moves from scratch on every tick!
  let cachedRawKey = "";
  let cachedResult = null;
  let cachedGame = null;
  let cachedCleanSans = [];

  function applySingleSan(gameInstance, san) {
    let mv = null;
    try {
      mv = gameInstance.move(san);
    } catch (e) {}
    if (!mv) {
      try {
        mv = gameInstance.move(san, { sloppy: true });
      } catch (e) {
        return null;
      }
    }
    return mv;
  }

  function replayToPosition(sans) {
    if (typeof Chess === "undefined" || !sans) return null;
    const rawKey = sans.join(" ");
    if (rawKey === cachedRawKey && cachedResult) {
      return cachedResult;
    }

    const clean = [];
    for (let i = 0; i < sans.length; i++) {
      const s = normalizeSan(sans[i]);
      if (s) clean.push(s);
    }

    // Check if new `clean` list extends `cachedCleanSans` (O(1) incremental step!)
    let canExtend =
      cachedGame !== null &&
      cachedCleanSans.length > 0 &&
      clean.length >= cachedCleanSans.length &&
      clean.length - cachedCleanSans.length <= 4;

    if (canExtend) {
      for (let i = 0; i < cachedCleanSans.length; i++) {
        if (clean[i] !== cachedCleanSans[i]) {
          canExtend = false;
          break;
        }
      }
    }

    if (canExtend) {
      for (let i = cachedCleanSans.length; i < clean.length; i++) {
        if (!applySingleSan(cachedGame, clean[i])) {
          canExtend = false;
          break;
        }
      }
      if (canExtend) {
        cachedCleanSans = clean;
        cachedRawKey = rawKey;
        cachedResult = {
          fen: cachedGame.fen(),
          turn: cachedGame.turn(),
          plies: clean.length,
          sans: clean
        };
        return cachedResult;
      }
    }

    // Full rebuild only on new game or takeback
    let g;
    try {
      g = new Chess();
    } catch (e) {
      return null;
    }
    for (let i = 0; i < clean.length; i++) {
      if (!applySingleSan(g, clean[i])) return null;
    }
    cachedGame = g;
    cachedCleanSans = clean;
    cachedRawKey = rawKey;
    cachedResult = { fen: g.fen(), turn: g.turn(), plies: clean.length, sans: clean };
    return cachedResult;
  }

  const observedRoots = new Set();
  let observer = null;
  let scheduled = false;
  let userCb = null;

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(() => {
      scheduled = false;
      ensureObservers();
      if (userCb) {
        try {
          userCb();
        } catch (e) {}
      }
    }, 125);
  }

  function ensureObservers() {
    if (!observer) return;
    for (const sel of HOST_SELECTORS) {
      if (sel === "wc-chess-board" || sel === "chess-board" || sel === "cg-board") continue;
      let els;
      try {
        els = document.querySelectorAll(sel);
      } catch (e) {
        continue;
      }
      for (const el of els) {
        if (el.shadowRoot && !observedRoots.has(el.shadowRoot)) {
          observedRoots.add(el.shadowRoot);
          observer.observe(el.shadowRoot, { childList: true, subtree: true });
        }
      }
    }
  }

  // Strict move-list filter: NEVER trigger on `#board-layout-*` (which wraps 100ms clocks!)
  // or `cg-board` (which mutates 60fps during piece dragging!).
  function isMoveListMutation(target) {
    let el = target && target.nodeType === 1 ? target : target && target.parentElement;
    let hops = 0;
    while (el && hops < 8) {
      hops++;
      if (el.nodeType === 1) {
        const cls = typeof el.className === "string" ? el.className : "";
        const tag = el.tagName ? el.tagName.toLowerCase() : "";
        if (
          tag === "time" ||
          /(?:clock|timer|hover|dragging|ghost|cm-panel|cm-evalbar|cm-arrows)/i.test(cls)
        ) {
          return false;
        }
        if (
          tag === "l4x" ||
          tag === "rm6" ||
          tag === "kwdb" ||
          tag === "wc-simple-move-list" ||
          tag === "vertical-move-list" ||
          cls.indexOf("move-list") !== -1 ||
          cls.indexOf("moveList") !== -1 ||
          cls.indexOf("main-line-row") !== -1 ||
          cls.indexOf("main-line-ply") !== -1 ||
          cls.indexOf("tview2") !== -1 ||
          (el.hasAttribute &&
            (el.hasAttribute("data-ply") ||
              el.hasAttribute("data-move-list-scroll-container") ||
              el.hasAttribute("data-live-move")))
        ) {
          return true;
        }
      }
      const parent = el.parentElement;
      if (parent) {
        el = parent;
      } else if (el.parentNode && el.parentNode.nodeType === 11) {
        el = el.parentNode.host || null;
      } else {
        el = null;
      }
    }
    return false;
  }

  function observe(cb) {
    userCb = cb;
    if (!observer && typeof MutationObserver !== "undefined") {
      observer = new MutationObserver((mutations) => {
        if (globalThis.CM && CM.guard && !CM.guard.isAlive()) {
          CM.guard.teardown("moves-observer-dead");
          return;
        }
        for (const m of mutations) {
          if (isMoveListMutation(m.target)) {
            schedule();
            return;
          }
        }
      });
      if (globalThis.CM && CM.guard && typeof CM.guard.trackObserver === "function") {
        CM.guard.trackObserver(observer);
      }
      const docRoot = document.documentElement || document.body;
      if (docRoot) observer.observe(docRoot, { childList: true, subtree: true });
      ensureObservers();
    }
  }

  return {
    collectSans,
    plyCountFast,
    replayToPosition,
    normalizeSan,
    observe
  };
})();
