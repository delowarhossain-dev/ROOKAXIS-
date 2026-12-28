const ENGINE_FILES = {
  js: "engine/stockfish-19-lite-single.js",
  wasm: "engine/stockfish-19-lite-single.wasm",
  lc0Js: "engine/lc0/lc0-engine.js",
  lc0Wasm: "engine/lc0/lc0-engine.wasm",
  cortexWasm: "engine/cm-core.wasm"
};

const RELEASE_ASSETS = [
  {
    key: "js",
    url: "https://github.com/nmrugg/stockfish.js/releases/download/v19.0.2/stockfish-19-lite-single.js",
    sha256: "2ecba87750dc4dbd47085c1975610980f0cedba87ebab2e47a91f43ba5c3404c",
    span: [0, 0.02]
  },
  {
    key: "wasm",
    url: "https://github.com/nmrugg/stockfish.js/releases/download/v19.0.2/stockfish-19-lite-single.wasm",
    sha256: "ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de",
    span: [0.02, 1]
  }
];

const EXTRA_MAIA_PRESETS = {
  "maia-1200": {
    label: "Maia 1200 (Human Net · 1.3 MB)",
    url: "https://github.com/CSSLab/maia-chess/releases/download/v1.0/maia-1200.pb.gz"
  },
  "maia-1400": {
    label: "Maia 1400 (Human Net · 1.3 MB)",
    url: "https://github.com/CSSLab/maia-chess/releases/download/v1.0/maia-1400.pb.gz"
  },
  "maia-1600": {
    label: "Maia 1600 (Human Net · 1.3 MB)",
    url: "https://github.com/CSSLab/maia-chess/releases/download/v1.0/maia-1600.pb.gz"
  },
  "maia-1800": {
    label: "Maia 1800 (Human Net · 1.3 MB)",
    url: "https://github.com/CSSLab/maia-chess/releases/download/v1.0/maia-1800.pb.gz"
  },
  "maia-2200": {
    label: "Maia 2200 (Master Human Net · 1.3 MB)",
    url: "https://raw.githubusercontent.com/CallOn84/LeelaNets/main/Nets/Maia%202200/maia-2200.pb.gz"
  }
};

const SETTINGS_SCHEMA_VERSION = 42;

