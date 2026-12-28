#!/usr/bin/env node
/**
 * ROOKAXIS v4.3 — Full Browser-DOM Runtime Boot & End-to-End Lifecycle Verification Suite
 *
 * Boots and executes EVERY content script (`chess.js`, `runtime-guard.js`, `cortex-ml.js`,
 * `webgpu-mcts.js`, `rl-elo.js`, `explainer.js`, `engine.js`, `intel.js`, `gamification.js`,
 * `clock.js`, `moves.js`, `arrows.js`, `evalbar.js`, `automove.js`, `ui.js`, `content.js`,
 * `page-hook.js`) AND `popup.js` inside a live interactive DOM tree with strict uncaughtException /
 * unhandledRejection trapping (ZERO ReferenceError / TypeError tolerance!).
 *
 * Scenarios verified:
 *   1. `https://www.chess.com/home` (dashboard with small decorative mini-board -> 0 errors, idle HUD)
 *   2. SPA transition to `https://www.chess.com/play/computer` (560x560 board -> MAIN-world `page-hook.js`
 *      handshake -> `engineSearch` -> `rookaxis-bg` `engineBestmove` -> Hero Move + SVG Arrows + EvalBar + AutoMove)
 *   3. `https://www.chess.com/puzzles/rated` (Custom mid-game Knight-Underpromotion FEN `f8=N+!!` ->
 *      Depth 19 Puzzle Solver boost + Multi-Move `#cm-puzzle-strip` + Puzzle Solved XP/Streak/Toast)
 *   4. Full UI & Popup Event Sweep (clicks every Studio tab, Quick-Mode pill, Passport volume filter,
 *      Opening Book study row, settings controls, and boots `popup.html` + `popup.js`)
 */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const ROOT = path.resolve(__dirname, "..");

// ---------------- Self-Contained Interactive Mini-DOM Engine ----------------
const VOID_TAGS = new Set(["input", "img", "br", "hr", "meta", "link", "source", "area", "col"]);

class MiniClassList {
  constructor(el) {
    this.el = el;
  }
  _set() {
    return new Set((this.el.getAttribute("class") || "").split(/\s+/).filter(Boolean));
  }
  _commit(s) {
    this.el.setAttribute("class", Array.from(s).join(" "));
  }
  add(...names) {
    const s = this._set();
    for (const n of names) if (n) s.add(n);
    this._commit(s);
  }
  remove(...names) {
    const s = this._set();
    for (const n of names) s.delete(n);
    this._commit(s);
  }
  contains(n) {
    return this._set().has(n);
  }
  toggle(n, force) {
    const s = this._set();
    const shouldAdd = force !== undefined ? !!force : !s.has(n);
    if (shouldAdd) s.add(n);
    else s.delete(n);
    this._commit(s);
    return shouldAdd;
  }
}

class MiniNode {
  constructor(tagName, ownerDoc) {
    this.nodeType = tagName === "#text" ? 3 : 1;
    this.tagName = String(tagName || "DIV").toUpperCase();
    this.ownerDocument = ownerDoc || null;
    this.parentNode = null;
    this.childNodes = [];
    this.attributes = new Map();
    this.listeners = new Map();
    this.style = {};
    this.dataset = {};
    this.classList = new MiniClassList(this);
    this.value = "";
    this.checked = false;
    this.disabled = false;
    this.nodeValue = "";
    this._rect = { left: 20, top: 20, right: 340, bottom: 340, width: 320, height: 320 };
    this.shadowRoot = null;
  }

  get isConnected() {
    let cur = this;
    while (cur) {
      if (cur === this.ownerDocument || (this.ownerDocument && cur === this.ownerDocument.documentElement)) {
        return true;
      }
      cur = cur.parentNode;
    }
    return false;
  }

  get children() {
    return this.childNodes.filter((c) => c.nodeType === 1);
  }

  get firstChild() {
    return this.childNodes[0] || null;
  }

  get id() {
    return this.attributes.get("id") || "";
  }
  set id(v) {
    this.setAttribute("id", v);
  }

  get className() {
    return this.attributes.get("class") || "";
  }
  set className(v) {
    this.setAttribute("class", v);
  }

