# ROOKAXIS — Product & Engineering Blueprint

**Product:** ROOKAXIS  
**Tagline:** Think. Analyze. Improve.  
**Form factor:** Chrome / Chromium Manifest V3 extension + optional local native companion  
**Primary modes:** Analysis, Study, Local Training, Engine Lab  
**Principle:** transparent, user-initiated analysis. The product must not covertly automate moves in third-party rated games or attempt to bypass fair-play systems.

---

## 1. Product architecture

```text
┌─────────────────────────────────────────────────────────────┐
│                    ROOKAXIS EXTENSION UI                     │
│  Side Panel · Analysis Desk · Training Arena · Engine Lab     │
└──────────────────────────────┬──────────────────────────────┘
                               │ typed runtime messages
┌──────────────────────────────▼──────────────────────────────┐
│                 CHROME MV3 EXTENSION LAYER                   │
│ Service Worker · Side Panel · Settings · Content Adapters    │
└──────────────┬──────────────────────────────┬────────────────┘
               │                              │
       ┌───────▼────────┐             ┌───────▼─────────┐
       │ WASM Engine     │             │ Native Messaging│
       │ CPU fallback    │             │ Host (local app)│
       └───────┬────────┘             └───────┬─────────┘
               │                              │ UCI / JSON-RPC
               │                      ┌───────▼──────────────────┐
               │                      │ ENGINE SUPERVISOR        │
               │                      │ Stockfish · Lc0 · Custom │
               │                      └───────┬──────────────────┘
               │                              │
        ┌──────▼──────────────────────────────▼─────────────────┐
        │           ANALYSIS & CHESS DOMAIN SERVICES             │
        │ Position/FEN · PGN · Legal Moves · Multi-PV · Review   │
        │ MCTS/Lc0 · Syzygy Probe · Evaluation · Training Data   │
        └──────────────────────────────┬─────────────────────────┘
                                       │
                            ┌──────────▼───────────┐
                            │ LOCAL DATA LAYER     │
                            │ IndexedDB · PGN ·   │
                            │ Models · Preferences │
                            └──────────────────────┘
```

### Core architectural decision

Use two execution paths:

1. **Browser-only path:** Stockfish WebAssembly or another compatible WASM engine for quick, portable CPU analysis. Keep it inside a Worker; do not block the interface.
2. **Local performance path:** an explicitly installed native companion, connected with Chrome Native Messaging. This host supervises native Stockfish, Lc0 and user-added UCI engines. It is the path for CUDA/cuDNN and local executable management.

A Manifest V3 extension cannot simply launch arbitrary local `.exe` files. Native Messaging is the supported bridge: Chrome starts a registered host process and exchanges messages through standard input/output streams. Reference: https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging

---

## 2. Engine system

### Engine Manager

Create a provider-neutral `EngineAdapter` interface. Each engine reports its own capabilities instead of assuming all UCI engines expose the same options.

```ts
export type EngineKind = "stockfish" | "lc0" | "custom-uci" | "wasm";

export interface EngineCapabilities {
  uci: boolean;
  multiPV: boolean;
  syzygy: boolean;
  gpuBackends: string[];
  options: Record<string, { type: string; default?: unknown }>;
}

export interface EngineAdapter {
  start(): Promise<void>;
  handshake(): Promise<EngineCapabilities>;
  setOption(name: string, value: string | number | boolean): Promise<void>;
  setPosition(fen: string, moves?: string[]): Promise<void>;
  analyze(params: { depth?: number; nodes?: number; moveTimeMs?: number; multiPV?: number }): AsyncIterable<EngineInfo>;
  stop(): Promise<void>;
  dispose(): Promise<void>;
}
```

### UCI lifecycle

1. Spawn the engine in the native host or Worker.
2. Send `uci`; wait for `uciok`.
3. Read all `option` declarations and expose only supported controls.
4. Send `isready`; wait for `readyok`.
5. Send `ucinewgame` when starting a fresh analysis/game.
6. Send `position fen ...` or `position startpos moves ...`.
7. Send `go depth`, `go nodes`, or `go movetime`.
8. Stream `info` lines to the UI; parse `depth`, `seldepth`, `score`, `nodes`, `nps`, `hashfull`, `tbhits`, `multipv`, and `pv` when present.
9. Send `stop` before replacing a running search; await `bestmove` and then dispose cleanly.