// 10 Master Strategy Presets — Default: Unbeatable GM (3400+ Elo · 0 CPL Strict Lock)
const STRATEGY_PRESETS = {
  "unbeatable-gm": {
    strategyPreset: "unbeatable-gm",
    engineMode: "tri",
    strictUnbeatable: true,
    lc0Network: "maia-1900",
    depth: 18,
    sfMoveTime: 850,
    sfHash: 64,
    sfSkill: 20,
    sfLimitStrength: false,
    lc0Nodes: 16,
    blunderShieldCp: 0,
    brillianceBoost: 0.25,
    trapHunter: false,
    maxTrapRiskCp: 0,
    maiaHumanWeight: 0.0,
    winMaximizer: 0.35,
    autoContempt: true,
    dynamicElo: false,
    milliReflexMode: false,
    speculativePonder: true,
    dynamicSearchScaling: true,
    watchdogMs: 1850,
    humanPaceMultiplier: 0.85,
    autoMoveMinMs: 260,
    autoMoveMaxMs: 1350,
    deepThinkChance: 0.35,
    fastRecaptures: true,
    recaptureSnapMs: 210,
    panicThresholdSec: 9,
    interactionMode: "naturalMix"
  },
  "crazy-tal-brilliance": {
    strategyPreset: "crazy-tal-brilliance",
    engineMode: "tri",
    strictUnbeatable: false,
    lc0Network: "maia-1900",
    depth: 15,
    sfMoveTime: 800,
    sfHash: 64,
    lc0Nodes: 16,
    lc0Contempt: 85,
    lc0Cpuct: 1.55,
    blunderShieldCp: 16,
    brillianceBoost: 0.92,
    trapHunter: true,
    maxTrapRiskCp: 75,
    maiaHumanWeight: 0.38,
    winMaximizer: 0.34,
    autoContempt: true,
    dynamicElo: false,
    milliReflexMode: false,
    speculativePonder: true,
    dynamicSearchScaling: true,
    watchdogMs: 1850,
    humanPaceMultiplier: 0.92,
    autoMoveMinMs: 340,
    autoMoveMaxMs: 1750,
    deepThinkChance: 0.68,
    fastRecaptures: true,
    recaptureSnapMs: 250,
    panicThresholdSec: 9,
    interactionMode: "naturalMix"
  },
  "dynamic-elo-match": {
    strategyPreset: "dynamic-elo-match",
    engineMode: "tri",
    strictUnbeatable: false,
    lc0Network: "maia-1500",
    depth: 14,
    lc0Nodes: 12,
    blunderShieldCp: 24,
    brillianceBoost: 0.55,
    trapHunter: true,
    maxTrapRiskCp: 65,
    maiaHumanWeight: 0.72,
    winMaximizer: 0.22,
    autoContempt: true,
    dynamicElo: true,
    dynamicEloEdge: 120,
    milliReflexMode: false,
    speculativePonder: true,
    dynamicSearchScaling: true,
    humanPaceMultiplier: 1.05,
    autoMoveMinMs: 390,
    autoMoveMaxMs: 1950,
    deepThinkChance: 0.65,
    fastRecaptures: true,
    recaptureSnapMs: 290,
    panicThresholdSec: 9,
    interactionMode: "naturalMix"
  },
  "milli-hyper-reflex": {
    strategyPreset: "milli-hyper-reflex",
    engineMode: "tri",
    strictUnbeatable: true,
    lc0Network: "maia-1900",
    depth: 10,
    lc0Nodes: 16,
    blunderShieldCp: 0,
    brillianceBoost: 0.35,
    trapHunter: false,
    maxTrapRiskCp: 0,
    maiaHumanWeight: 0.0,
    winMaximizer: 0.25,
    autoContempt: true,
    milliReflexMode: true,
    speculativePonder: true,
    dynamicSearchScaling: true,
    humanPaceMultiplier: 0.35,
    autoMoveMinMs: 40,
    autoMoveMaxMs: 180,
    deepThinkChance: 0.0,
    fastRecaptures: true,
    recaptureSnapMs: 45,
    panicThresholdSec: 14,
    interactionMode: "bezierDrag"
  },
  "point-max-gm": {
    strategyPreset: "point-max-gm",
    engineMode: "tri",
    strictUnbeatable: false,
    lc0Network: "maia-1900",
    depth: 16,
    sfMoveTime: 800,
    sfHash: 64,
    lc0Nodes: 16,
    blunderShieldCp: 12,
    brillianceBoost: 0.55,
    trapHunter: false,
    maxTrapRiskCp: 35,
    maiaHumanWeight: 0.35,
    winMaximizer: 0.25,
    autoContempt: true,
    dynamicElo: false,
    milliReflexMode: false,
    speculativePonder: true,
    dynamicSearchScaling: true,
    watchdogMs: 1800,
    humanPaceMultiplier: 0.95,
    autoMoveMinMs: 340,
    autoMoveMaxMs: 1650,
    deepThinkChance: 0.55,
    fastRecaptures: true,
    recaptureSnapMs: 260,
    panicThresholdSec: 9,
    interactionMode: "naturalMix"
  },
  "bullet-demon": {
    strategyPreset: "bullet-demon",
    engineMode: "tri",
    strictUnbeatable: true,
    lc0Network: "maia-1900",
    depth: 13,
    sfMoveTime: 260,
    lc0Nodes: 16,
    blunderShieldCp: 0,
    brillianceBoost: 0.40,
    trapHunter: false,
    maxTrapRiskCp: 0,
    maiaHumanWeight: 0.0,
    winMaximizer: 0.28,
    autoContempt: true,
    milliReflexMode: false,
    speculativePonder: true,
    dynamicSearchScaling: true,
    humanPaceMultiplier: 0.48,
    autoMoveMinMs: 110,
    autoMoveMaxMs: 520,
    deepThinkChance: 0.12,
    fastRecaptures: true,
    recaptureSnapMs: 130,
    panicThresholdSec: 11,
    interactionMode: "bezierDrag"
  },
  "blitz-grinder": {
    strategyPreset: "blitz-grinder",
    engineMode: "tri",
    strictUnbeatable: true,
    lc0Network: "maia-1900",
    depth: 16,
    sfMoveTime: 580,
    sfHash: 64,
    lc0Nodes: 60,
    blunderShieldCp: 0,
    brillianceBoost: 0.40,
    trapHunter: false,
    maxTrapRiskCp: 0,
    maiaHumanWeight: 0.0,
    winMaximizer: 0.28,
    autoContempt: true,
    milliReflexMode: false,
    speculativePonder: true,
    dynamicSearchScaling: true,
    humanPaceMultiplier: 0.88,
    autoMoveMinMs: 290,
    autoMoveMaxMs: 1450,
    deepThinkChance: 0.45,
    fastRecaptures: true,
    recaptureSnapMs: 240,
    panicThresholdSec: 9,
    interactionMode: "naturalMix"
  },
  "positional-boa": {
    strategyPreset: "positional-boa",
    engineMode: "lc0",
    strictUnbeatable: false,
    lc0Network: "maia-1900",
    depth: 16,
    lc0Nodes: 180,
    lc0Cpuct: 2.05,
    blunderShieldCp: 12,
    brillianceBoost: 0.35,
    trapHunter: false,
    maxTrapRiskCp: 35,
    maiaHumanWeight: 0.45,
    winMaximizer: 0.14,
    autoContempt: true,
    milliReflexMode: false,
    speculativePonder: true,
    dynamicSearchScaling: true,
    humanPaceMultiplier: 1.18,
    autoMoveMinMs: 520,
    autoMoveMaxMs: 2400,
    deepThinkChance: 0.75,
    fastRecaptures: true,
    recaptureSnapMs: 340,
    panicThresholdSec: 10,
    interactionMode: "naturalMix"
  },
  "sharp-attacker": {
    strategyPreset: "sharp-attacker",
    engineMode: "tri",
    strictUnbeatable: false,
    lc0Network: "maia-1900",
    depth: 16,
    sfMoveTime: 800,
    sfHash: 64,
    lc0Nodes: 110,
    lc0Contempt: 75,
    lc0Cpuct: 1.45,
    blunderShieldCp: 12,
    brillianceBoost: 0.85,
    trapHunter: true,
    maxTrapRiskCp: 65,
    maiaHumanWeight: 0.35,
    winMaximizer: 0.34,
    autoContempt: true,
    milliReflexMode: false,
    speculativePonder: true,
    dynamicSearchScaling: true,
    humanPaceMultiplier: 0.95,
    autoMoveMinMs: 360,
    autoMoveMaxMs: 1850,
    deepThinkChance: 0.70,
    fastRecaptures: true,
    recaptureSnapMs: 250,
    panicThresholdSec: 9,
    interactionMode: "bezierDrag"
  },
  "maia-club-human": {
    strategyPreset: "maia-club-human",
    engineMode: "tri",
    strictUnbeatable: false,
    lc0Network: "maia-1500",
    depth: 12,
    lc0Nodes: 25,
    blunderShieldCp: 36,
    brillianceBoost: 0.55,
    trapHunter: true,
    maxTrapRiskCp: 75,
    maiaHumanWeight: 0.88,
    winMaximizer: 0.16,
    autoContempt: false,
    milliReflexMode: false,
    speculativePonder: true,
    dynamicSearchScaling: true,
    humanPaceMultiplier: 1.15,
    autoMoveMinMs: 480,
    autoMoveMaxMs: 2300,
    deepThinkChance: 0.72,
    fastRecaptures: true,
    recaptureSnapMs: 360,
    panicThresholdSec: 8,
    interactionMode: "naturalMix"
  }
};