  get textContent() {
    if (this.nodeType === 3) return this.nodeValue || "";
    return this.childNodes.map((c) => c.textContent).join("");
  }
  set textContent(v) {
    if (this.nodeType === 3) {
      this.nodeValue = String(v ?? "");
      return;
    }
    this.childNodes = [];
    if (v !== "" && v != null) {
      const t = new MiniNode("#text", this.ownerDocument);
      t.nodeValue = String(v);
      t.parentNode = this;
      this.childNodes.push(t);
    }
  }

  get innerHTML() {
    return this.textContent;
  }
  set innerHTML(html) {
    this.childNodes = [];
    if (!html) return;
    const parsed = parseHtmlFragment(String(html), this.ownerDocument);
    for (const c of parsed) this.appendChild(c);
  }

  setAttribute(k, v) {
    const key = String(k);
    const val = String(v ?? "");
    this.attributes.set(key, val);
    if (key === "value" && !this._valueTouched) this.value = val;
    if (key.startsWith("data-")) {
      const camel = key.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
      this.dataset[camel] = val;
    }
  }
  getAttribute(k) {
    return this.attributes.has(k) ? this.attributes.get(k) : null;
  }
  removeAttribute(k) {
    this.attributes.delete(k);
  }

  appendChild(child) {
    if (!child) return child;
    if (child.parentNode) {
      const idx = child.parentNode.childNodes.indexOf(child);
      if (idx >= 0) child.parentNode.childNodes.splice(idx, 1);
    }
    child.parentNode = this;
    this.childNodes.push(child);
    if (this.tagName === "SELECT" && child.tagName === "OPTION" && !this.value) {
      this.value = child.getAttribute("value") || child.textContent;
    }
    return child;
  }

  remove() {
    if (this.parentNode) {
      const idx = this.parentNode.childNodes.indexOf(this);
      if (idx >= 0) this.parentNode.childNodes.splice(idx, 1);
      this.parentNode = null;
    }
  }

  getBoundingClientRect() {
    return this._rect;
  }

  setPointerCapture() {}
  releasePointerCapture() {}

  addEventListener(type, fn) {
    if (typeof fn !== "function") return;
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }
  removeEventListener(type, fn) {
    const arr = this.listeners.get(type);
    if (!arr) return;
    const i = arr.indexOf(fn);
    if (i >= 0) arr.splice(i, 1);
  }
  dispatchEvent(ev) {
    ev.target = ev.target || this;
    let cur = this;
    while (cur) {
      const arr = cur.listeners && cur.listeners.get(ev.type);
      if (arr) {
        for (const fn of arr.slice()) fn.call(cur, ev);
      }
      if (ev.bubbles === false) break;
      cur = cur.parentNode;
    }
    return true;
  }
  click() {
    this.dispatchEvent({ type: "click", bubbles: true, preventDefault() {} });
  }

  closest(selector) {
    let cur = this;
    while (cur && cur.nodeType === 1) {
      if (matchesSelectorGroup(cur, selector)) return cur;
      cur = cur.parentNode;
    }
    return null;
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }

  querySelectorAll(selector) {
    const out = [];
    function walk(node) {
      for (const c of node.childNodes) {
        if (c.nodeType === 1) {
          if (matchesSelectorGroup(c, selector)) out.push(c);
          walk(c);
        }
      }
    }
    walk(this);
    return out;
  }

  getElementsByTagName(tag) {
    const t = String(tag).toUpperCase();
    const out = [];
    function walk(node) {
      for (const c of node.childNodes) {
        if (c.nodeType === 1) {
          if (t === "*" || c.tagName === t) out.push(c);
          walk(c);
        }
      }
    }
    walk(this);
    return out;
  }
}