Never hard-code every engine's option list. Read `uci` output and generate engine-specific controls dynamically.

### Recommended engine roles

| Engine | Role | Hardware path | Notes |
|---|---|---|---|
| Stockfish | Primary tactical / general analysis | CPU; WASM fallback | Its NNUE evaluation is optimized for CPU inference, not GPU evaluation. |
| Leela Chess Zero (Lc0) | Neural evaluation + MCTS-style search | Native GPU backend where compatible; CPU fallback | A good candidate for the MX350 experiment, subject to driver/backend testing. |
| Custom UCI engine | Experimental plug-in slot | Depends on engine | Sandboxed process, explicit trust, capability discovery. |

Do not try to bolt MCTS onto Stockfish as though it were a setting. Stockfish's search and Lc0's neural/MCTS architecture are materially different. Offer them as distinct engine modes, then compare their evaluations in a normalized review layer.

---

## 3. Next-gen modules

### A. Multi-PV analysis

- Default: 3 lines; advanced range: 1–5.
- Display each line's move, centipawn/mate score, depth, principal variation and evaluation change.
- Keep a single-PV mode for speed; multi-PV generally consumes more search effort.
- Allow pinning a line for side-by-side comparison.
- Only show exact line ranking when all lines are from the same engine/search context.

### B. MCTS / neural search

- Prefer Lc0 for a ready-made neural-network + MCTS engine.
- For a custom engine, use a policy/value network with PUCT selection, batched leaf evaluation and a transposition-aware node store.
- Keep MCTS simulations and neural inference in separate worker/process pools.
- Expose simulations, batch size, network, backend and time budget as expert settings.
- Never label a position score from one engine as directly comparable with another engine without calibration.

### C. Reinforcement Learning (offline training pipeline)

Do not claim that the engine “learns from every game” merely because PGNs are saved. Use a controlled training loop:

1. Save opt-in PGN/FEN experience locally.
2. Add outcomes, side-to-move, engine version and evaluation metadata.
3. Generate self-play positions from a frozen baseline model.
4. Train a versioned policy/value network offline.
5. Evaluate the candidate against the current champion and a fixed test suite.
6. Promote only when the candidate passes strength and regression gates.
7. Keep rollback checkpoints and model provenance.

Track policy loss, value loss, draw rate, tactical test score, self-play Elo, game length, hardware time and regression rate. Avoid online weight mutation during an active analysis session. The MX350 should initially be treated as an inference/experimentation device, not assumed to be a practical large-scale training GPU.

### D. Dynamic Elo / training profiles

- Implement as a **training difficulty controller**, not a claim of exact engine Elo.
- Provide presets such as Beginner, Club, Advanced and Expert.
- Calibrate each profile with repeatable match batches against reference opponents; label the rating as an estimate and display confidence/sample size.
- Adapt only between training sessions or after a user-approved update, not unpredictably during a move.
- Separate difficulty from playing style: Tactical, Positional, Defensive, Active, Endgame-focused.
- Use documented engine strength controls where available; expose only settings supported by that engine.

### E. Syzygy tablebases

- Add a tablebase service that probes eligible positions with 7 or fewer pieces.
- Support WDL50 and DTZ50 data, including the 50-move-rule implications.
- Show `TB win`, `TB draw`, `TB loss` and the recommended tablebase continuation separately from ordinary engine evaluation.
- Configure local path, validation/checksum status, loaded material sets and storage used.
- Handle missing material files gracefully; required lower-piece files may also be needed.
- Note that standard Syzygy probing excludes positions with castling rights. A seven-piece tablebase result is not a blanket guarantee for every arbitrary position.

---

## 4. NVIDIA MX350 hardware strategy

The MX350 is an older entry-level laptop GPU. Do not make GPU mandatory and do not assume every Lc0 package supports it. The official Lc0 download page currently separates CUDA 12 builds for newer RTX families from cuDNN builds for older GTX families; MX350 is not named explicitly. Detect and test the actual device, driver and backend before enabling it.

### Startup hardware probe

Collect locally:

- GPU name and driver version.
- CUDA/cuDNN or ONNX Runtime provider availability.
- Total and free VRAM.
- CPU model, logical cores and available RAM.
- Engine self-test result and inference latency.