const DEFAULT_SETTINGS = {
  settingsSchemaVersion: SETTINGS_SCHEMA_VERSION,

  // Core toggles
  enabled: true,
  showEval: true,
  showEvalBar: true,
  evalBarSide: "left",
  showWdl: true,
  showThreat: true,
  showExplanation: true,
  explainLang: "bn", // "bn" (Banglish/Bengali) | "en" (English)
  showSquareHighlights: true,
  showArrowLabels: true,
  analyzeOpponentTurn: false,
  cloudIntel: true,
  soundAlerts: false,

  // Strategy, Cortex-MLP, Zero-CPL Unbeatable Lock, RL, Dynamic Elo & Hard Watchdog
  strategyPreset: "unbeatable-gm",
  strictUnbeatable: true,
  engineMode: "tri",
  fusionPrimary: "sf19",
  blunderShieldCp: 0,
  brillianceBoost: 0.25,
  trapHunter: false,
  maxTrapRiskCp: 0,
  maiaHumanWeight: 0.0,
  winMaximizer: 0.35,
  autoContempt: true,
  speculativePonder: true,
  milliReflexMode: false,
  watchdogMs: 1850,
  dynamicElo: false,
  dynamicEloEdge: 120,
  rlEnabled: true,

  // Stockfish 19 NNUE parameters (3400+ Elo Grandmaster Strength)
  depth: 18,
  sfSearchMode: "depth",
  sfMoveTime: 850,
  sfHash: 64,
  sfSkill: 20,
  sfLimitStrength: false,
  sfElo: 2850,

  // Leela Chess Zero (Lc0) & Maia parameters
  lc0Network: "maia-1900",
  lc0SearchMode: "nodes",
  lc0Nodes: 16,
  lc0MoveTime: 700,
  lc0Threads: 2,
  lc0Cpuct: 1.65,
  lc0ContemptMode: "play",
  lc0Contempt: 65,
  lc0PolicyTemp: 1.359,
  lc0Temp: 0.0,
  lc0ScoreType: "centipawn",
  lc0AllowHeavyEmbedded: false,

  // Local Native GPU Bridge
  bridgeUrl: "ws://127.0.0.1:8765",
  bridgeSearchMode: "movetime",

  // Board arrows & style customization
  arrows: 3,
  color: "auto",
  arrowStyle: "curved",
  arrowOpacity: 0.88,
  arrowScale: 1.0,
  colorPrimary: "#F5C518",
  colorSecondary: "#38BDF8",
  colorTertiary: "#A3E635",
  colorLc0: "#F97316",
  colorThreat: "#EF4444",

  // Stochastic Clock Management & Human Kinematics
  autoMove: false,
  dynamicSearchScaling: true,
  humanPaceMultiplier: 0.95,
  autoMoveMinMs: 350,
  autoMoveMaxMs: 1750,
  autoMoveSmartTiming: true,
  deepThinkChance: 0.68,
  fastRecaptures: true,
  recaptureSnapMs: 260,
  panicThresholdSec: 8,
  autoMoveVariety: "best",
  interactionMode: "naturalMix",
  preMoveHover: true,

  // HUD Appearance & Layout (v4.0 Native Simple Mode Default + Expandable 3-Tab Studio)
  uiMode: "simple", // "simple" | "studio"
  studioTab: "ai", // "ai" | "tree" | "style"
  theme: "graphite",
  hudOpacity: 0.96,
  hudScale: 1.0,
  hudPos: null,
  activeTab: "ai",
  collapsed: false,
  hiddenStealth: false
};