function matchesSimpleToken(el, token) {
  let t = token.trim().replace(/:not\([^)]*\)/g, "");
  if (!t) return false;
  if (t === "*") return true;

  // Attribute matchers: [data-tab="passport"], [data-cy*='puzzle'], [data-ply]
  const attrRe = /\[([a-zA-Z0-9_-]+)(?:([*^$]?=)["']?([^"'\]]*)["']?)?\]/g;
  let m;
  while ((m = attrRe.exec(t)) !== null) {
    const attrName = m[1];
    const op = m[2];
    const expected = m[3] || "";
    const actual = el.getAttribute(attrName);
    if (actual == null) return false;
    if (op === "=" && actual !== expected) return false;
    if (op === "*=" && !actual.toLowerCase().includes(expected.toLowerCase())) return false;
  }
  t = t.replace(attrRe, "");
  if (!t) return true;

  const idM = t.match(/#([a-zA-Z0-9_-]+)/);
  if (idM && el.id !== idM[1]) return false;
  t = t.replace(/#[a-zA-Z0-9_-]+/g, "");

  const clsMatches = t.match(/\.[a-zA-Z0-9_-]+/g);
  if (clsMatches) {
    for (const c of clsMatches) {
      if (!el.classList.contains(c.slice(1))) return false;
    }
  }
  t = t.replace(/\.[a-zA-Z0-9_-]+/g, "").trim();
  if (t && el.tagName !== t.toUpperCase()) return false;
  return true;
}

function matchesSingleSelector(el, sel) {
  const parts = sel.trim().replace(/\s*>\s*/g, " > ").split(/\s+/).filter(Boolean);
  if (!parts.length) return false;
  let idx = parts.length - 1;
  if (!matchesSimpleToken(el, parts[idx])) return false;
  let cur = el;
  idx--;
  while (idx >= 0) {
    if (parts[idx] === ">") {
      idx--;
      cur = cur.parentNode;
      if (!cur || cur.nodeType !== 1 || !matchesSimpleToken(cur, parts[idx])) return false;
      idx--;
    } else {
      cur = cur.parentNode;
      while (cur && cur.nodeType === 1 && !matchesSimpleToken(cur, parts[idx])) {
        cur = cur.parentNode;
      }
      if (!cur || cur.nodeType !== 1) return false;
      idx--;
    }
  }
  return true;
}

function matchesSelectorGroup(el, selectorGroup) {
  if (!selectorGroup) return false;
  const list = String(selectorGroup).split(",");
  for (const s of list) {
    if (matchesSingleSelector(el, s)) return true;
  }
  return false;
}

function parseHtmlFragment(html, ownerDoc) {
  const root = new MiniNode("FRAGMENT", ownerDoc);
  const stack = [root];
  const tagRe = /<!--[\s\S]*?-->|<\/([a-zA-Z0-9-]+)\s*>|<([a-zA-Z0-9-]+)([^>]*)>|([^<]+)/g;
  let m;
  while ((m = tagRe.exec(html)) !== null) {
    if (m[0].startsWith("<!--")) continue;
    if (m[1]) {
      // Closing tag
      const closeName = m[1].toUpperCase();
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i].tagName === closeName) {
          stack.length = i;
          break;
        }
      }
    } else if (m[2]) {
      // Opening tag
      const tagName = m[2].toLowerCase();
      const attrStr = m[3] || "";
      const selfClose = /\/\s*$/.test(attrStr) || VOID_TAGS.has(tagName);
      const node = new MiniNode(tagName, ownerDoc);
      const attrRe = /([a-zA-Z0-9_:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>/]+)))?/g;
      let am;
      while ((am = attrRe.exec(attrStr)) !== null) {
        if (am[1] === "/") continue;
        const val = am[2] ?? am[3] ?? am[4] ?? "";
        node.setAttribute(am[1], val);
      }
      stack[stack.length - 1].appendChild(node);
      if (!selfClose) stack.push(node);
    } else if (m[4]) {
      const txt = m[4]
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&rarr;/g, "→")
        .replace(/&le;/g, "<=");
      if (txt) {
        const tNode = new MiniNode("#text", ownerDoc);
        tNode.nodeValue = txt;
        stack[stack.length - 1].appendChild(tNode);
      }
    }
  }
  return root.childNodes.slice();
}

class MiniDocument {
  constructor() {
    this.hidden = false;
    this.documentElement = new MiniNode("html", this);
    this.head = new MiniNode("head", this);
    this.body = new MiniNode("body", this);
    this.documentElement.appendChild(this.head);
    this.documentElement.appendChild(this.body);
    this.listeners = new Map();
  }
  createElement(tag) {
    return new MiniNode(tag, this);
  }
  createElementNS(_ns, tag) {
    return new MiniNode(tag, this);
  }
  getElementById(id) {
    return this.documentElement.querySelector("#" + id);
  }
  querySelector(sel) {
    return this.documentElement.querySelector(sel);
  }
  querySelectorAll(sel) {
    return this.documentElement.querySelectorAll(sel);
  }
  getElementsByTagName(tag) {
    return this.documentElement.getElementsByTagName(tag);
  }
  elementFromPoint() {
    return this.querySelector("wc-chess-board, cg-board") || this.body;
  }
  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }
  removeEventListener(type, fn) {
    const arr = this.listeners.get(type);
    if (!arr) return;
    const i = arr.indexOf(fn);
    if (i >= 0) arr.splice(i, 1);
  }
}