### Runtime policy

| Workload | Preferred path | Fallback |
|---|---|---|
| Stockfish search | CPU NNUE | Reduce threads / hash if thermal or memory pressure appears |
| Lc0 neural inference | GPU only after backend self-test | Lc0 CPU backend |
| Custom small model | ONNX CUDA if supported | ONNX CPU |
| Large self-play training | Optional external training workstation | Small local experiments only |
| Browser UI | GPU-agnostic web UI | Standard browser rendering |

### Safe defaults

- Use an automatic thread profile that leaves resources for the browser and OS.
- Offer Balanced, Quiet/Battery and Performance presets.
- Cap GPU batch size and neural cache based on available VRAM.
- Watch for thermal throttling and memory pressure; pause or fall back gracefully.
- Show the actual active backend (CPU/CUDA/cuDNN/ONNX), not a marketing badge.

Lc0 documents CUDA, cuDNN and ONNX-based backends, and batches neural evaluations for GPU efficiency. Confirm the exact MX350 compatibility through the startup probe rather than promising it in advance.

---

## 5. Extension UI / UX system

### Information architecture

1. **Overview** — current mode, recent analysis, engine readiness and quick actions.
2. **Analysis Desk** — board, evaluation bar, candidate lines, move list and position details.
3. **Engine Lab** — engine selection, capability-aware controls, CPU/GPU backend, depth/nodes/time, Multi-PV and logs.
4. **Training Arena** — local practice positions, adjustable strength, style presets, hints and post-game review.
5. **Game Library** — PGN/FEN import, tags, search, annotated review and export.
6. **Settings** — permissions, privacy, hardware profiles, appearance, keyboard shortcuts and diagnostics.

### Analysis Desk layout

- Left / main: chessboard with coordinates, move highlights, arrows and optional heatmap.
- Right: evaluation bar, 3 candidate lines, engine status and current depth/nodes.
- Bottom: move timeline, opening name, position metadata and annotation controls.
- Board controls: flip, coordinates, legal-move hints, arrows on/off, piece set and board theme.

### Engine Lab controls

- Engine dropdown with version and source.
- Backend badge: CPU / CUDA / cuDNN / ONNX.
- Analysis budget: depth, nodes or time (mutually exclusive modes).
- Multi-PV selector (1–5).
- Threads, hash, Syzygy path/limit and engine-specific options.
- Search state: Start, Pause, Stop, Clear Hash.
- Live telemetry: depth, seldepth, nodes, NPS, hash usage, tablebase hits, CPU and GPU memory.

### UX quality requirements

- Explicit mode banner: `Study`, `Local Training`, `Analysis`.
- User-initiated Start / Pause / Stop. Never silently start intensive GPU/CPU work.
- Clear permission prompts and site-specific opt-in.
- No hidden move injection into active competitive games. For supported sites, restrict integration to permitted analysis/review contexts and read-only board capture.
- Accessible contrast, keyboard navigation, reduced-motion option and visible focus states.
- Loading, empty, error, unsupported-engine and GPU-fallback states must all be designed.

---

## 6. Suggested implementation stack

| Layer | Recommendation |
|---|---|
| Extension | TypeScript, React, Vite or WXT, Manifest V3 |
| UI system | CSS variables/design tokens, accessible component primitives |
| State | Zustand or a small typed store |
| Chess rules | `chessops` or `chess.js` with strict FEN/PGN validation |
| Browser engine | Stockfish WASM in a dedicated Worker |
| Native host | Rust or C++ process supervisor with strict allow-listed engine paths |
| Protocol | Chrome Native Messaging + typed JSON envelopes; UCI for chess engines |
| Local storage | IndexedDB for PGN and review data; `chrome.storage.local` for preferences |
| Neural runtime | Lc0 native backend; optional ONNX Runtime where compatible |
| Tests | Vitest, Playwright, UCI protocol tests, PGN fixtures, engine match gauntlets |

### Suggested repository layout

```text
rookaxis/
  apps/
    extension/
      src/background/
      src/sidepanel/
      src/options/
      src/content/adapters/
      src/workers/
      public/icons/
  packages/
    chess-core/
    engine-protocol/
    analysis-core/
    design-system/
    storage/
  native/
    host/
    engine-supervisor/
    installers/
  models/
    manifests/
    evaluation/
  tests/
    uci/
    pgn-fixtures/
    engine-gauntlets/
  docs/
    architecture/
    privacy/
    licenses/
```