const DEFAULT_ENGINE_STATE = {
  installed: false,
  lc0Bundled: false,
  cortexWasm: true,
  webgpuSupported: true,
  deleted: false,
  source: null,
  version: "v4.0 WebGPU-MCTS + SF19 + Lc0 + RL",
  installedAt: 0,
  bytes: 0
};

let installPromise = null;
let bundledCache = null;
let lastProgressAt = 0;
let offscreenCreating = null;

const cloudCache = new Map();
function cacheGet(key) {
  const hit = cloudCache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > 600000) {
    cloudCache.delete(key);
    return null;
  }
  return hit.data;
}
function cacheSet(key, data) {
  if (cloudCache.size > 250) {
    const first = cloudCache.keys().next().value;
    cloudCache.delete(first);
  }
  cloudCache.set(key, { at: Date.now(), data });
}

async function ensureOffscreen() {
  if (typeof chrome.offscreen === "undefined") return false;
  try {
    if (chrome.runtime.getContexts) {
      const contexts = await chrome.runtime.getContexts({
        contextTypes: ["OFFSCREEN_DOCUMENT"]
      });
      if (contexts && contexts.length > 0) return true;
    } else if (chrome.offscreen.hasDocument && (await chrome.offscreen.hasDocument())) {
      return true;
    }
  } catch (e) {}

  if (offscreenCreating) return offscreenCreating;
  offscreenCreating = chrome.offscreen
    .createDocument({
      url: "offscreen.html",
      reasons: ["WORKERS"],
      justification:
        "Run multi-threaded WebAssembly chess engines (Leela Chess Zero, Maia, Stockfish 19 & Cortex-WASM) in a COOP/COEP isolated worker host."
    })
    .then(() => true)
    .catch((err) => {
      const msg = String((err && err.message) || err);
      if (/Only a single offscreen/i.test(msg)) return true;
      return false;
    })
    .finally(() => {
      offscreenCreating = null;
    });
  return offscreenCreating;
}

async function sendToOffscreen(payload) {
  const ok = await ensureOffscreen();
  if (!ok) throw new Error("offscreen-unavailable");
  return chrome.runtime.sendMessage({ ...payload, target: "offscreen" });
}

async function readEngineState() {
  const { engineState } = await chrome.storage.local.get("engineState");
  return { ...DEFAULT_ENGINE_STATE, ...(engineState || {}) };
}

async function readSettings() {
  const { settings } = await chrome.storage.local.get("settings");
  const merged = { ...DEFAULT_SETTINGS, ...(settings || {}) };
  // Auto-upgrade pre-v4.2 saved profiles once to Unbeatable GM (3400+ Elo · 0 CPL · 64 MB Hash · Depth 18)
  // while preserving user's UI, theme, language, and Auto-Play toggle!
  if (!settings || !settings.settingsSchemaVersion || settings.settingsSchemaVersion < SETTINGS_SCHEMA_VERSION) {
    const migrated = {
      ...merged,
      ...STRATEGY_PRESETS["unbeatable-gm"],
      settingsSchemaVersion: SETTINGS_SCHEMA_VERSION,
      autoMove: settings && typeof settings.autoMove === "boolean" ? settings.autoMove : merged.autoMove,
      explainLang: (settings && settings.explainLang) || merged.explainLang,
      theme: (settings && settings.theme) || merged.theme,
      uiMode: (settings && settings.uiMode) || merged.uiMode,
      hudPos: settings && settings.hudPos !== undefined ? settings.hudPos : merged.hudPos,
      color: (settings && settings.color) || merged.color
    };
    await chrome.storage.local.set({ settings: migrated });
    return migrated;
  }
  return merged;
}