async function runDomIntegrationSuite() {
  console.log("=== ROOKAXIS v4.3 Full Browser-DOM Runtime Boot & Lifecycle Suite ===");

  const runtimeErrors = [];
  const onUncaught = (err) => runtimeErrors.push(err);
  process.on("uncaughtException", onUncaught);
  process.on("unhandledRejection", onUncaught);

  try {
    const doc = new MiniDocument();
    const winListeners = new Map();
    const runtimeMsgListeners = [];
    const storageListeners = [];
    const searchRequests = [];

    const mockStorage = {
      settings: {
        settingsSchemaVersion: 42,
        enabled: true,
        autoMove: false,
        showEvalBar: true,
        showThreat: true,
        showWdl: true,
        explainLang: "bn",
        strategyPreset: "unbeatable-gm",
        strictUnbeatable: true,
        engineMode: "tri",
        blunderShieldCp: 0,
        depth: 18,
        sfHash: 64,
        watchdogMs: 1850,
        arrows: 2,
        uiMode: "simple",
        studioTab: "ai",
        theme: "graphite"
      },
      rlMemory: null,
      gamification: null
    };

    const locationObj = {
      hostname: "www.chess.com",
      pathname: "/home",
      href: "https://www.chess.com/home"
    };

    // Start on `https://www.chess.com/home` WITH a tiny 110x110 decorative mini-board on the homepage!
    const homeMiniBoard = doc.createElement("wc-chess-board");
    homeMiniBoard._rect = { left: 10, top: 10, right: 120, bottom: 120, width: 110, height: 110 };
    doc.body.appendChild(homeMiniBoard);

    let copiedClipboard = "";
    let vmGlobalRef = null;

    const win = {
      document: doc,
      location: locationObj,
      innerWidth: 1440,
      innerHeight: 900,
      navigator: {
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/134.0.0.0",
        clipboard: {
          writeText: async (t) => {
            copiedClipboard = String(t);
          }
        }
      },
      MutationObserver: class {
        constructor(cb) {
          this.cb = cb;
        }
        observe() {}
        disconnect() {}
      },
      ResizeObserver: class {
        constructor(cb) {
          this.cb = cb;
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
      PointerEvent: class {
        constructor(type, init) {
          Object.assign(this, { type, bubbles: true }, init || {});
        }
      },
      MouseEvent: class {
        constructor(type, init) {
          Object.assign(this, { type, bubbles: true }, init || {});
        }
      },
      addEventListener(type, fn) {
        if (!winListeners.has(type)) winListeners.set(type, []);
        winListeners.get(type).push(fn);
      },
      removeEventListener(type, fn) {
        const arr = winListeners.get(type);
        if (!arr) return;
        const i = arr.indexOf(fn);
        if (i >= 0) arr.splice(i, 1);
      },
      postMessage(data) {
        const ev = { source: vmGlobalRef || win, data };
        setImmediate(() => {
          const arr = winListeners.get("message") || [];
          for (const fn of arr.slice()) fn(ev);
        });
      },
      setTimeout,
      clearTimeout,
      setInterval,
      clearInterval,
      requestAnimationFrame: (fn) => setTimeout(() => fn(performance.now()), 8),
      cancelAnimationFrame: clearTimeout,
      performance,
      console,
      Math,
      Date,
      JSON,
      Number,
      String,
      Boolean,
      Array,
      Object,
      Map,
      Set,
      Promise,
      RegExp,
      Error,
      Float32Array,
      Uint8Array,
      Int32Array,
      Uint32Array,
      WebAssembly
    };
    win.window = win;
    win.globalThis = win;
    win.self = win;

    win.chrome = {
      runtime: {
        id: "rookaxis-live-dom-test",
        getURL: (p) => path.join(ROOT, p),
        onMessage: {
          addListener: (fn) => runtimeMsgListeners.push(fn),
          removeListener: (fn) => {
            const idx = runtimeMsgListeners.indexOf(fn);
            if (idx >= 0) runtimeMsgListeners.splice(idx, 1);
          }
        },
        async sendMessage(msg) {
          if (msg.type === "getStatus") {
            return {
              engine: { installed: true, lc0Bundled: true, cortexWasm: true },
              settings: Object.assign({}, mockStorage.settings),
              progress: { state: "ready", pct: 1 },
              offscreen: { cortexWasmReady: true, customNets: [] }
            };
          }
          if (msg.type === "saveSettings") {
            const oldVal = Object.assign({}, mockStorage.settings);
            mockStorage.settings = Object.assign({}, mockStorage.settings, msg.settings || {});
            for (const fn of storageListeners) {
              fn({ settings: { oldValue: oldVal, newValue: mockStorage.settings } }, "local");
            }
            return { ok: true, settings: mockStorage.settings };
          }
          if (msg.type === "applyStrategyPreset") {
            const patch =
              msg.presetId === "crazy-tal-brilliance"
                ? { strategyPreset: "crazy-tal-brilliance", strictUnbeatable: false, blunderShieldCp: 16, brillianceBoost: 0.92 }
                : { strategyPreset: "unbeatable-gm", strictUnbeatable: true, blunderShieldCp: 0, brillianceBoost: 0.25 };
            mockStorage.settings = Object.assign({}, mockStorage.settings, patch);
            return { ok: true, settings: mockStorage.settings };
          }
          if (msg.type === "warmEngine") {
            return { ok: true, mode: msg.engineMode || "tri" };
          }
          if (msg.type === "engineSearch") {
            searchRequests.push(msg);
            const isUnderpromo = msg.fen.startsWith("8/3q1P2/6k1/");
            const bestMove = isUnderpromo ? "f7f8n" : "e2e4";
            const pvLine = isUnderpromo ? ["f7f8n", "g6h6", "f8d7"] : ["e2e4", "e7e5", "g1f3"];
            setTimeout(() => {
              for (const fn of runtimeMsgListeners.slice()) {
                fn({
                  source: "rookaxis-bg",
                  event: "engineBestmove",
                  payload: {
                    reqId: msg.reqId,
                    fen: msg.fen,
                    mode: msg.engineMode,
                    result: {
                      engine: "tri",
                      best: bestMove,
                      ponder: pvLine[1],
                      lines: {
                        1: {
                          engine: "sf19",
                          depth: isUnderpromo ? 19 : 18,
                          seldepth: 28,
                          multipv: 1,
                          score: { cp: isUnderpromo ? 560 : 34 },
                          wdl: isUnderpromo ? { w: 970, d: 25, l: 5 } : { w: 540, d: 380, l: 80 },
                          nodes: 185000,
                          nps: 402000,
                          pv: pvLine
                        }
                      },
                      consensus: true,
                      sfBest: bestMove,
                      arbiterReason: "Unbeatable SF19 GM Lock (0 CPL)",
                      moveBadge: "GM LOCK",
                      isBrilliant: false,
                      tactics: { seeCp: 0, motifs: isUnderpromo ? ["FORK"] : [], hasFork: isUnderpromo },
                      decisionLatencyMs: 142,
                      candidateProbs: [{ uci: bestMove, probPct: 100, badge: "GM LOCK" }]
                    }
                  }
                });
              }
            }, 15);
            return { ok: true, reqId: msg.reqId, cacheHit: false };
          }
          if (msg.type === "queryCloudIntel") {
            return {
              ok: true,
              opening: { eco: "C50", name: "Italian Game" },
              bookMoves: [{ uci: "e2e4", san: "e4", games: 520000, whitePct: 38, drawPct: 32, blackPct: 30 }],
              tablebase: null
            };
          }
          if (msg.type === "getRlMemory") return { ok: true, rlMemory: mockStorage.rlMemory };
          if (msg.type === "saveRlMemory") {
            mockStorage.rlMemory = msg.rlMemory;
            return { ok: true };
          }
          if (msg.type === "getGamification") return { ok: true, gamification: mockStorage.gamification };
          if (msg.type === "saveGamification") {
            mockStorage.gamification = msg.gamification;
            return { ok: true };
          }
          if (msg.type === "resetGamification") {
            mockStorage.gamification = null;
            return { ok: true };
          }
          if (msg.type === "probeLocalHub") {
            return { ok: true, online: false };
          }
          return { ok: true };
        }
      },
      storage: {
        onChanged: {
          addListener: (fn) => storageListeners.push(fn),
          removeListener: () => {}
        }
      }
    };

    const ctx = vm.createContext(win);
    vmGlobalRef = vm.runInContext("this", ctx);
    vmGlobalRef.window = vmGlobalRef;
    vmGlobalRef.self = vmGlobalRef;
    vmGlobalRef.globalThis = vmGlobalRef;

    // Override CM.cortex.ensureWasm after loading cortex-ml.js so fs buffer loads in VM cleanly
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8"));
    const contentScripts = manifest.content_scripts[0].js;

    // Boot `page-hook.js` FIRST (simulating MAIN world winning the race BEFORE `content.js` boots!)
    const pageHookSrc = fs.readFileSync(path.join(ROOT, "content/page-hook.js"), "utf8");
    vm.runInContext(pageHookSrc, ctx, { filename: "content/page-hook.js" });

    // Now load all 15 ISOLATED-world content scripts in exact manifest order!
    for (const rel of contentScripts) {
      const code = fs.readFileSync(path.join(ROOT, rel), "utf8");
      vm.runInContext(code, ctx, { filename: rel });
    }

    await new Promise((r) => setTimeout(r, 90));
    assert.strictEqual(
      runtimeErrors.length,
      0,
      "Expected ZERO runtime errors on https://www.chess.com/home boot, got: " +
        runtimeErrors.map((e) => e && (e.stack || e.message || e)).join("\n")
    );
    assert(doc.getElementById("cm-panel"), "Expected #cm-panel HUD to mount cleanly on chess.com/home");
    assert.strictEqual(
      win.CM.app.boardPresent,
      false,
      "chess.com/home dashboard must NOT treat a 110px thumbnail as a playable game board"
    );
    console.log("[DOM 1/4 PASS] `https://www.chess.com/home` boot verified: 0 ReferenceErrors & dashboard thumbnail ignored.");

    // -------------------------------------------------------------------------
    // Scenario 2: SPA Navigation -> `https://www.chess.com/play/computer` (2800 Hikaru Bot!)
    // -------------------------------------------------------------------------
    locationObj.pathname = "/play/computer";
    locationObj.href = "https://www.chess.com/play/computer";

    let liveBoardFen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const liveBoard = doc.createElement("wc-chess-board");
    liveBoard._rect = { left: 180, top: 80, right: 740, bottom: 640, width: 560, height: 560 };
    liveBoard.game = {
      getFEN: () => liveBoardFen,
      getPlayingAs: () => 1
    };
    const e2Pawn = doc.createElement("div");
    e2Pawn.className = "piece wp square-52";
    e2Pawn._rect = { left: 460, top: 500, right: 530, bottom: 570, width: 70, height: 70 };
    liveBoard.appendChild(e2Pawn);
    doc.body.appendChild(liveBoard);

    // Trigger page-hook sync request -> content.js recompute -> engineSearch -> engineBestmove!
    win.postMessage({ source: "rookaxis-req", type: "sync" }, "*");
    await new Promise((r) => setTimeout(r, 140));

    assert.strictEqual(runtimeErrors.length, 0, "Expected 0 errors during live game analysis");
    assert.strictEqual(win.CM.app.boardPresent, true, "Expected 560x560 game board to be detected");
    assert.strictEqual(win.CM.app.fen, liveBoardFen, "Expected exact FEN from page-hook handshake");
    assert(searchRequests.length >= 1, "Expected engineSearch to be dispatched automatically");
    assert.strictEqual(
      doc.getElementById("cm-hero-move").textContent,
      "e4",
      "Expected Hero Move card to render analyzed best move 'e4', got: " + doc.getElementById("cm-hero-move").textContent
    );
    console.log("[DOM 2/4 PASS] SPA navigation to `/play/computer` verified: board hooked, FEN synced & Hero Move `e4` rendered.");

    // -------------------------------------------------------------------------
    // Scenario 3: `https://www.chess.com/puzzles/rated` (Knight Underpromotion `f8=N+!!`)
    // -------------------------------------------------------------------------
    locationObj.pathname = "/puzzles/rated";
    locationObj.href = "https://www.chess.com/puzzles/rated";
    liveBoardFen = "8/3q1P2/6k1/8/8/8/6PP/7K w - - 0 1";
    const puzLayout = doc.createElement("div");
    puzLayout.className = "puzzle-layout";
    doc.body.appendChild(puzLayout);

    win.postMessage({ source: "rookaxis-req", type: "sync" }, "*");
    await new Promise((r) => setTimeout(r, 140));

    const lastPuzReq = searchRequests[searchRequests.length - 1];
    assert(lastPuzReq && lastPuzReq.options.scaledDepth >= 19, "Expected Puzzle Mode to boost search depth >= 19");
    assert.strictEqual(lastPuzReq.options.strictUnbeatable, true, "Expected Puzzle Mode strict 0-CPL lock");
    assert(!doc.getElementById("cm-puz-badge").classList.contains("cm-hidden"), "Expected PUZZLE badge to be visible");
    const puzStripText = doc.getElementById("cm-puzzle-strip").textContent;
    assert(
      puzStripText.includes("f8=N+") && puzStripText.includes("=N!"),
      "Expected Multi-Move Puzzle Strip to highlight Knight Underpromotion `=N!`, got: " + puzStripText
    );

    // Simulate puzzle completion DOM indicator (`[data-cy="puzzle-next-button"]`)
    const nextBtn = doc.createElement("button");
    nextBtn.setAttribute("data-cy", "puzzle-next-button");
    puzLayout.appendChild(nextBtn);
    win.postMessage({ source: "rookaxis-req", type: "sync" }, "*");
    await new Promise((r) => setTimeout(r, 90));

    assert.strictEqual(doc.getElementById("cm-puz-solved").textContent, "1", "Expected Solved Puzzle counter to increment");
    assert(!doc.getElementById("cm-unlock-toast").classList.contains("cm-hidden"), "Expected Unlock Toast to celebrate first puzzle award");
    console.log("[DOM 3/4 PASS] `/puzzles/rated` verified: Depth-19 boost, `f8=N+ =N!` strip & Puzzle Solved unlock toast rendered.");

    // -------------------------------------------------------------------------
    // Scenario 4: Full UI Event Sweep (4 Studio Tabs, Passport Books, Quick-Mode Pills & Popup)
    // -------------------------------------------------------------------------
    doc.getElementById("cm-studio-btn").click();
    for (const tabBtn of doc.querySelectorAll(".cm-tab-btn")) {
      tabBtn.click();
    }
    for (const volBtn of doc.querySelectorAll("#cm-book-vol-seg .cm-seg-btn")) {
      volBtn.click();
    }
    const firstBookRow = doc.querySelector(".cm-pbook-row");
    assert(firstBookRow, "Expected 26 Opening Passport rows to be rendered in Passport tab");
    firstBookRow.click();
    await new Promise((r) => setTimeout(r, 30));
    assert(copiedClipboard.includes("1."), "Expected clicking an Opening Passport book to copy its study line");

    for (const qBtn of doc.querySelectorAll(".cm-qmode-btn")) {
      qBtn.click();
      await new Promise((r) => setTimeout(r, 25));
    }

    // Boot `popup.html` + `popup.js` in its own clean DOM context!
    const popDoc = new MiniDocument();
    const popHtml = fs.readFileSync(path.join(ROOT, "popup.html"), "utf8");
    const bodyMatch = popHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    popDoc.body.innerHTML = bodyMatch ? bodyMatch[1] : popHtml;
    const popWin = Object.assign({}, win, { document: popDoc });
    popWin.window = popWin;
    popWin.globalThis = popWin;
    vm.runInContext(fs.readFileSync(path.join(ROOT, "popup.js"), "utf8"), vm.createContext(popWin), {
      filename: "popup.js"
    });
    await new Promise((r) => setTimeout(r, 60));
    assert(popDoc.getElementById("pop-pass").textContent.includes("Lv "), "Expected popup Passport badge to populate");

    assert.strictEqual(
      runtimeErrors.length,
      0,
      "Expected ZERO runtime errors across full UI & Popup sweep, got: " +
        runtimeErrors.map((e) => e && (e.stack || e.message || e)).join("\n")
    );
    console.log("[DOM 4/4 PASS] Full 4-Tab Studio, Passport Book copy, Quick-Mode pills & `popup.js` sweep verified (0 errors).");

    if (win.CM && win.CM.guard) win.CM.guard.teardown("test-complete");
    if (win.__CM_PAGE_HOOK_TIMER__) clearInterval(win.__CM_PAGE_HOOK_TIMER__);
    console.log("=== ALL 4/4 BROWSER-DOM RUNTIME BOOT & LIFECYCLE SUITES PASSED ===");
  } finally {
    process.off("uncaughtException", onUncaught);
    process.off("unhandledRejection", onUncaught);
  }
}

runDomIntegrationSuite()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("[DOM SUITE FAILED]", err);
    process.exit(1);
  });