---

## 7. Data model

- `EngineProfile`: id, name, kind, version, executable path/wasm asset, backend, options, capabilities.
- `AnalysisSession`: id, start time, position source, engine profile, time/depth budget, Multi-PV count.
- `PositionRecord`: FEN, PGN move index, side to move, clocks if imported, annotations.
- `PrincipalVariation`: rank, score type, score, depth, nodes, PV UCI moves, engine id.
- `TrainingProfile`: target band, style, calibration version, games sampled, confidence interval.
- `ModelArtifact`: version, architecture, weights checksum, dataset version, evaluation report, champion/candidate state.
- `TablebaseConfig`: directories, available material, checksum status, max pieces, WDL/DTZ enabled.

Store locally by default. Make any sync or upload explicitly opt-in. Provide one-click export and deletion for PGN and training records.

---

## 8. Quality gates and test plan

- **Chess correctness:** legal move validation, FEN round trips, PGN import/export, castling, en passant, promotion and Chess960 only if explicitly supported.
- **Engine protocol:** handshake timeout, malformed UCI lines, early stop, engine crash, missing binary, unsupported options and process cleanup.
- **Search quality:** fixed tactical suite, endgame suite, opening suite and self-play gauntlets.
- **Performance:** cold start, first move latency, NPS, memory, VRAM, battery drain and thermal throttling on the target laptop.
- **UX:** keyboard-only navigation, screen sizes, dark/light themes, high contrast and reduced motion.
- **Security:** allow-listed executable paths, strict message-size limits, no shell interpolation, validate every FEN/PGN, and no broad host permissions by default.

Do not use a single benchmark game as proof of Elo. Report match count, time control, hardware, engine version and confidence interval.

---

## 9. Delivery phases

### Phase 1 — Reliable chess analysis foundation

Manifest V3 shell, Analysis Desk, local board/FEN/PGN, Stockfish WASM, UCI parser, Multi-PV, move annotations and basic game library.

### Phase 2 — Native engine and hardware layer

Native Messaging installer, engine manager, Stockfish native, Lc0 integration, device probe, CPU/GPU profiles, crash recovery and diagnostics.

### Phase 3 — Advanced chess intelligence

Syzygy probing, opening explorer, analysis comparison, game review, training profiles and controlled difficulty calibration.

### Phase 4 — Research / custom AI

Offline self-play, versioned policy/value model, MCTS research engine, evaluation tournaments, model rollback and telemetry dashboard.

Do not start Phase 4 before Phase 1–3 have repeatable tests and reliable engine lifecycle management.

---

## 10. Licensing and distribution

Stockfish and Lc0 are GPL-3.0-family projects. If binaries or modified code are distributed with ROOKAXIS, ship the applicable license texts and satisfy source-code availability and notice requirements for the exact distributed build. Review every bundled engine, neural network, tablebase, opening book, font and icon asset separately before publishing.

References:

- Stockfish FAQ (CPU/GPU behaviour): https://official-stockfish.github.io/docs/stockfish-wiki/Stockfish-FAQ.html
- Stockfish UCI / project: https://github.com/official-stockfish/Stockfish
- Lc0 downloads: https://lczero.org/play/download/
- Lc0 architecture: https://lczero.org/dev/overview/
- Syzygy probing: https://python-chess.readthedocs.io/en/latest/syzygy.html
- Chrome Native Messaging: https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging
- Chrome Offscreen API: https://developer.chrome.com/docs/extensions/reference/api/offscreen

---

## 11. Known limitations to keep visible

- No source repository was supplied for this blueprint, so this document does not assert which modules already exist in the current implementation.
- MX350 support is a hardware test target, not a guarantee. Exact GPU, driver, backend and VRAM must be probed on the laptop.
- Syzygy is exact only for supported tablebase positions and rule conditions; castling-right positions are excluded from standard probing.
- RL training is an offline data/model pipeline, not automatic self-improvement after every game.
- Human-like difficulty is appropriate for local practice bots. ROOKAXIS should not disguise engine assistance or automate moves in live competitive online games.