async function readProgress() {
  const { engineProgress } = await chrome.storage.local.get("engineProgress");
  return engineProgress || { state: "idle", pct: 0, message: "", at: 0 };
}

async function setProgress(state, pct, message, force) {
  const now = Date.now();
  if (!force && now - lastProgressAt < 350) return;
  lastProgressAt = now;
  await chrome.storage.local.set({
    engineProgress: { state, pct: Math.round(pct * 100) / 100, message: message || "", at: now }
  });
}

async function sha256Hex(buffer) {
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function bufToB64(buf) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let bin = "";
  const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  }
  return btoa(bin);
}

async function verifyBundled(force) {
  if (bundledCache && !force) return bundledCache;
  try {
    const jsUrl = chrome.runtime.getURL(ENGINE_FILES.js);
    const wasmUrl = chrome.runtime.getURL(ENGINE_FILES.wasm);
    const lc0Url = chrome.runtime.getURL(ENGINE_FILES.lc0Wasm);
    const [jsRes, wasmRes, lc0Res] = await Promise.all([
      fetch(jsUrl),
      fetch(wasmUrl),
      fetch(lc0Url).catch(() => ({ ok: false }))
    ]);
    if (!jsRes.ok || !wasmRes.ok) {
      bundledCache = null;
      return null;
    }
    const [jsBuf, wasmBuf] = await Promise.all([jsRes.arrayBuffer(), wasmRes.arrayBuffer()]);
    const jsText = new TextDecoder().decode(jsBuf);
    if (!/Stockfish/i.test(jsText) || wasmBuf.byteLength < 1000000) {
      bundledCache = null;
      return null;
    }
    const magic = new Uint8Array(wasmBuf.slice(0, 4));
    if (!(magic[0] === 0 && magic[1] === 0x61 && magic[2] === 0x73 && magic[3] === 0x6d)) {
      bundledCache = null;
      return null;
    }
    let lc0Bytes = 0;
    let lc0Bundled = false;
    if (lc0Res && lc0Res.ok) {
      lc0Bundled = true;
      lc0Bytes = Number(lc0Res.headers.get("content-length")) || 38578782;
    }
    bundledCache = {
      jsUrl,
      wasmUrl,
      lc0Bundled,
      bytes: jsBuf.byteLength + wasmBuf.byteLength + lc0Bytes,
      jsBuf,
      wasmBuf
    };
    return bundledCache;
  } catch (e) {
    bundledCache = null;
    return null;
  }
}

async function fetchAsset(asset) {
  const res = await fetch(asset.url, { credentials: "omit" });
  if (!res.ok) throw new Error("Download failed: HTTP " + res.status);
  const total = Number(res.headers.get("content-length")) || 0;
  const reader = res.body.getReader();
  const chunks = [];
  let loaded = 0;
  const [spanStart, spanEnd] = asset.span;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    if (total) {
      const frac = loaded / total;
      await setProgress(
        "downloading",
        spanStart + (spanEnd - spanStart) * frac,
        "Downloading Stockfish 19 Lite…"
      );
    }
  }
  const buf = new Uint8Array(loaded);
  let off = 0;
  for (const c of chunks) {
    buf.set(c, off);
    off += c.byteLength;
  }
  const hex = await sha256Hex(buf.buffer);
  if (hex !== asset.sha256) throw new Error("Checksum mismatch for " + asset.key + " file");
  return buf.buffer;
}

