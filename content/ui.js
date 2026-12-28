// ROOKAXIS v4.0 — Redesigned Native-Browser Clean UI
// Default: Compact Native Simple Mode Card (312px) — Hardware/WebGPU Pill, 1-Click Auto-Play Switch,
//          Hero Move + WDL Bar + Concise BN/EN AI Coach + 4 Quick Mode Pills.
// Expandable: 1-Click "Studio" Drawer (348px) — 3 Clean Tabs (`AI & GPU`, `Tree & TB`, `Style & Pace`).

globalThis.CM = globalThis.CM || {};

CM.ui = (function () {
  let els = {};
  let cb = {};
  let lastEngine = null;
  let lastProgress = null;
  let currentSettings = null;
  let customNetworks = [];
  let latestGamify = null;
  let activeBookVol = "all";
  let toastTimer = null;

  const ICONS = {
    cpu: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"></rect><rect x="9" y="9" width="6" height="6"></rect><line x1="9" y1="1" x2="9" y2="4"></line><line x1="15" y1="1" x2="15" y2="4"></line><line x1="9" y1="20" x2="9" y2="23"></line><line x1="15" y1="20" x2="15" y2="23"></line></svg>',
    tree: '<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline></svg>',
    passport: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path><circle cx="12" cy="10" r="3"></circle></svg>',
    sliders: '<svg viewBox="0 0 24 24" aria-hidden="true"><line x1="4" y1="21" x2="4" y2="14"></line><line x1="4" y1="10" x2="4" y2="3"></line><line x1="12" y1="21" x2="12" y2="12"></line><line x1="12" y1="8" x2="12" y2="3"></line><line x1="20" y1="21" x2="20" y2="16"></line><line x1="20" y1="12" x2="20" y2="3"></line></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>',
    eyeOff: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>',
    minus: '<svg viewBox="0 0 24 24" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"></line></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>',
    trophy: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"></path><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"></path><path d="M4 22h16"></path><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"></path><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"></path><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"></path></svg>',
    book: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path></svg>',
    bolt: '<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>',
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>',
    shield: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>',
    target: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><circle cx="12" cy="12" r="6"></circle><circle cx="12" cy="12" r="2"></circle></svg>',
    lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>'
  };

  function awardSvgForKey(iconKey) {
    if (iconKey === "book" || iconKey === "library") return ICONS.book;
    if (iconKey === "bolt" || iconKey === "flame" || iconKey === "spark") return ICONS.bolt;
    if (iconKey === "shield" || iconKey === "rook") return ICONS.shield;
    if (iconKey === "target" || iconKey === "crosshair" || iconKey === "compass") return ICONS.target;
    if (iconKey === "star" || iconKey === "diamond" || iconKey === "knight") return ICONS.star;
    return ICONS.trophy;
  }

  function html() {
    return (
      '<div id="cm-panel" data-cm-theme="graphite" data-cm-uimode="simple">' +
      // ================= NATIVE CHROME HEADER BAR =================
      '<div class="cm-head" id="cm-head">' +
      '<div class="cm-brand">' +
      '<span class="cm-dot" id="cm-dot"></span>' +
      '<svg class="cm-knight-mark" width="16" height="16" viewBox="0 0 64 64" fill="none" aria-hidden="true" style="flex:none;margin-right:2px"><polygon points="15,54 49,54 51,60 13,60" fill="#202C38"/><polygon points="15,34 25,15 36,6 37,13 47,16 54,25 49,30 39,25 44,48 21,48" fill="#F4F6F3"/><polygon points="19,33 27,18 25,33 32,46 27,46" fill="#B7E36A"/></svg>' +
      '<span class="cm-title">ROOKAXIS</span>' +
      '<span class="cm-badge-hw" id="cm-hw-badge" title="Active Hardware Compute Backend">WASM SIMD</span>' +
      '<span class="cm-badge-puz cm-hidden" id="cm-puz-badge" title="Puzzle Tactical Solver Active">PUZZLE</span>' +
      '<span class="cm-spinner cm-hidden" id="cm-think-spinner" role="status"><span class="cm-sr-only">Analyzing board position</span></span>' +
      "</div>" +
      '<div class="cm-head-actions">' +
      '<button class="cm-pill-btn" id="cm-auto-pill" type="button" title="Toggle Human Auto-Play">Auto</button>' +
      '<button class="cm-icon-btn" id="cm-play-once" type="button" title="Play Best Move Once (Alt+M)" aria-label="Play Best Move Once">' +
      ICONS.play +
      "</button>" +
      '<button class="cm-pill-btn" id="cm-studio-btn" type="button" title="Expand or close Pro Studio controls">' +
      ICONS.sliders +
      "<span>Studio</span></button>" +
      '<button class="cm-icon-btn" id="cm-stealth-btn" type="button" title="Stealth Hide HUD (Alt+C)" aria-label="Hide HUD">' +
      ICONS.eyeOff +
      "</button>" +
      '<button class="cm-icon-btn" id="cm-collapse" type="button" title="Collapse Panel" aria-label="Collapse Panel">' +
      ICONS.minus +
      "</button>" +
      "</div>" +
      "</div>" +
      // ================= ALWAYS-VISIBLE SIMPLE CORE =================
      '<div class="cm-core" id="cm-core">' +
      '<div class="cm-wait-track cm-hidden" id="cm-wait-track"><div class="cm-wait-fill" id="cm-wait-fill"></div></div>' +
      // Live Achievement / Opening Book Unlock Celebration Banner
      '<div class="cm-unlock-toast cm-hidden" id="cm-unlock-toast" role="status" aria-live="polite">' +
      '<span class="cm-toast-icon" id="cm-toast-icon">' +
      ICONS.trophy +
      "</span>" +
      '<div class="cm-toast-body">' +
      '<div class="cm-toast-title" id="cm-toast-title">Unlocked</div>' +
      '<div class="cm-toast-sub" id="cm-toast-sub">+35 XP</div>' +
      "</div>" +
      '<span class="cm-toast-xp" id="cm-toast-xp">+35 XP</span>' +
      "</div>" +
      // Clean Hero Card
      '<div class="cm-hero-card" id="cm-hero-card">' +
      '<div class="cm-hero-top">' +
      '<div class="cm-hero-left">' +
      '<span class="cm-hero-move" id="cm-hero-move">—</span>' +
      '<span class="cm-wave-tag" id="cm-wave-tag">Standby</span>' +
      "</div>" +
      '<span class="cm-hero-score" id="cm-hero-score">0.00</span>' +
      "</div>" +
      // Multi-Move Forced Combination / Puzzle Solution Sequencer Strip
      '<div class="cm-puzzle-strip cm-hidden" id="cm-puzzle-strip"></div>' +
      '<div class="cm-wdl-wrap" id="cm-wdl-wrap">' +
      '<div class="cm-wdl-bar">' +
      '<div class="cm-wdl-w" id="cm-wdl-w" style="width:50%"></div>' +
      '<div class="cm-wdl-d" id="cm-wdl-d" style="width:0%"></div>' +
      '<div class="cm-wdl-l" id="cm-wdl-l" style="width:50%"></div>' +
      "</div>" +
      '<div class="cm-wdl-meta">' +
      '<span id="cm-wdl-txt">W 50% · D 0% · L 50%</span>' +
      '<span id="cm-clk-summary">You --:--</span>' +
      "</div>" +
      "</div>" +
      // Concise AI Coach Strip (1-Click BN/EN Toggle)
      '<div class="cm-coach-strip" id="cm-explain-card">' +
      '<div class="cm-coach-top">' +
      '<div class="cm-consensus-row" id="cm-consensus-row"></div>' +
      '<button type="button" class="cm-lang-btn" id="cm-lang-btn" title="Switch Coach Language BN / EN (Alt+L)">BN</button>' +
      "</div>" +
      '<div class="cm-coach-text" id="cm-explain-text">Open a game on Chess.com or Lichess for instant &lt;15ms 1st-Think &amp; Tri-AI coaching.</div>' +
      "</div>" +
      "</div>" +
      // 4 Clean Quick-Mode Pills (Default: Unbeatable 3400+ Elo Zero-CPL GM Lock!)
      '<div class="cm-quick-modes" id="cm-quick-modes" role="group" aria-label="Quick Playing Modes">' +
      '<button type="button" class="cm-qmode-btn cm-active" data-qmode="unbeatable-gm" title="3400+ Elo Zero-Blunder Stockfish 19 NNUE Lock (0 CPL · Alt+U)">Unbeatable</button>' +
      '<button type="button" class="cm-qmode-btn" data-qmode="crazy-tal" title="Sound Brilliant Sacrifices (!!) + 2-Ply Venomous Traps (Alt+B)">Crazy Tal !!</button>' +
      '<button type="button" class="cm-qmode-btn" data-qmode="dynamic-elo" title="Auto-scales strength to Opponent Elo + Edge (Alt+D)">Dynamic Elo</button>' +
      '<button type="button" class="cm-qmode-btn" data-qmode="milli-reflex" title="Instant <1ms Ponder & Hyper-Bullet Reflex (Alt+R)">1ms Bullet</button>' +
      "</div>" +
      "</div>" +
      // ================= EXPANDABLE 4-TAB PRO STUDIO DRAWER =================
      '<div class="cm-studio cm-hidden" id="cm-studio">' +
      '<div class="cm-tabs" role="tablist">' +
      '<button class="cm-tab-btn cm-active" data-tab="ai" type="button" role="tab">' +
      ICONS.cpu +
      "Engine</button>" +
      '<button class="cm-tab-btn" data-tab="tree" type="button" role="tab">' +
      ICONS.tree +
      "Tactics</button>" +
      '<button class="cm-tab-btn" data-tab="passport" type="button" role="tab">' +
      ICONS.passport +
      "Passport</button>" +
      '<button class="cm-tab-btn" data-tab="style" type="button" role="tab">' +
      ICONS.sliders +
      "Style</button>" +
      "</div>" +
      '<div class="cm-studio-body" id="cm-studio-body">' +
      // ----------------- STUDIO TAB 1: AI & GPU -----------------
      '<div class="cm-pane cm-active" data-pane="ai">' +
      // Hardware & Multi-Engine Routing
      '<div class="cm-section">' +
      '<div class="cm-sec-title"><span>Compute &amp; Local PC GPU Hub</span><span id="cm-gpu-tag">WASM SIMD</span></div>' +
      '<div class="cm-kv-row"><span>Fast Kernel</span><strong id="cm-gpu-name">C/WASM SIMD + SF19 NNUE</strong></div>' +
      '<div class="cm-kv-row"><span>Local PC Hub</span><strong id="cm-hub-status">Standby (ws://127.0.0.1:8765)</strong></div>' +
      '<div class="cm-seg" id="cm-mode-seg">' +
      '<button type="button" class="cm-seg-btn cm-active" data-mode="tri" title="WebGPU MCTS + SF19 + Lc0/Maia">Tri-AI</button>' +
      '<button type="button" class="cm-seg-btn" data-mode="fusion" title="SF19 + Lc0 Consensus">Fusion</button>' +
      '<button type="button" class="cm-seg-btn" data-mode="lc0" title="Leela Chess Zero Neural">Lc0</button>' +
      '<button type="button" class="cm-seg-btn" data-mode="sf19" title="Stockfish 19 NNUE">SF19</button>' +
      '<button type="button" class="cm-seg-btn" data-mode="bridge" title="Local PC Native GPU Server">PC Hub</button>' +
      "</div>" +
      '<div class="cm-btn-row">' +
      '<input type="text" class="cm-input" id="cm-bridge-url" placeholder="ws://127.0.0.1:8765" style="flex:1">' +
      '<button type="button" class="cm-btn" id="cm-probe-hub"><span class="cm-spinner cm-hidden" id="cm-hub-spin" role="status"><span class="cm-sr-only">Checking Local Hub</span></span>Check Hub</button>' +
      "</div>" +
      "</div>" +
      // Dynamic Elo & Persistent Reinforcement Learning
      '<div class="cm-section">' +
      '<div class="cm-sec-title"><span>Dynamic Elo &amp; Persistent RL</span><span id="cm-elo-readout">Static GM</span></div>' +
      '<div class="cm-ctrl-row">' +
      '<span class="cm-ctrl-label">Auto Dynamic Elo</span>' +
      '<input type="checkbox" id="cm-dyn-elo" class="cm-chk">' +
      "</div>" +
      '<div class="cm-ctrl-row">' +
      '<span class="cm-ctrl-label" title="Target playing strength above opponent rating">Competitive Edge</span>' +
      '<div class="cm-range-wrap">' +
      '<input type="range" id="cm-elo-edge" min="40" max="300" step="10">' +
      '<span class="cm-val-tag" id="cm-elo-edge-val">+100</span>' +
      "</div>" +
      "</div>" +
      '<div class="cm-metrics-row">' +
      '<div class="cm-metric-box"><div class="cm-metric-val" id="cm-rl-ep">0</div><div class="cm-metric-lbl">RL Games</div></div>' +
      '<div class="cm-metric-box"><div class="cm-metric-val" id="cm-rl-wr">—</div><div class="cm-metric-lbl">Win Rate</div></div>' +
      '<div class="cm-metric-box"><div class="cm-metric-val" id="cm-rl-arm">GM</div><div class="cm-metric-lbl">Top Policy</div></div>' +
      "</div>" +
      '<div class="cm-btn-row">' +
      '<label class="cm-toggle-card" style="flex:1"><span>RL Self-Tuning</span><input type="checkbox" id="cm-rl-on"></label>' +
      '<button type="button" class="cm-btn" id="cm-rl-reset">Reset RL</button>' +
      "</div>" +
      "</div>" +
      // Neural Nets, Watchdog & Arbiter Tuning
      '<div class="cm-section">' +
      '<div class="cm-sec-title"><span>Neural Net, Depth &amp; Watchdog</span></div>' +
      '<div class="cm-ctrl-row">' +
      '<span class="cm-ctrl-label">Strategy Preset</span>' +
      '<select class="cm-select" id="cm-preset-sel">' +
      '<option value="unbeatable-gm">Unbeatable GM (3400+ · 0 CPL)</option>' +
      '<option value="point-max-gm">Point-Max GM (Human)</option>' +
      '<option value="crazy-tal-brilliance">Crazy Tal Brilliance (!!)</option>' +
      '<option value="dynamic-elo-match">Dynamic Elo Peer</option>' +
      '<option value="milli-hyper-reflex">1ms Hyper-Reflex</option>' +
      '<option value="bullet-demon">Bullet Demon (1+0)</option>' +
      '<option value="blitz-grinder">Blitz Grinder (3+0)</option>' +
      '<option value="positional-boa">Positional Boa (Lc0)</option>' +
      '<option value="sharp-attacker">Sharp Attacker</option>' +
      '<option value="maia-club-human">Maia Club Human</option>' +
      '<option value="custom">Custom</option>' +
      "</select>" +
      "</div>" +
      '<div class="cm-ctrl-row">' +
      '<span class="cm-ctrl-label">Lc0 / Maia Net</span>' +
      '<select class="cm-select" id="cm-lc0-net"></select>' +
      "</div>" +
      '<div class="cm-ctrl-row">' +
      '<span class="cm-ctrl-label">SF19 Base Depth</span>' +
      '<div class="cm-range-wrap">' +
      '<input type="range" id="cm-depth" min="6" max="22" step="1">' +
      '<span class="cm-val-tag" id="cm-depth-val">18</span>' +
      "</div>" +
      "</div>" +
      '<div class="cm-ctrl-row">' +
      '<span class="cm-ctrl-label" title="Hard ceiling so slow Lc0 searches never stall a game">Hard Watchdog</span>' +
      '<div class="cm-range-wrap">' +
      '<input type="range" id="cm-watchdog" min="300" max="3200" step="50">' +
      '<span class="cm-val-tag" id="cm-watchdog-val">1850ms</span>' +
      "</div>" +
      "</div>" +
      '<div class="cm-ctrl-row">' +
      '<span class="cm-ctrl-label">Brilliance Boost</span>' +
      '<div class="cm-range-wrap">' +
      '<input type="range" id="cm-brill-boost" min="0" max="1" step="0.05">' +
      '<span class="cm-val-tag" id="cm-brill-boost-val">72%</span>' +
      "</div>" +
      "</div>" +
      '<div class="cm-ctrl-row">' +
      '<span class="cm-ctrl-label">Blunder-Shield</span>' +
      '<div class="cm-range-wrap">' +
      '<input type="range" id="cm-shield-cp" min="0" max="80" step="2">' +
      '<span class="cm-val-tag" id="cm-shield-cp-val">24cp</span>' +
      "</div>" +
      "</div>" +
      '<div class="cm-ctrl-row">' +
      '<span class="cm-ctrl-label">Trap Risk Cap</span>' +
      '<div class="cm-range-wrap">' +
      '<input type="range" id="cm-trap-risk" min="15" max="150" step="5">' +
      '<span class="cm-val-tag" id="cm-trap-risk-val">90cp</span>' +
      "</div>" +
      "</div>" +
      '<div class="cm-toggles-grid">' +
      '<label class="cm-toggle-card"><span>Trap Hunter</span><input type="checkbox" id="cm-traphunter"></label>' +
      '<label class="cm-toggle-card"><span>&lt;1ms Ponder</span><input type="checkbox" id="cm-spec-ponder"></label>' +
      "</div>" +
      '<div class="cm-ctrl-row">' +
      '<span class="cm-ctrl-label">Extra Maia Net</span>' +
      '<div class="cm-btn-row">' +
      '<select class="cm-select" id="cm-maia-preset">' +
      '<option value="maia-1200">Maia 1200</option>' +
      '<option value="maia-1400">Maia 1400</option>' +
      '<option value="maia-1600">Maia 1600</option>' +
      '<option value="maia-1800">Maia 1800</option>' +
      '<option value="maia-2200">Maia 2200</option>' +
      "</select>" +
      '<button type="button" class="cm-btn" id="cm-dl-maia-btn"><span class="cm-spinner cm-hidden" id="cm-dl-spin" role="status"><span class="cm-sr-only">Downloading Maia</span></span>Get</button>' +
      "</div>" +
      "</div>" +
      '<div class="cm-btn-row">' +
      '<label class="cm-btn" id="cm-upload-lbl" style="flex:1">' +
      '<span class="cm-spinner cm-hidden" id="cm-up-spin" role="status"><span class="cm-sr-only">Uploading</span></span>' +
      "<span>Upload .pb.gz</span>" +
      '<input type="file" id="cm-lc0-file" accept=".gz,.pb" class="cm-hidden">' +
      "</label>" +
      '<button type="button" class="cm-btn" id="cm-del-net-btn" title="Delete selected custom network">Remove</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      // ----------------- STUDIO TAB 2: TACTICS (PUZZLES, TREE & TB) -----------------
      '<div class="cm-pane" data-pane="tree">' +
      '<div class="cm-opening-bar">' +
      '<span class="cm-eco-tag" id="cm-eco">A00</span>' +
      '<span class="cm-opening-name" id="cm-opening-name">Starting Position</span>' +
      '<span class="cm-tele-mini" id="cm-tele-left">Ready</span>' +
      "</div>" +
      '<div class="cm-metrics-row">' +
      '<div class="cm-metric-box"><div class="cm-metric-val" id="cm-puz-solved">0</div><div class="cm-metric-lbl">Puzzles</div></div>' +
      '<div class="cm-metric-box"><div class="cm-metric-val" id="cm-puz-streak">0</div><div class="cm-metric-lbl">Streak</div></div>' +
      '<div class="cm-metric-box"><div class="cm-metric-val" id="cm-puz-best">0</div><div class="cm-metric-lbl">Best Streak</div></div>' +
      "</div>" +
      // Softmax Candidate Probabilities & 1st-Think PUCT MCTS Tree
      '<div class="cm-section">' +
      '<div class="cm-sec-title"><span>Softmax Probabilities &amp; MCTS Tree</span><span id="cm-tele-right"></span></div>' +
      '<div class="cm-prob-list" id="cm-prob-list"></div>' +
      '<div class="cm-mcts-table" id="cm-mcts-list"></div>' +
      "</div>" +
      // Multi-PV Lines (3-5 Lines)
      '<div class="cm-section">' +
      '<div class="cm-sec-title"><span>Multi-PV Continuations</span><span>Hover / Click</span></div>' +
      '<div class="cm-pv-list" id="cm-pv-list"></div>' +
      "</div>" +
      // 7-Piece Syzygy Tablebase & Opening Book
      '<div class="cm-section" id="cm-tb-sec">' +
      '<div class="cm-sec-title"><span>7-Piece Syzygy TB &amp; Masters Book</span><span id="cm-tb-badge">Cloud</span></div>' +
      '<div class="cm-book-strip" id="cm-book-strip"><span class="cm-muted-note">Active in opening book or &le;7-piece endgames.</span></div>' +
      "</div>" +
      // Live Accuracy, Opponent Archetype & Eval Sparkline
      '<div class="cm-section">' +
      '<div class="cm-sec-title"><span>Game Accuracy &amp; Opponent</span><span id="cm-opp-arch">Balanced</span></div>' +
      '<div class="cm-metrics-row">' +
      '<div class="cm-metric-box"><div class="cm-metric-val" id="cm-rev-acc">—</div><div class="cm-metric-lbl">Accuracy</div></div>' +
      '<div class="cm-metric-box"><div class="cm-metric-val" id="cm-rev-cpl">—</div><div class="cm-metric-lbl">Avg CPL</div></div>' +
      '<div class="cm-metric-box"><div class="cm-metric-val" id="cm-opp-trap">55%</div><div class="cm-metric-lbl">Trap Bait</div></div>' +
      "</div>" +
      '<div id="cm-spark-host"></div>' +
      '<div class="cm-btn-row">' +
      '<button type="button" class="cm-btn" id="cm-copy-fen" style="flex:1">Copy FEN</button>' +
      '<button type="button" class="cm-btn" id="cm-copy-pgn" style="flex:1">Copy PGN</button>' +
      '<button type="button" class="cm-btn" id="cm-reset-rev">Clear</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      // ----------------- STUDIO TAB 3: PASSPORT (OPENING BOOKS & AWARDS) -----------------
      '<div class="cm-pane" data-pane="passport">' +
      '<div class="cm-section">' +
      '<div class="cm-sec-title"><span id="cm-rank-title">Club Tactician · Lv 1</span><span id="cm-xp-total">0 XP</span></div>' +
      '<div class="cm-xp-track"><div class="cm-xp-fill" id="cm-xp-fill" style="width:0%"></div></div>' +
      '<div class="cm-kv-row"><span id="cm-xp-next">0 / 100 XP to next rank</span><strong id="cm-pass-counts">0/26 Books · 0/16 Awards</strong></div>' +
      "</div>" +
      '<div class="cm-section">' +
      '<div class="cm-sec-title"><span>Opening Book Passport</span><span>Click to copy line</span></div>' +
      '<div class="cm-seg" id="cm-book-vol-seg">' +
      '<button type="button" class="cm-seg-btn cm-active" data-vol="all">All</button>' +
      '<button type="button" class="cm-seg-btn" data-vol="e4">1.e4</button>' +
      '<button type="button" class="cm-seg-btn" data-vol="semi">Semi</button>' +
      '<button type="button" class="cm-seg-btn" data-vol="d4">1.d4</button>' +
      '<button type="button" class="cm-seg-btn" data-vol="flank">Flank</button>' +
      "</div>" +
      '<div class="cm-passport-books" id="cm-passport-books"></div>' +
      "</div>" +
      '<div class="cm-section">' +
      '<div class="cm-sec-title"><span>Unlockable Mastery Awards</span><span id="cm-awards-badge">0 / 16</span></div>' +
      '<div class="cm-awards-grid" id="cm-awards-grid"></div>' +
      '<div class="cm-btn-row">' +
      '<button type="button" class="cm-btn" id="cm-reset-gamify" style="width:100%">Reset Passport &amp; Awards</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      // ----------------- STUDIO TAB 4: STYLE & PACE -----------------
      '<div class="cm-pane" data-pane="style">' +
      '<div class="cm-section">' +
      '<div class="cm-sec-title"><span>Native Overlays &amp; Theme</span></div>' +
      '<div class="cm-toggles-grid">' +
      '<label class="cm-toggle-card"><span>Best Arrows</span><input type="checkbox" id="cm-enabled"></label>' +
      '<label class="cm-toggle-card"><span>Eval Bar</span><input type="checkbox" id="cm-showevalbar"></label>' +
      '<label class="cm-toggle-card"><span>Threat Radar</span><input type="checkbox" id="cm-showthreat"></label>' +
      '<label class="cm-toggle-card"><span>Both Turns</span><input type="checkbox" id="cm-oppturn"></label>' +
      '<label class="cm-toggle-card"><span>Cloud Book/TB</span><input type="checkbox" id="cm-cloudintel"></label>' +
      '<label class="cm-toggle-card"><span>Sound Chime</span><input type="checkbox" id="cm-sound"></label>' +
      "</div>" +
      '<div class="cm-ctrl-row">' +
      '<span class="cm-ctrl-label">Theme</span>' +
      '<select class="cm-select" id="cm-theme">' +
      '<option value="graphite">Cinematic Graphite</option>' +
      '<option value="emerald">Emerald Grandmaster</option>' +
      '<option value="amber">Leela Neural Amber</option>' +
      '<option value="arctic">Arctic High-Contrast</option>' +
      '<option value="stealth">Stealth Ghost Glass</option>' +
      "</select>" +
      "</div>" +
      '<div class="cm-ctrl-row">' +
      '<span class="cm-ctrl-label">HUD Opacity</span>' +
      '<div class="cm-range-wrap">' +
      '<input type="range" id="cm-hud-opacity" min="0.4" max="1" step="0.05">' +
      '<span class="cm-val-tag" id="cm-hud-opacity-val">96%</span>' +
      "</div>" +
      "</div>" +
      '<div class="cm-ctrl-row">' +
      '<span class="cm-ctrl-label">Play Color</span>' +
      '<select class="cm-select" id="cm-color">' +
      '<option value="auto">Auto-Detect</option>' +
      '<option value="w">Force White</option>' +
      '<option value="b">Force Black</option>' +
      "</select>" +
      "</div>" +
      '<div class="cm-ctrl-row">' +
      '<span class="cm-ctrl-label">Multi-PV Arrows</span>' +
      '<select class="cm-select" id="cm-arrows">' +
      '<option value="1">1 Line</option>' +
      '<option value="2">2 Lines</option>' +
      '<option value="3">3 Lines</option>' +
      '<option value="4">4 Lines</option>' +
      '<option value="5">5 Lines</option>' +
      "</select>" +
      "</div>" +
      '<div class="cm-ctrl-row">' +
      '<span class="cm-ctrl-label">Arrow Style</span>' +
      '<select class="cm-select" id="cm-arrow-style">' +
      '<option value="curved">Curved Knight</option>' +
      '<option value="classic">Classic Tapered</option>' +
      '<option value="neon">Neon Luminous</option>' +
      '<option value="minimal">Minimal Vector</option>' +
      "</select>" +
      "</div>" +
      '<div class="cm-ctrl-row">' +
      '<span class="cm-ctrl-label">Eval Bar Side</span>' +
      '<select class="cm-select" id="cm-eval-side">' +
      '<option value="left">Left of Board</option>' +
      '<option value="right">Right of Board</option>' +
      "</select>" +
      "</div>" +
      '<div class="cm-color-grid">' +
      '<label class="cm-color-cell"><input type="color" id="cm-col-1"><span>#1</span></label>' +
      '<label class="cm-color-cell"><input type="color" id="cm-col-2"><span>#2</span></label>' +
      '<label class="cm-color-cell"><input type="color" id="cm-col-3"><span>#3+</span></label>' +
      '<label class="cm-color-cell"><input type="color" id="cm-col-lc0"><span>Lc0</span></label>' +
      '<label class="cm-color-cell"><input type="color" id="cm-col-thr"><span>Threat</span></label>' +
      "</div>" +
      "</div>" +
      // Human Clock Pacing & Kinematics
      '<div class="cm-section">' +
      '<div class="cm-sec-title"><span>Human Clock Pacing &amp; Physics</span></div>' +
      '<div class="cm-ctrl-row">' +
      '<span class="cm-ctrl-label">Pace Multiplier</span>' +
      '<div class="cm-range-wrap">' +
      '<input type="range" id="cm-pace-mult" min="0.35" max="2.0" step="0.05">' +
      '<span class="cm-val-tag" id="cm-pace-mult-val">0.95x</span>' +
      "</div>" +
      "</div>" +
      '<div class="cm-ctrl-row">' +
      '<span class="cm-ctrl-label">Min Think</span>' +
      '<div class="cm-range-wrap">' +
      '<input type="range" id="cm-am-min" min="40" max="2200" step="40">' +
      '<span class="cm-val-tag" id="cm-am-min-val">350ms</span>' +
      "</div>" +
      "</div>" +
      '<div class="cm-ctrl-row">' +
      '<span class="cm-ctrl-label">Max Think</span>' +
      '<div class="cm-range-wrap">' +
      '<input type="range" id="cm-am-max" min="160" max="4800" step="100">' +
      '<span class="cm-val-tag" id="cm-am-max-val">1750ms</span>' +
      "</div>" +
      "</div>" +
      '<div class="cm-ctrl-row">' +
      '<span class="cm-ctrl-label">Panic Overdrive</span>' +
      '<div class="cm-range-wrap">' +
      '<input type="range" id="cm-panic-sec" min="4" max="20" step="1">' +
      '<span class="cm-val-tag" id="cm-panic-sec-val">&lt;8s</span>' +
      "</div>" +
      "</div>" +
      '<div class="cm-ctrl-row">' +
      '<span class="cm-ctrl-label">Pointer Style</span>' +
      '<select class="cm-select" id="cm-inter-mode">' +
      '<option value="naturalMix">Natural Bezier + 2-Click Mix</option>' +
      '<option value="bezierDrag">Smooth Bezier Wrist Drag</option>' +
      '<option value="humanTwoClick">Human Two-Click Glide</option>' +
      "</select>" +
      "</div>" +
      '<div class="cm-btn-row">' +
      '<button type="button" class="cm-btn" id="cm-reset-pos" style="flex:1">Reset HUD Pos</button>' +
      '<button type="button" class="cm-btn" id="cm-reset-all">Factory Defaults</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      // ================= COMPACT FOOTER =================
      '<div class="cm-footer">' +
      '<span class="cm-status-text" id="cm-status">Ready</span>' +
      '<span class="cm-hotkey-hint" title="Alt+C Hide | Alt+R 1ms | Alt+B Tal | Alt+D DynElo | Alt+M Move">Alt+C/R/B/D/M</span>' +
      "</div>" +
      "</div>"
    );
  }

  function setDot(color) {
    if (!els.dot) return;
    els.dot.className = "cm-dot" + (color ? " cm-dot-" + color : "");
  }

  function setThinking(on) {
    if (els.thinkSpinner) els.thinkSpinner.classList.toggle("cm-hidden", !on);
    if (on) setDot("blue");
    else refreshDot();
  }

  function refreshDot() {
    const engine = lastEngine;
    const progress = lastProgress;
    if (progress && (progress.state === "downloading" || progress.state === "installing")) {
      setDot("blue");
    } else if (progress && progress.state === "error") {
      setDot("red");
    } else if (engine && engine.installed) {
      setDot("green");
    } else {
      setDot("gray");
    }
  }

  function populateNetworkSelect(selectedId) {
    if (!els.lc0Net) return;
    const opts = [
      { id: "maia-1900", label: "Maia 1900 (Master · 1.3 MB)" },
      { id: "maia-1500", label: "Maia 1500 (Club · 1.3 MB)" },
      { id: "maia-1100", label: "Maia 1100 (Casual · 1.3 MB)" },
      { id: "embedded", label: "Lc0 T1-256x10 (GM · 37 MB)" }
    ];
    for (const c of customNetworks) {
      if (!opts.some((o) => o.id === c.id)) {
        opts.push({ id: c.id, label: (c.label || c.id) + " (Custom)" });
      }
    }
    els.lc0Net.innerHTML = opts
      .map((o) => '<option value="' + o.id.replace(/"/g, "&quot;") + '">' + o.label + "</option>")
      .join("");
    if (selectedId && opts.some((o) => o.id === selectedId)) {
      els.lc0Net.value = selectedId;
    }
  }

  function setNetworksList(customList) {
    customNetworks = Array.isArray(customList) ? customList : [];
    populateNetworkSelect(currentSettings ? currentSettings.lc0Network : "maia-1900");
  }

  function switchStudioTab(tabId, persist) {
    if (!els.panel) return;
    const valid = ["ai", "tree", "passport", "style"].indexOf(tabId) !== -1 ? tabId : "ai";
    els.panel.querySelectorAll(".cm-tab-btn").forEach((b) => {
      b.classList.toggle("cm-active", b.getAttribute("data-tab") === valid);
    });
    els.panel.querySelectorAll(".cm-pane").forEach((p) => {
      p.classList.toggle("cm-active", p.getAttribute("data-pane") === valid);
    });
    if (persist && cb.onSaveSettings) cb.onSaveSettings({ studioTab: valid });
  }

  function applyPosition(pos) {
    if (!els.panel) return;
    if (pos && typeof pos.x === "number" && typeof pos.y === "number") {
      const maxX = Math.max(8, window.innerWidth - 90);
      const maxY = Math.max(8, window.innerHeight - 50);
      els.panel.style.left = Math.max(4, Math.min(maxX, pos.x)) + "px";
      els.panel.style.top = Math.max(4, Math.min(maxY, pos.y)) + "px";
      els.panel.style.bottom = "auto";
    } else {
      els.panel.style.left = "14px";
      els.panel.style.bottom = "14px";
      els.panel.style.top = "auto";
    }
  }

  function setHardwareBadgeText(text) {
    if (els.hwBadge && text) els.hwBadge.textContent = text;
  }

  function setHardwareStatus(gpuInfo, localHub) {
    if (localHub && localHub.online) {
      const gpuName =
        localHub.gpu && localHub.gpu.detected ? localHub.gpu.name : "Multi-Thread PC Hub";
      if (els.hubStatus) {
        els.hubStatus.textContent =
          "ONLINE · " +
          gpuName +
          (localHub.gpu && localHub.gpu.vramTotalMb ? " (" + localHub.gpu.vramTotalMb + " MB)" : "");
      }
      if (currentSettings && currentSettings.engineMode === "bridge") {
        setHardwareBadgeText("PC GPU Hub");
      }
    } else if (els.hubStatus) {
      els.hubStatus.textContent = "Offline (optional: node tools/local-engine-server.js)";
    }

    if (gpuInfo) {
      if (els.gpuName) els.gpuName.textContent = gpuInfo.adapterName || gpuInfo.shortBadge || "WASM SIMD";
      if (els.gpuTag) els.gpuTag.textContent = gpuInfo.available ? "WebGPU Active" : "WASM SIMD";
      if (!(currentSettings && currentSettings.engineMode === "bridge" && localHub && localHub.online)) {
        setHardwareBadgeText(gpuInfo.shortBadge || "WASM SIMD");
      }
    }
  }

  function setDynamicEloStatus(dyn) {
    if (!dyn || !els.eloReadout) return;
    if (dyn.enabled) {
      const oppStr = dyn.oppDomElo ? "Opp " + dyn.oppDomElo : "~" + dyn.estimatedOppElo;
      els.eloReadout.textContent = oppStr + " -> " + dyn.targetElo + " Elo";
    } else {
      els.eloReadout.textContent = dyn.oppDomElo ? "Opp " + dyn.oppDomElo + " (Max)" : "Max Strength";
    }
  }

  function setRlStatus(rlSum) {
    if (!rlSum || !els.rlEp) return;
    els.rlEp.textContent = String(rlSum.episodes || 0);
    els.rlWr.textContent = rlSum.winRatePct != null ? rlSum.winRatePct + "%" : "—";
    const armMap = {
      "unbeatable-gm": "UNB",
      "human-gm": "GM",
      "crazy-tal": "TAL",
      "dynamic-elo": "ELO",
      "milli-reflex": "1MS"
    };
    els.rlArm.textContent = armMap[rlSum.bestArm] || "UNB";
  }

  function setPuzzleModeBadge(active) {
    if (els.puzBadge) els.puzBadge.classList.toggle("cm-hidden", !active);
  }

  function showUnlockToast(ev) {
    if (!ev || !els.unlockToast) return;
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    if (els.toastIcon) {
      els.toastIcon.innerHTML = ev.kind === "book" || ev.kind === "book-tier" ? ICONS.book : awardSvgForKey(ev.icon);
    }
    if (els.toastTitle) els.toastTitle.textContent = ev.title || "Achievement Unlocked";
    if (els.toastSub) els.toastSub.textContent = ev.subtitle || "";
    if (els.toastXp) els.toastXp.textContent = "+" + (ev.xp || 25) + " XP";
    els.unlockToast.classList.remove("cm-hidden");
    toastTimer = setTimeout(() => {
      toastTimer = null;
      if (els.unlockToast) els.unlockToast.classList.add("cm-hidden");
    }, 4300);
  }

  function renderPassportBooks() {
    if (!els.passportBooks || !latestGamify || !Array.isArray(latestGamify.books)) return;
    const filtered =
      activeBookVol === "all"
        ? latestGamify.books
        : latestGamify.books.filter((b) => b.vol === activeBookVol);
    els.passportBooks.innerHTML = filtered
      .map((b) => {
        const cls = "cm-pbook-row cm-pbook-" + b.tier;
        const badgeTxt = b.unlocked ? b.tierLabel + " · " + b.count + "x" : "Locked";
        return (
          '<button type="button" class="' +
          cls +
          '" data-line="' +
          b.line.replace(/"/g, "") +
          '" title="' +
          b.eco +
          " " +
          b.name +
          " — " +
          b.line +
          ' (Click to copy study line)">' +
          '<span class="cm-pbook-eco">' +
          b.eco +
          "</span>" +
          '<span class="cm-pbook-info">' +
          '<strong class="cm-pbook-name">' +
          b.name +
          "</strong>" +
          '<small class="cm-pbook-line">' +
          b.line +
          "</small>" +
          "</span>" +
          '<span class="cm-pbook-tier">' +
          badgeTxt +
          "</span>" +
          "</button>"
        );
      })
      .join("");
  }

  function setGamificationStatus(snap) {
    if (!snap) return;
    latestGamify = snap;
    if (els.puzSolved) els.puzSolved.textContent = String(snap.puzzlesSolved || 0);
    if (els.puzStreak) els.puzStreak.textContent = String(snap.puzzleStreak || 0);
    if (els.puzBest) els.puzBest.textContent = String(snap.bestPuzzleStreak || 0);

    if (els.rankTitle) els.rankTitle.textContent = snap.rankTitle + " · Lv " + snap.level;
    if (els.xpTotal) els.xpTotal.textContent = snap.totalXp + " XP";
    if (els.xpFill) els.xpFill.style.width = snap.progressPct + "%";
    if (els.xpNext) {
      els.xpNext.textContent = snap.xpInLevel + " / " + snap.xpForNext + " XP to Lv " + (snap.level + 1);
    }
    if (els.passCounts) {
      els.passCounts.textContent =
        snap.booksUnlocked + "/" + snap.booksTotal + " Books · " + snap.awardsUnlocked + "/" + snap.awardsTotal + " Awards";
    }
    if (els.awardsBadge) {
      els.awardsBadge.textContent = snap.awardsUnlocked + " / " + snap.awardsTotal;
    }

    renderPassportBooks();

    if (els.awardsGrid && Array.isArray(snap.awards)) {
      els.awardsGrid.innerHTML = snap.awards
        .map((a) => {
          const cls = a.unlocked ? "cm-award-card cm-award-unlocked" : "cm-award-card cm-award-locked";
          return (
            '<div class="' +
            cls +
            '" title="' +
            a.desc.replace(/"/g, "") +
            " (+" +
            a.xp +
            ' XP)">' +
            '<span class="cm-award-ico">' +
            (a.unlocked ? awardSvgForKey(a.icon) : ICONS.lock) +
            "</span>" +
            '<div class="cm-award-meta">' +
            '<strong class="cm-award-title">' +
            a.title +
            "</strong>" +
            '<span class="cm-award-xp">' +
            (a.unlocked ? "Unlocked · +" + a.xp + " XP" : "+" + a.xp + " XP") +
            "</span>" +
            "</div>" +
            "</div>"
          );
        })
        .join("");
    }
  }

  function setClockTelemetry(info) {
    if (!els.clkSummary || !info) return;
    const myStr = info.myFormatted || "--:--";
    const oppStr = info.oppFormatted && info.oppFormatted !== "--:--" ? " / " + info.oppFormatted : "";
    els.clkSummary.textContent = "You " + myStr + oppStr;
  }

  function setWaitProgress(pct, active) {
    if (!els.waitTrack || !els.waitFill) return;
    if (!active) {
      els.waitTrack.classList.add("cm-hidden");
      els.waitFill.style.width = "0%";
      return;
    }
    els.waitTrack.classList.remove("cm-hidden");
    els.waitFill.style.width = Math.max(0, Math.min(100, Math.round(pct))) + "%";
  }

  function setOpponentProfile(prof) {
    if (!els.oppArch || !prof) return;
    els.oppArch.textContent = prof.archetype || "Balanced";
    if (els.oppTrap) els.oppTrap.textContent = (prof.trapSusceptibility || 55) + "%";
  }

  function renderExplanation(exp) {
    if (!els.explainCard || !exp) return;
    els.explainText.textContent = exp.narrative || "";

    if (Array.isArray(exp.probBars) && els.probList) {
      els.probList.innerHTML = exp.probBars
        .map((b) => {
          const fillCls = b.isBrilliant
            ? "cm-prob-fill cm-prob-brill"
            : b.isVenomousTrap
            ? "cm-prob-fill cm-prob-trap"
            : "cm-prob-fill";
          const suffix = b.isBrilliant ? "!!" : b.isVenomousTrap ? "!?" : "";
          return (
            '<div class="cm-prob-row" data-uci="' +
            (b.uci || "") +
            '" title="Click to play ' +
            b.san +
            " (" +
            b.badge +
            ')">' +
            '<span class="cm-prob-san">' +
            b.san +
            suffix +
            "</span>" +
            '<div class="cm-prob-track"><div class="' +
            fillCls +
            '" style="width:' +
            Math.max(3, Math.min(100, b.probPct)) +
            '%"></div></div>' +
            '<span class="cm-prob-pct">' +
            b.probPct +
            "%</span>" +
            "</div>"
          );
        })
        .join("");
    }
  }

  function setOpening(eco, name) {
    if (els.eco) els.eco.textContent = eco || "A00";
    if (els.openingName) els.openingName.textContent = name || "Chess Position";
  }

  function setBookMoves(bookMoves, tablebase) {
    if (!els.bookStrip) return;
    if (tablebase && tablebase.category) {
      const cat = String(tablebase.category).toUpperCase();
      const dtz = tablebase.dtz != null ? " · DTZ " + tablebase.dtz : "";
      if (els.tbBadge) els.tbBadge.textContent = cat + dtz;
      const rows = Array.isArray(tablebase.topMoves) ? tablebase.topMoves : [];
      if (rows.length) {
        els.bookStrip.innerHTML = rows
          .map((m) => {
            const c = String(m.category || "").toUpperCase();
            const d = m.dtz != null ? " DTZ " + Math.abs(m.dtz) : "";
            return (
              '<button type="button" class="cm-book-chip" data-uci="' +
              (m.uci || "") +
              '" title="7-Piece Syzygy Tablebase Move (Click to play)">' +
              (m.san || m.uci) +
              " · " +
              c +
              d +
              "</button>"
            );
          })
          .join("");
        return;
      }
      els.bookStrip.innerHTML =
        '<span class="cm-pill cm-pill-lock">Syzygy 7-Piece TB: ' +
        cat +
        dtz +
        (tablebase.bestSan ? " · Best " + tablebase.bestSan : "") +
        "</span>";
      return;
    }

    if (els.tbBadge) els.tbBadge.textContent = bookMoves && bookMoves.length ? "Masters Book" : "Standby";
    if (!bookMoves || !bookMoves.length) {
      els.bookStrip.innerHTML =
        '<span class="cm-muted-note">Active in opening theory or &le;7-piece Syzygy endgames.</span>';
      return;
    }
    els.bookStrip.innerHTML = bookMoves
      .map(
        (m) =>
          '<button type="button" class="cm-book-chip" data-uci="' +
          m.uci +
          '" title="Master games: ' +
          m.games +
          " (W " +
          m.whitePct +
          "% / D " +
          m.drawPct +
          "% / B " +
          m.blackPct +
          '%)">' +
          m.san +
          " · " +
          m.whitePct +
          "%</button>"
      )
      .join("");
  }

  function renderAnalysisView(view) {
    if (!els.heroMove || !view) return;
    const suffix = view.isBrilliant ? "!!" : view.isVenomousTrap ? "!?" : "";
    els.heroMove.textContent = (view.bestSan || "—") + suffix;
    els.heroScore.textContent = view.scoreText || "0.00";
    els.heroCard.classList.toggle("cm-hero-brilliant", !!view.isBrilliant);
    els.heroCard.classList.toggle("cm-hero-trap", !!(!view.isBrilliant && view.isVenomousTrap));
    setPuzzleModeBadge(!!view.isPuzzle);

    // Render Multi-Move Forced Combination / Puzzle Solution Strip!
    if (els.puzzleStrip) {
      if (Array.isArray(view.puzzleSteps) && view.puzzleSteps.length > 0) {
        els.puzzleStrip.classList.remove("cm-hidden");
        els.puzzleStrip.innerHTML =
          '<span class="cm-puz-lbl">' +
          (view.isPuzzle ? "SOLUTION" : "FORCED") +
          "</span>" +
          view.puzzleSteps
            .map((step) => {
              const promoTag = step.isUnderpromo ? ' <em class="cm-promo-tag">=' + step.promo + "!</em>" : "";
              if (step.isSolver) {
                return (
                  '<button type="button" class="cm-puz-step cm-puz-ours' +
                  (step.isCheckmate ? " cm-puz-mate" : "") +
                  '" data-uci="' +
                  step.uci +
                  '" title="Click to execute move #' +
                  step.stepNum +
                  ": " +
                  step.san +
                  '">' +
                  "#" +
                  step.stepNum +
                  " " +
                  step.san +
                  promoTag +
                  "</button>"
                );
              }
              return '<span class="cm-puz-step cm-puz-opp">' + step.san + "</span>";
            })
            .join('<span class="cm-puz-arr">&rarr;</span>');
      } else {
        els.puzzleStrip.classList.add("cm-hidden");
        els.puzzleStrip.innerHTML = "";
      }
    }

    // Wave / Latency Indicator Pill next to Hero Move
    if (els.waveTag) {
      if (view.cacheHit) {
        els.waveTag.textContent = "Ponder " + (view.latencyMs || 0.4) + "ms";
      } else if (view.wave === 1 && !view.isFinal) {
        els.waveTag.textContent = "1st-Think " + Math.round(view.latencyMs || 9) + "ms";
      } else if (view.isFinal && view.latencyMs != null) {
        els.waveTag.textContent =
          (view.mode === "tri" ? "Tri-AI " : String(view.mode || "AI").toUpperCase() + " ") +
          Math.round(view.latencyMs) +
          "ms";
      } else {
        els.waveTag.textContent = view.telemetryLeft || "Analyzing…";
      }
    }

    const pills = [];
    if (view.isBrilliant) {
      pills.push('<span class="cm-pill cm-pill-brilliant">BRILLIANT !!</span>');
    } else if (view.isVenomousTrap) {
      pills.push('<span class="cm-pill cm-pill-lc0">' + (view.arbiterReason || "VENOM TRAP") + "</span>");
    } else if (view.arbiterReason) {
      pills.push('<span class="cm-pill cm-pill-gold">' + view.arbiterReason + "</span>");
    }
    if (view.humanFitPct != null) {
      pills.push('<span class="cm-pill">Human ' + view.humanFitPct + "%</span>");
    }
    if (view.threatSan) {
      pills.push('<span class="cm-pill cm-pill-threat">Reply ' + view.threatSan + "</span>");
    }
    els.consensusRow.innerHTML = pills.join("");

    if (view.wdl && els.wdlWrap) {
      const total = Math.max(1, view.wdl.w + view.wdl.d + view.wdl.l);
      const wPct = Math.round((view.wdl.w / total) * 100);
      const dPct = Math.round((view.wdl.d / total) * 100);
      const lPct = Math.max(0, 100 - wPct - dPct);
      els.wdlW.style.width = wPct + "%";
      els.wdlD.style.width = dPct + "%";
      els.wdlL.style.width = lPct + "%";
      els.wdlTxt.textContent = "W " + wPct + "% · D " + dPct + "% · L " + lPct + "%";
    }

    if (els.teleLeft) els.teleLeft.textContent = view.telemetryLeft || "Ready";
    if (els.teleRight) els.teleRight.textContent = view.telemetryRight || "";

    // Render 1st-Think PUCT MCTS Tree Table in Studio -> Tree & TB tab
    if (Array.isArray(view.mctsTree) && view.mctsTree.length && els.mctsList) {
      els.mctsList.innerHTML =
        '<div class="cm-mcts-hdr"><span>1st-Think Node</span><span>Visits</span><span>Win</span><span>Prior</span></div>' +
        view.mctsTree
          .slice(0, 4)
          .map(
            (n) =>
              '<div class="cm-mcts-row" data-uci="' +
              (n.uci || "") +
              '" title="Click to play MCTS node ' +
              (n.san || n.uci) +
              '">' +
              '<strong class="cm-mcts-san">' +
              (n.san || n.uci) +
              "</strong>" +
              "<span>" +
              n.visits +
              " (" +
              n.visitPct +
              "%)</span>" +
              "<span>" +
              n.winPct +
              "%</span>" +
              "<span>P " +
              n.priorPct +
              "%</span>" +
              "</div>"
          )
          .join("");
    }

    if (Array.isArray(view.pvRows) && els.pvList) {
      els.pvList.innerHTML = view.pvRows
        .map(
          (r) =>
            '<div class="cm-pv-item" data-uci="' +
            (r.firstUci || "") +
            '" data-chain="' +
            (r.uciChain || "").replace(/"/g, "") +
            '" title="Hover to preview continuation on board · Click to play">' +
            '<span class="cm-pv-rank">#' +
            r.rank +
            "</span>" +
            '<span class="cm-pv-score">' +
            r.scoreText +
            "</span>" +
            '<span class="cm-pv-moves">' +
            r.sanLine +
            "</span>" +
            "</div>"
        )
        .join("");
    }
  }

  function updateReview(summary) {
    if (!els.revAcc || !summary) return;
    els.revAcc.textContent = summary.accuracy != null ? summary.accuracy + "%" : "—";
    els.revCpl.textContent = summary.avgCpl != null ? String(summary.avgCpl) : "—";
    if (CM.intel && CM.intel.renderSparklineSvg && els.sparkHost) {
      els.sparkHost.innerHTML = CM.intel.renderSparklineSvg(summary.points || []);
    }
  }

  function resolveQuickModeHighlight(s) {
    if (!els.quickModes) return;
    let active = "";
    if (s.milliReflexMode) active = "milli-reflex";
    else if (s.dynamicElo) active = "dynamic-elo";
    else if (s.strategyPreset === "crazy-tal-brilliance") active = "crazy-tal";
    else if (
      s.strictUnbeatable ||
      s.strategyPreset === "unbeatable-gm" ||
      Number(s.blunderShieldCp) === 0
    ) {
      active = "unbeatable-gm";
    }

    els.quickModes.querySelectorAll(".cm-qmode-btn").forEach((btn) => {
      btn.classList.toggle("cm-active", btn.getAttribute("data-qmode") === active);
    });
  }

  function applySettings(s) {
    if (!s || !els.panel) return;
    currentSettings = s;

    const isStudio = s.uiMode === "studio";
    els.panel.setAttribute("data-cm-theme", s.theme || "graphite");
    els.panel.setAttribute("data-cm-uimode", isStudio ? "studio" : "simple");
    els.panel.style.opacity = String(s.hudOpacity != null ? s.hudOpacity : 0.96);
    els.panel.classList.toggle("cm-hidden", !!s.hiddenStealth);
    els.panel.classList.toggle("cm-collapsed", !!s.collapsed);
    els.collapse.innerHTML = s.collapsed ? ICONS.plus : ICONS.minus;
    els.studio.classList.toggle("cm-hidden", !isStudio || !!s.collapsed);
    els.studioBtn.classList.toggle("cm-on", isStudio);
    els.autoPill.classList.toggle("cm-on", !!s.autoMove);
    els.autoPill.textContent = s.autoMove ? "Auto ON" : "Auto";
    applyPosition(s.hudPos);

    if (els.langBtn) els.langBtn.textContent = (s.explainLang || "bn").toUpperCase();
    resolveQuickModeHighlight(s);
    switchStudioTab(s.studioTab || "ai", false);

    const mode = s.engineMode || "tri";
    if (els.modeSeg) {
      els.modeSeg.querySelectorAll(".cm-seg-btn").forEach((b) => {
        b.classList.toggle("cm-active", b.getAttribute("data-mode") === mode);
      });
    }

    els.bridgeUrl.value = s.bridgeUrl || "ws://127.0.0.1:8765";
    els.dynElo.checked = !!s.dynamicElo;
    const edge = Number(s.dynamicEloEdge != null ? s.dynamicEloEdge : 100);
    els.eloEdge.value = String(edge);
    els.eloEdgeVal.textContent = "+" + edge;
    els.rlOn.checked = s.rlEnabled !== false;

    els.presetSel.value = s.strategyPreset || "unbeatable-gm";
    if (!els.presetSel.value) els.presetSel.value = "custom";
    populateNetworkSelect(s.lc0Network || "maia-1900");

    const d = Number(s.depth || 18);
    els.depth.value = String(d);
    els.depthVal.textContent = String(d);

    const wd = Number(s.watchdogMs || 1850);
    els.watchdog.value = String(wd);
    els.watchdogVal.textContent = wd + "ms";

    const bb = s.brillianceBoost != null ? Number(s.brillianceBoost) : 0.25;
    els.brillBoost.value = String(bb);
    els.brillBoostVal.textContent = Math.round(bb * 100) + "%";

    const shield = s.blunderShieldCp != null ? Number(s.blunderShieldCp) : 0;
    els.shieldCp.value = String(shield);
    els.shieldCpVal.textContent = shield + "cp";

    const tr = s.maxTrapRiskCp != null ? Number(s.maxTrapRiskCp) : 90;
    els.trapRisk.value = String(tr);
    els.trapRiskVal.textContent = tr + "cp";

    els.trapHunter.checked = s.trapHunter !== false;
    els.specPonder.checked = s.speculativePonder !== false;

    els.enabled.checked = s.enabled !== false;
    els.showEvalBar.checked = s.showEvalBar !== false;
    els.showThreat.checked = s.showThreat !== false;
    els.oppTurn.checked = !!s.analyzeOpponentTurn;
    els.cloudIntel.checked = s.cloudIntel !== false;
    els.sound.checked = !!s.soundAlerts;

    els.theme.value = s.theme || "graphite";
    const op = s.hudOpacity != null ? Number(s.hudOpacity) : 0.96;
    els.hudOpacity.value = String(op);
    els.hudOpacityVal.textContent = Math.round(op * 100) + "%";
    els.color.value = s.color || "auto";
    els.arrows.value = String(s.arrows || 3);
    els.arrowStyle.value = s.arrowStyle || "curved";
    els.evalSide.value = s.evalBarSide || "left";
    els.col1.value = s.colorPrimary || "#F5C518";
    els.col2.value = s.colorSecondary || "#38BDF8";
    els.col3.value = s.colorTertiary || "#A3E635";
    els.colLc0.value = s.colorLc0 || "#F97316";
    els.colThr.value = s.colorThreat || "#EF4444";

    const pace = s.humanPaceMultiplier != null ? Number(s.humanPaceMultiplier) : 0.95;
    els.paceMult.value = String(pace);
    els.paceMultVal.textContent = pace.toFixed(2) + "x";
    els.amMin.value = String(s.autoMoveMinMs || 350);
    els.amMinVal.textContent = (s.autoMoveMinMs || 350) + "ms";
    els.amMax.value = String(s.autoMoveMaxMs || 1750);
    els.amMaxVal.textContent = (s.autoMoveMaxMs || 1750) + "ms";
    const psec = s.panicThresholdSec != null ? Number(s.panicThresholdSec) : 8;
    els.panicSec.value = String(psec);
    els.panicSecVal.textContent = "<" + psec + "s";
    els.interMode.value = s.interactionMode || "naturalMix";
  }

  function setStatus(text) {
    if (els.status) els.status.textContent = text || "";
  }

  function setEval(text) {
    if (!text && els.heroMove) {
      els.heroMove.textContent = "—";
      els.heroScore.textContent = "0.00";
      if (els.waveTag) els.waveTag.textContent = "Standby";
      els.heroCard.classList.remove("cm-hero-brilliant", "cm-hero-trap");
      els.consensusRow.innerHTML = "";
      if (els.pvList) els.pvList.innerHTML = "";
      if (els.probList) els.probList.innerHTML = "";
      if (els.mctsList) els.mctsList.innerHTML = "";
      if (els.puzzleStrip) {
        els.puzzleStrip.classList.add("cm-hidden");
        els.puzzleStrip.innerHTML = "";
      }
    }
  }

  function wireDrag(panel, head) {
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let origLeft = 0;
    let origTop = 0;

    head.addEventListener("pointerdown", (ev) => {
      if (ev.target && ev.target.closest && ev.target.closest("button")) return;
      dragging = true;
      const rect = panel.getBoundingClientRect();
      startX = ev.clientX;
      startY = ev.clientY;
      origLeft = rect.left;
      origTop = rect.top;
      panel.style.left = origLeft + "px";
      panel.style.top = origTop + "px";
      panel.style.bottom = "auto";
      try {
        head.setPointerCapture(ev.pointerId);
      } catch (e) {}
    });

    head.addEventListener("pointermove", (ev) => {
      if (!dragging) return;
      const nx = Math.max(4, Math.min(window.innerWidth - 90, origLeft + (ev.clientX - startX)));
      const ny = Math.max(4, Math.min(window.innerHeight - 48, origTop + (ev.clientY - startY)));
      panel.style.left = Math.round(nx) + "px";
      panel.style.top = Math.round(ny) + "px";
    });

    const endDrag = (ev) => {
      if (!dragging) return;
      dragging = false;
      try {
        head.releasePointerCapture(ev.pointerId);
      } catch (e) {}
      const rect = panel.getBoundingClientRect();
      if (cb.onSaveSettings) {
        cb.onSaveSettings({ hudPos: { x: Math.round(rect.left), y: Math.round(rect.top) } });
      }
    };
    head.addEventListener("pointerup", endDrag);
    head.addEventListener("pointercancel", endDrag);
  }

  function save(partial) {
    if (cb.onSaveSettings) cb.onSaveSettings(partial);
  }

  function init(settings, callbacks) {
    cb = callbacks || {};
    const host = document.createElement("div");
    host.innerHTML = html();
    const panel = host.firstChild;
    document.body.appendChild(panel);

    const q = (sel) => panel.querySelector(sel);
    els = {
      panel,
      head: q("#cm-head"),
      dot: q("#cm-dot"),
      hwBadge: q("#cm-hw-badge"),
      puzBadge: q("#cm-puz-badge"),
      thinkSpinner: q("#cm-think-spinner"),
      autoPill: q("#cm-auto-pill"),
      playOnce: q("#cm-play-once"),
      studioBtn: q("#cm-studio-btn"),
      stealthBtn: q("#cm-stealth-btn"),
      collapse: q("#cm-collapse"),
      core: q("#cm-core"),
      waitTrack: q("#cm-wait-track"),
      waitFill: q("#cm-wait-fill"),
      unlockToast: q("#cm-unlock-toast"),
      toastIcon: q("#cm-toast-icon"),
      toastTitle: q("#cm-toast-title"),
      toastSub: q("#cm-toast-sub"),
      toastXp: q("#cm-toast-xp"),
      heroCard: q("#cm-hero-card"),
      heroMove: q("#cm-hero-move"),
      waveTag: q("#cm-wave-tag"),
      heroScore: q("#cm-hero-score"),
      puzzleStrip: q("#cm-puzzle-strip"),
      wdlWrap: q("#cm-wdl-wrap"),
      wdlW: q("#cm-wdl-w"),
      wdlD: q("#cm-wdl-d"),
      wdlL: q("#cm-wdl-l"),
      wdlTxt: q("#cm-wdl-txt"),
      clkSummary: q("#cm-clk-summary"),
      explainCard: q("#cm-explain-card"),
      consensusRow: q("#cm-consensus-row"),
      langBtn: q("#cm-lang-btn"),
      explainText: q("#cm-explain-text"),
      quickModes: q("#cm-quick-modes"),
      studio: q("#cm-studio"),
      // Tab 1: AI & GPU
      gpuTag: q("#cm-gpu-tag"),
      gpuName: q("#cm-gpu-name"),
      hubStatus: q("#cm-hub-status"),
      modeSeg: q("#cm-mode-seg"),
      bridgeUrl: q("#cm-bridge-url"),
      probeHub: q("#cm-probe-hub"),
      hubSpin: q("#cm-hub-spin"),
      eloReadout: q("#cm-elo-readout"),
      dynElo: q("#cm-dyn-elo"),
      eloEdge: q("#cm-elo-edge"),
      eloEdgeVal: q("#cm-elo-edge-val"),
      rlEp: q("#cm-rl-ep"),
      rlWr: q("#cm-rl-wr"),
      rlArm: q("#cm-rl-arm"),
      rlOn: q("#cm-rl-on"),
      rlReset: q("#cm-rl-reset"),
      presetSel: q("#cm-preset-sel"),
      lc0Net: q("#cm-lc0-net"),
      depth: q("#cm-depth"),
      depthVal: q("#cm-depth-val"),
      watchdog: q("#cm-watchdog"),
      watchdogVal: q("#cm-watchdog-val"),
      brillBoost: q("#cm-brill-boost"),
      brillBoostVal: q("#cm-brill-boost-val"),
      shieldCp: q("#cm-shield-cp"),
      shieldCpVal: q("#cm-shield-cp-val"),
      trapRisk: q("#cm-trap-risk"),
      trapRiskVal: q("#cm-trap-risk-val"),
      trapHunter: q("#cm-traphunter"),
      specPonder: q("#cm-spec-ponder"),
      maiaPreset: q("#cm-maia-preset"),
      dlMaiaBtn: q("#cm-dl-maia-btn"),
      dlSpin: q("#cm-dl-spin"),
      lc0File: q("#cm-lc0-file"),
      upSpin: q("#cm-up-spin"),
      delNetBtn: q("#cm-del-net-btn"),
      // Tab 2: Tactics (Puzzles, Tree & TB)
      puzSolved: q("#cm-puz-solved"),
      puzStreak: q("#cm-puz-streak"),
      puzBest: q("#cm-puz-best"),
      eco: q("#cm-eco"),
      openingName: q("#cm-opening-name"),
      teleLeft: q("#cm-tele-left"),
      teleRight: q("#cm-tele-right"),
      probList: q("#cm-prob-list"),
      mctsList: q("#cm-mcts-list"),
      pvList: q("#cm-pv-list"),
      tbBadge: q("#cm-tb-badge"),
      bookStrip: q("#cm-book-strip"),
      oppArch: q("#cm-opp-arch"),
      oppTrap: q("#cm-opp-trap"),
      revAcc: q("#cm-rev-acc"),
      revCpl: q("#cm-rev-cpl"),
      sparkHost: q("#cm-spark-host"),
      copyFen: q("#cm-copy-fen"),
      copyPgn: q("#cm-copy-pgn"),
      resetRev: q("#cm-reset-rev"),
      // Tab 3: Passport (Opening Books & Awards)
      rankTitle: q("#cm-rank-title"),
      xpTotal: q("#cm-xp-total"),
      xpFill: q("#cm-xp-fill"),
      xpNext: q("#cm-xp-next"),
      passCounts: q("#cm-pass-counts"),
      bookVolSeg: q("#cm-book-vol-seg"),
      passportBooks: q("#cm-passport-books"),
      awardsBadge: q("#cm-awards-badge"),
      awardsGrid: q("#cm-awards-grid"),
      resetGamify: q("#cm-reset-gamify"),
      // Tab 3: Style & Pace
      enabled: q("#cm-enabled"),
      showEvalBar: q("#cm-showevalbar"),
      showThreat: q("#cm-showthreat"),
      oppTurn: q("#cm-oppturn"),
      cloudIntel: q("#cm-cloudintel"),
      sound: q("#cm-sound"),
      theme: q("#cm-theme"),
      hudOpacity: q("#cm-hud-opacity"),
      hudOpacityVal: q("#cm-hud-opacity-val"),
      color: q("#cm-color"),
      arrows: q("#cm-arrows"),
      arrowStyle: q("#cm-arrow-style"),
      evalSide: q("#cm-eval-side"),
      col1: q("#cm-col-1"),
      col2: q("#cm-col-2"),
      col3: q("#cm-col-3"),
      colLc0: q("#cm-col-lc0"),
      colThr: q("#cm-col-thr"),
      paceMult: q("#cm-pace-mult"),
      paceMultVal: q("#cm-pace-mult-val"),
      amMin: q("#cm-am-min"),
      amMinVal: q("#cm-am-min-val"),
      amMax: q("#cm-am-max"),
      amMaxVal: q("#cm-am-max-val"),
      panicSec: q("#cm-panic-sec"),
      panicSecVal: q("#cm-panic-sec-val"),
      interMode: q("#cm-inter-mode"),
      resetPos: q("#cm-reset-pos"),
      resetAll: q("#cm-reset-all"),
      status: q("#cm-status")
    };

    wireDrag(panel, els.head);

    // Header Actions
    els.autoPill.addEventListener("click", () => {
      const next = !(currentSettings && currentSettings.autoMove);
      save({ autoMove: next });
    });

    els.playOnce.addEventListener("click", () => cb.onPlayBestOnce && cb.onPlayBestOnce());

    els.studioBtn.addEventListener("click", () => {
      const nextMode = currentSettings && currentSettings.uiMode === "studio" ? "simple" : "studio";
      save({ uiMode: nextMode, collapsed: false });
    });

    els.stealthBtn.addEventListener("click", () => save({ hiddenStealth: true }));

    els.collapse.addEventListener("click", () => {
      const collapsed = !panel.classList.contains("cm-collapsed");
      save({ collapsed });
    });

    els.langBtn.addEventListener("click", () => {
      const next = currentSettings && currentSettings.explainLang === "en" ? "bn" : "en";
      save({ explainLang: next });
    });

    // 4 Quick-Mode Pills
    els.quickModes.querySelectorAll(".cm-qmode-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const qm = btn.getAttribute("data-qmode");
        if (cb.onQuickMode) cb.onQuickMode(qm);
      });
    });

    // Studio 3-Tab Switcher
    panel.querySelectorAll(".cm-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => switchStudioTab(btn.getAttribute("data-tab"), true));
    });

    // AI & GPU Bindings
    els.modeSeg.querySelectorAll(".cm-seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => save({ engineMode: btn.getAttribute("data-mode") }));
    });

    els.bridgeUrl.addEventListener("change", () => save({ bridgeUrl: els.bridgeUrl.value.trim() }));

    els.probeHub.addEventListener("click", async () => {
      if (!cb.onProbeLocalHub) return;
      els.probeHub.disabled = true;
      els.probeHub.setAttribute("aria-busy", "true");
      els.hubSpin.classList.remove("cm-hidden");
      try {
        const hub = await cb.onProbeLocalHub();
        setStatus(
          hub && hub.online
            ? "Local PC GPU Hub connected (" + ((hub.gpu && hub.gpu.name) || "Multi-Thread") + ")"
            : "Local PC Hub offline — start node tools/local-engine-server.js"
        );
      } finally {
        els.hubSpin.classList.add("cm-hidden");
        els.probeHub.removeAttribute("aria-busy");
        els.probeHub.disabled = false;
      }
    });

    els.dynElo.addEventListener("change", () => save({ dynamicElo: els.dynElo.checked }));
    els.eloEdge.addEventListener("input", () => {
      els.eloEdgeVal.textContent = "+" + els.eloEdge.value;
    });
    els.eloEdge.addEventListener("change", () => save({ dynamicEloEdge: Number(els.eloEdge.value) }));
    els.rlOn.addEventListener("change", () => save({ rlEnabled: els.rlOn.checked }));
    els.rlReset.addEventListener("click", () => cb.onResetRl && cb.onResetRl());

    els.presetSel.addEventListener("change", () => {
      const val = els.presetSel.value;
      if (val && val !== "custom" && cb.onApplyStrategyPreset) cb.onApplyStrategyPreset(val);
    });
    els.lc0Net.addEventListener("change", () => save({ lc0Network: els.lc0Net.value }));

    els.depth.addEventListener("input", () => {
      els.depthVal.textContent = els.depth.value;
    });
    els.depth.addEventListener("change", () => save({ depth: Number(els.depth.value) }));

    els.watchdog.addEventListener("input", () => {
      els.watchdogVal.textContent = els.watchdog.value + "ms";
    });
    els.watchdog.addEventListener("change", () => save({ watchdogMs: Number(els.watchdog.value) }));

    els.brillBoost.addEventListener("input", () => {
      els.brillBoostVal.textContent = Math.round(Number(els.brillBoost.value) * 100) + "%";
    });
    els.brillBoost.addEventListener("change", () =>
      save({ brillianceBoost: Number(els.brillBoost.value), strategyPreset: "custom" })
    );

    els.shieldCp.addEventListener("input", () => {
      els.shieldCpVal.textContent = els.shieldCp.value + "cp";
    });
    els.shieldCp.addEventListener("change", () =>
      save({
        blunderShieldCp: Number(els.shieldCp.value),
        strictUnbeatable: Number(els.shieldCp.value) === 0,
        strategyPreset: Number(els.shieldCp.value) === 0 ? "unbeatable-gm" : "custom"
      })
    );

    els.trapRisk.addEventListener("input", () => {
      els.trapRiskVal.textContent = els.trapRisk.value + "cp";
    });
    els.trapRisk.addEventListener("change", () =>
      save({ maxTrapRiskCp: Number(els.trapRisk.value), strategyPreset: "custom" })
    );

    els.trapHunter.addEventListener("change", () => save({ trapHunter: els.trapHunter.checked }));
    els.specPonder.addEventListener("change", () => save({ speculativePonder: els.specPonder.checked }));

    els.dlMaiaBtn.addEventListener("click", async () => {
      if (!cb.onDownloadMaia) return;
      const presetId = els.maiaPreset.value;
      els.dlMaiaBtn.disabled = true;
      els.dlMaiaBtn.setAttribute("aria-busy", "true");
      els.dlSpin.classList.remove("cm-hidden");
      try {
        await cb.onDownloadMaia(presetId);
      } finally {
        els.dlSpin.classList.add("cm-hidden");
        els.dlMaiaBtn.removeAttribute("aria-busy");
        els.dlMaiaBtn.disabled = false;
      }
    });

    els.lc0File.addEventListener("change", async () => {
      const file = els.lc0File.files && els.lc0File.files[0];
      if (!file || !cb.onUploadWeights) return;
      els.upSpin.classList.remove("cm-hidden");
      try {
        await cb.onUploadWeights(file);
      } finally {
        els.upSpin.classList.add("cm-hidden");
        els.lc0File.value = "";
      }
    });

    els.delNetBtn.addEventListener("click", () => {
      const netId = els.lc0Net.value;
      if (["maia-1900", "maia-1500", "maia-1100", "embedded"].indexOf(netId) !== -1) {
        setStatus("Bundled networks cannot be removed");
        return;
      }
      if (cb.onDeleteWeights) cb.onDeleteWeights(netId);
    });

    // Tree & TB Interactive Lists
    els.probList.addEventListener("click", (ev) => {
      const row = ev.target && ev.target.closest ? ev.target.closest(".cm-prob-row") : null;
      if (!row) return;
      const uci = row.getAttribute("data-uci");
      if (uci && cb.onPlaySpecificUci) cb.onPlaySpecificUci(uci);
    });

    els.mctsList.addEventListener("click", (ev) => {
      const row = ev.target && ev.target.closest ? ev.target.closest(".cm-mcts-row") : null;
      if (!row) return;
      const uci = row.getAttribute("data-uci");
      if (uci && cb.onPlaySpecificUci) cb.onPlaySpecificUci(uci);
    });

    els.pvList.addEventListener("mouseover", (ev) => {
      const item = ev.target && ev.target.closest ? ev.target.closest(".cm-pv-item") : null;
      if (!item) return;
      const chain = (item.getAttribute("data-chain") || "").split(",").filter(Boolean);
      if (chain.length && cb.onPreviewPv) cb.onPreviewPv(chain);
    });
    els.pvList.addEventListener("mouseleave", () => cb.onClearPreview && cb.onClearPreview());
    els.pvList.addEventListener("click", (ev) => {
      const item = ev.target && ev.target.closest ? ev.target.closest(".cm-pv-item") : null;
      if (!item) return;
      const uci = item.getAttribute("data-uci");
      if (uci && cb.onPlaySpecificUci) cb.onPlaySpecificUci(uci);
    });

    els.bookStrip.addEventListener("click", (ev) => {
      const chip = ev.target && ev.target.closest ? ev.target.closest(".cm-book-chip") : null;
      if (!chip) return;
      const uci = chip.getAttribute("data-uci");
      if (uci && cb.onPlaySpecificUci) cb.onPlaySpecificUci(uci);
    });

    if (els.puzzleStrip) {
      els.puzzleStrip.addEventListener("click", (ev) => {
        const btn = ev.target && ev.target.closest ? ev.target.closest(".cm-puz-ours") : null;
        if (!btn) return;
        const uci = btn.getAttribute("data-uci");
        if (uci && cb.onPlaySpecificUci) cb.onPlaySpecificUci(uci);
      });
    }

    if (els.bookVolSeg) {
      els.bookVolSeg.querySelectorAll(".cm-seg-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeBookVol = btn.getAttribute("data-vol") || "all";
          els.bookVolSeg.querySelectorAll(".cm-seg-btn").forEach((b) => {
            b.classList.toggle("cm-active", b === btn);
          });
          renderPassportBooks();
        });
      });
    }

    if (els.passportBooks) {
      els.passportBooks.addEventListener("click", (ev) => {
        const row = ev.target && ev.target.closest ? ev.target.closest(".cm-pbook-row") : null;
        if (!row) return;
        const line = row.getAttribute("data-line");
        if (line && cb.onCopyStudyLine) cb.onCopyStudyLine(line);
      });
    }

    if (els.resetGamify) {
      els.resetGamify.addEventListener("click", () => cb.onResetGamification && cb.onResetGamification());
    }

    els.copyFen.addEventListener("click", () => cb.onCopyFen && cb.onCopyFen());
    els.copyPgn.addEventListener("click", () => cb.onCopyPgn && cb.onCopyPgn());
    els.resetRev.addEventListener("click", () => cb.onResetReview && cb.onResetReview());

    // Style & Pace Bindings
    els.enabled.addEventListener("change", () => save({ enabled: els.enabled.checked }));
    els.showEvalBar.addEventListener("change", () => save({ showEvalBar: els.showEvalBar.checked }));
    els.showThreat.addEventListener("change", () => save({ showThreat: els.showThreat.checked }));
    els.oppTurn.addEventListener("change", () => save({ analyzeOpponentTurn: els.oppTurn.checked }));
    els.cloudIntel.addEventListener("change", () => save({ cloudIntel: els.cloudIntel.checked }));
    els.sound.addEventListener("change", () => save({ soundAlerts: els.sound.checked }));

    els.theme.addEventListener("change", () => save({ theme: els.theme.value }));
    els.hudOpacity.addEventListener("input", () => {
      els.hudOpacityVal.textContent = Math.round(Number(els.hudOpacity.value) * 100) + "%";
      panel.style.opacity = els.hudOpacity.value;
    });
    els.hudOpacity.addEventListener("change", () => save({ hudOpacity: Number(els.hudOpacity.value) }));
    els.color.addEventListener("change", () => save({ color: els.color.value }));
    els.arrows.addEventListener("change", () => save({ arrows: Number(els.arrows.value) }));
    els.arrowStyle.addEventListener("change", () => save({ arrowStyle: els.arrowStyle.value }));
    els.evalSide.addEventListener("change", () => save({ evalBarSide: els.evalSide.value }));
    els.col1.addEventListener("change", () => save({ colorPrimary: els.col1.value }));
    els.col2.addEventListener("change", () => save({ colorSecondary: els.col2.value }));
    els.col3.addEventListener("change", () => save({ colorTertiary: els.col3.value }));
    els.colLc0.addEventListener("change", () => save({ colorLc0: els.colLc0.value }));
    els.colThr.addEventListener("change", () => save({ colorThreat: els.colThr.value }));

    els.paceMult.addEventListener("input", () => {
      els.paceMultVal.textContent = Number(els.paceMult.value).toFixed(2) + "x";
    });
    els.paceMult.addEventListener("change", () => save({ humanPaceMultiplier: Number(els.paceMult.value) }));
    els.amMin.addEventListener("input", () => {
      els.amMinVal.textContent = els.amMin.value + "ms";
    });
    els.amMin.addEventListener("change", () => save({ autoMoveMinMs: Number(els.amMin.value) }));
    els.amMax.addEventListener("input", () => {
      els.amMaxVal.textContent = els.amMax.value + "ms";
    });
    els.amMax.addEventListener("change", () => save({ autoMoveMaxMs: Number(els.amMax.value) }));
    els.panicSec.addEventListener("input", () => {
      els.panicSecVal.textContent = "<" + els.panicSec.value + "s";
    });
    els.panicSec.addEventListener("change", () => save({ panicThresholdSec: Number(els.panicSec.value) }));
    els.interMode.addEventListener("change", () => save({ interactionMode: els.interMode.value }));

    els.resetPos.addEventListener("click", () => {
      applyPosition(null);
      save({ hudPos: null });
    });
    els.resetAll.addEventListener("click", () => cb.onResetAllSettings && cb.onResetAllSettings());

    populateNetworkSelect(settings ? settings.lc0Network : "maia-1900");
    applySettings(settings);
    refreshDot();
  }

  function setEngineStatus(engine, progress) {
    if (engine) lastEngine = engine;
    if (progress) lastProgress = progress;
    refreshDot();
  }

  return {
    init,
    setStatus,
    setEval,
    setOpening,
    setBookMoves,
    setClockTelemetry,
    setWaitProgress,
    setOpponentProfile,
    setDynamicEloStatus,
    setRlStatus,
    setGamificationStatus,
    setPuzzleModeBadge,
    showUnlockToast,
    setHardwareStatus,
    setHardwareBadgeText,
    renderExplanation,
    renderAnalysisView,
    updateReview,
    setNetworksList,
    setEngineStatus,
    applySettings,
    setDot,
    setThinking
  };
})();