async function runInstall(opts) {
  if (opts && opts.reinstall) {
    await chrome.storage.local.remove("downloadedEngine");
    await setProgress("installing", 0.05, "Reinstalling engines…", true);
  }
  const current = await readEngineState();
  const bundled = await verifyBundled(true);

  if (current.installed && !(opts && opts.reinstall)) {
    const updated = {
      ...current,
      lc0Bundled: !!(bundled && bundled.lc0Bundled),
      cortexWasm: true
    };
    await chrome.storage.local.set({ engineState: updated });
    await setProgress("ready", 1, "Ready", true);
    return { ok: true, engine: updated };
  }

  await setProgress("installing", 0.15, "Configuring Cortex-WASM + Stockfish 19 + Lc0…", true);
  if (bundled) {
    const engineState = {
      ...DEFAULT_ENGINE_STATE,
      installed: true,
      lc0Bundled: !!bundled.lc0Bundled,
      deleted: false,
      source: "bundled",
      installedAt: Date.now(),
      bytes: bundled.bytes
    };
    await chrome.storage.local.set({ engineState });
    await setProgress("ready", 1, "Ready", true);
    return { ok: true, engine: engineState };
  }

  const js = await fetchAsset(RELEASE_ASSETS[0]);
  const wasm = await fetchAsset(RELEASE_ASSETS[1]);
  const engineState = {
    ...DEFAULT_ENGINE_STATE,
    installed: true,
    lc0Bundled: false,
    deleted: false,
    source: "download",
    installedAt: Date.now(),
    bytes: js.byteLength + wasm.byteLength
  };
  await chrome.storage.local.set({ engineState, downloadedEngine: { js, wasm } });
  await setProgress("ready", 1, "Ready", true);
  return { ok: true, engine: engineState };
}

function installEngine(opts) {
  if (installPromise) return installPromise;
  installPromise = runInstall(opts || {})
    .catch(async (err) => {
      const message = String((err && err.message) || err);
      await setProgress("error", 0, message, true);
      return { ok: false, error: message };
    })
    .finally(() => {
      installPromise = null;
    });
  return installPromise;
}

async function deleteEngine() {
  await chrome.storage.local.remove("downloadedEngine");
  const engineState = {
    ...DEFAULT_ENGINE_STATE,
    installed: false,
    deleted: true,
    source: null,
    installedAt: 0,
    bytes: 0
  };
  await chrome.storage.local.set({ engineState });
  await setProgress("idle", 0, "Deleted", true);
  return { ok: true, engine: engineState };
}

async function getEngineFiles(opts) {
  const state = await readEngineState();
  if (!state.installed) return { error: "not-installed", deleted: !!state.deleted };
  const wantBytes = !!(opts && opts.bytes);
  if (state.source === "download") {
    const { downloadedEngine } = await chrome.storage.local.get("downloadedEngine");
    const js = downloadedEngine && downloadedEngine.js;
    const wasm = downloadedEngine && downloadedEngine.wasm;
    if (js && wasm && (js.byteLength > 0 || js.length > 0)) {
      return { mode: "download", jsB64: bufToB64(js), wasmB64: bufToB64(wasm) };
    }
  }
  const bundled = await verifyBundled(false);
  if (bundled && bundled.jsUrl && bundled.wasmUrl) {
    if (wantBytes && bundled.jsBuf && bundled.wasmBuf) {
      return { mode: "bundled", jsB64: bufToB64(bundled.jsBuf), wasmB64: bufToB64(bundled.wasmBuf) };
    }
    return { mode: "bundled", jsUrl: bundled.jsUrl, wasmUrl: bundled.wasmUrl };
  }
  return { error: "files-missing" };
}

function countPiecesFromFen(fen) {
  if (!fen) return 32;
  const board = String(fen).split(" ")[0] || "";
  return board.replace(/[^pnbrqkPNBRQK]/g, "").length;
}

function invertTbCategoryForMover(oppCat) {
  const c = String(oppCat || "").toLowerCase();
  if (c === "loss") return "win";
  if (c === "maybe-loss") return "maybe-win";
  if (c === "blessed-loss") return "cursed-win";
  if (c === "cursed-win") return "blessed-loss";
  if (c === "maybe-win") return "maybe-loss";
  if (c === "win") return "loss";
  return "draw";
}

async function queryCloudIntel(fen) {
  if (!fen) return { ok: false };
  const cached = cacheGet("intel:" + fen);
  if (cached) return { ok: true, ...cached };

  const pieces = countPiecesFromFen(fen);
  const out = { opening: null, bookMoves: [], tablebase: null };

  if (pieces <= 7) {
    try {
      const tbUrl =
        "https://tablebase.lichess.ovh/standard?fen=" + encodeURIComponent(fen);
      const res = await fetch(tbUrl, { credentials: "omit" });
      if (res.ok) {
        const tb = await res.json();
        const bestEntry = tb.moves && tb.moves[0] ? tb.moves[0] : null;
        out.tablebase = {
          source: "syzygy-7p",
          pieces,
          category: tb.category,
          dtz: tb.dtz,
          dtm: tb.dtm,
          checkmate: !!tb.checkmate,
          stalemate: !!tb.stalemate,
          insufficientMaterial: !!tb.insufficient_material,
          bestMove: bestEntry ? bestEntry.uci : null,
          bestSan: bestEntry ? bestEntry.san : null,
          topMoves: (tb.moves || []).slice(0, 5).map((m) => ({
            uci: m.uci,
            san: m.san,
            category: invertTbCategoryForMover(m.category),
            dtz: m.dtz != null ? -m.dtz : null,
            dtm: m.dtm != null ? -m.dtm : null,
            zeroing: !!m.zeroing
          }))
        };
      }
    } catch (e) {}
  } else {
    try {
      const expUrl =
        "https://explorer.lichess.ovh/masters?moves=5&topGames=0&fen=" +
        encodeURIComponent(fen);
      const res = await fetch(expUrl, { credentials: "omit" });
      if (res.ok) {
        const data = await res.json();
        if (data.opening && (data.opening.eco || data.opening.name)) {
          out.opening = { eco: data.opening.eco || "", name: data.opening.name || "" };
        }
        const total = (data.white || 0) + (data.draws || 0) + (data.black || 0);
        if (total > 0 && Array.isArray(data.moves)) {
          out.bookMoves = data.moves.slice(0, 4).map((m) => {
            const mt = (m.white || 0) + (m.draws || 0) + (m.black || 0);
            return {
              uci: m.uci,
              san: m.san,
              games: mt,
              whitePct: mt ? Math.round(((m.white || 0) / mt) * 100) : 0,
              drawPct: mt ? Math.round(((m.draws || 0) / mt) * 100) : 0,
              blackPct: mt ? Math.round(((m.black || 0) / mt) * 100) : 0
            };
          });
        }
      }
    } catch (e) {}
  }

  cacheSet("intel:" + fen, out);
  return { ok: true, ...out };
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.target === "offscreen") return false;

  if (msg && msg.target === "bg-relay") {
    if (msg.tabId != null) {
      chrome.tabs
        .sendMessage(msg.tabId, {
          source: "rookaxis-bg",
          event: msg.event,
          payload: msg.payload
        })
        .catch(() => {});
    }
    sendResponse({ ok: true });
    return false;
  }

  (async () => {
    try {
      const tabId = sender && sender.tab ? sender.tab.id : msg && msg.tabId != null ? msg.tabId : null;

      switch (msg && msg.type) {
        case "getStatus": {
          const [engine, settings, progress] = await Promise.all([
            readEngineState(),
            readSettings(),
            readProgress()
          ]);
          let offscreenInfo = null;
          try {
            offscreenInfo = await sendToOffscreen({ type: "ping" });
          } catch (e) {}
          sendResponse({
            engine,
            settings,
            progress,
            offscreen: offscreenInfo,
            extraMaiaPresets: EXTRA_MAIA_PRESETS,
            strategyPresets: STRATEGY_PRESETS
          });
          break;
        }

        case "applyStrategyPreset": {
          const preset = STRATEGY_PRESETS[msg.presetId];
          if (!preset) throw new Error("Unknown preset: " + msg.presetId);
          const settings = { ...(await readSettings()), ...preset };
          await chrome.storage.local.set({ settings });
          sendResponse({ ok: true, settings });
          break;
        }

        case "install": {
          const result = await installEngine({ reinstall: !!msg.reinstall });
          await ensureOffscreen();
          sendResponse(result);
          break;
        }

        case "delete": {
          sendResponse(await deleteEngine());
          break;
        }

        case "getEngineFiles": {
          sendResponse(await getEngineFiles(msg));
          break;
        }

        case "saveSettings": {
          const settings = { ...(await readSettings()), ...(msg.settings || {}) };
          await chrome.storage.local.set({ settings });
          sendResponse({ ok: true, settings });
          break;
        }

        case "resetSettings": {
          await chrome.storage.local.set({ settings: { ...DEFAULT_SETTINGS } });
          sendResponse({ ok: true, settings: { ...DEFAULT_SETTINGS } });
          break;
        }

        case "warmEngine": {
          const res = await sendToOffscreen({
            type: "warmEngine",
            engineMode: msg.engineMode,
            options: msg.options || {}
          });
          sendResponse(res);
          break;
        }

        case "engineSearch": {
          const res = await sendToOffscreen({
            type: "engineSearch",
            tabId,
            reqId: msg.reqId,
            engineMode: msg.engineMode,
            fen: msg.fen,
            multipv: msg.multipv,
            options: msg.options || {}
          });
          sendResponse(res);
          break;
        }

        case "getSearchResult": {
          const res = await sendToOffscreen({
            type: "getSearchResult",
            reqId: msg.reqId
          });
          sendResponse(res);
          break;
        }

        case "opponentPonder": {
          const res = await sendToOffscreen({
            type: "opponentPonder",
            fen: msg.fen,
            engineMode: msg.engineMode,
            options: msg.options || {}
          });
          sendResponse(res);
          break;
        }

        case "engineStop": {
          const res = await sendToOffscreen({ type: "engineStop" });
          sendResponse(res);
          break;
        }

        case "listLc0Weights": {
          const res = await sendToOffscreen({ type: "listLc0Weights" });
          sendResponse({ ...res, extraMaiaPresets: EXTRA_MAIA_PRESETS });
          break;
        }

        case "uploadLc0Weights": {
          const res = await sendToOffscreen({
            type: "uploadLc0Weights",
            id: msg.id,
            label: msg.label,
            b64: msg.b64
          });
          sendResponse(res);
          break;
        }

        case "downloadMaiaPreset": {
          const preset = EXTRA_MAIA_PRESETS[msg.presetId];
          if (!preset) throw new Error("Unknown Maia preset: " + msg.presetId);
          const res = await sendToOffscreen({
            type: "downloadLc0Weights",
            id: msg.presetId,
            label: preset.label,
            url: preset.url
          });
          sendResponse(res);
          break;
        }

        case "deleteLc0Weights": {
          const res = await sendToOffscreen({
            type: "deleteLc0Weights",
            id: msg.id
          });
          sendResponse(res);
          break;
        }

        case "queryCloudIntel": {
          const res = await queryCloudIntel(msg.fen);
          sendResponse(res);
          break;
        }

        case "getRlMemory": {
          const { rlMemory } = await chrome.storage.local.get("rlMemory");
          sendResponse({ ok: true, rlMemory: rlMemory || null });
          break;
        }

        case "saveRlMemory": {
          if (msg.rlMemory && typeof msg.rlMemory === "object") {
            await chrome.storage.local.set({ rlMemory: msg.rlMemory });
          }
          sendResponse({ ok: true });
          break;
        }

        case "resetRlMemory": {
          await chrome.storage.local.remove("rlMemory");
          sendResponse({ ok: true });
          break;
        }

        case "getGamification": {
          const { gamification } = await chrome.storage.local.get("gamification");
          sendResponse({ ok: true, gamification: gamification || null });
          break;
        }

        case "saveGamification": {
          if (msg.gamification && typeof msg.gamification === "object") {
            await chrome.storage.local.set({ gamification: msg.gamification });
          }
          sendResponse({ ok: true });
          break;
        }

        case "resetGamification": {
          await chrome.storage.local.remove("gamification");
          sendResponse({ ok: true });
          break;
        }

        case "probeLocalHub": {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 900);
          try {
            const hubRes = await fetch("http://127.0.0.1:8765/status", {
              signal: ctrl.signal,
              credentials: "omit"
            });
            clearTimeout(timer);
            if (hubRes.ok) {
              const data = await hubRes.json();
              sendResponse({ ok: true, online: true, hub: data });
            } else {
              sendResponse({ ok: true, online: false });
            }
          } catch (e) {
            clearTimeout(timer);
            sendResponse({ ok: true, online: false });
          }
          break;
        }

        default:
          sendResponse({ error: "unknown-message" });
      }
    } catch (err) {
      sendResponse({ ok: false, error: String((err && err.message) || err) });
    }
  })();
  return true;
});

// Seamless Live Tab Re-Injection on Extension Install / Reload (Zero "Extension context invalidated"!)
// Re-injects BOTH ISOLATED content scripts AND MAIN-world `page-hook.js` (`board.game.getFEN()`)!
if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onInstalled) {
  chrome.runtime.onInstalled.addListener(async () => {
    await readSettings().catch(() => {});
    await installEngine({ reinstall: false }).catch(() => {});
    if (!chrome.scripting || !chrome.tabs) return;
    try {
      const manifest = chrome.runtime.getManifest();
      const contentScripts = manifest.content_scripts || [];
      if (!contentScripts.length) return;
      const tabs = await chrome.tabs.query({
        url: ["https://www.chess.com/*", "https://chess.com/*", "https://lichess.org/*"]
      });
      for (const tab of tabs) {
        if (!tab.id) continue;
        for (const cs of contentScripts) {
          try {
            if (cs.css && cs.css.length) {
              await chrome.scripting.insertCSS({ target: { tabId: tab.id }, files: cs.css });
            }
            if (cs.js && cs.js.length) {
              const execOpts = { target: { tabId: tab.id }, files: cs.js };
              if (cs.world === "MAIN") execOpts.world = "MAIN";
              await chrome.scripting.executeScript(execOpts);
            }
          } catch (e) {}
        }
      }
    } catch (e) {}
  });
}
