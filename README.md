# ROOKAXIS v4.3.1 — On-Device Grandmaster Chess Engine Lab, Puzzle Solver & Opening Passport

[![ROOKAXIS CI](https://github.com/delowarhossain-dev/ROOKAXIS-/actions/workflows/ci.yml/badge.svg)](https://github.com/delowarhossain-dev/ROOKAXIS-/actions/workflows/ci.yml)
[![Deploy GitHub Pages](https://github.com/delowarhossain-dev/ROOKAXIS-/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/delowarhossain-dev/ROOKAXIS-/actions/workflows/deploy-pages.yml)
[![Automated Release Publisher](https://github.com/delowarhossain-dev/ROOKAXIS-/actions/workflows/release.yml/badge.svg)](https://github.com/delowarhossain-dev/ROOKAXIS-/releases)

**Live Interactive Website & Sandbox:** [https://delowarhossain-dev.github.io/ROOKAXIS-/](https://delowarhossain-dev.github.io/ROOKAXIS-/)  
**Download Latest Verified MV3 Extension (`.zip`):** [GitHub Releases (`releases/latest`)](https://github.com/delowarhossain-dev/ROOKAXIS-/releases/latest)

The account platform and ChessMind foundation have a separate [master engineering specification](website/docs/engineering/README.md): repository audits, database/ERD, realtime/product/API contracts and 40 AI documents. [Foundation validation](website/docs/engineering/foundation-validation.md) states what was implemented/tested and what remains withheld or planned; it does not certify historical extension strength claims.

---

## Architecture Overview

ROOKAXIS is a local-first **Chrome / Brave / Edge Manifest V3** chess intelligence workbench combining four on-device compute layers inside an isolated COOP/COEP offscreen host:

1. **64 MB Stockfish 19 Lite NNUE (`0-CPL` Strict Arbiter Lock, ~3400+ Elo)** — Primary tactical alpha-beta search (`MultiPV 1`, `Depth 18–20`, UCI aspiration-bound fail-safe filter) paired with a dedicated secondary Stockfish auxiliary worker (`sfAuxRunner`) for 2-ply trap-cliff refutation probes and `<1ms` speculative pondering.
2. **Leela Chess Zero v0.34 WASM (`t1-256x10`) & Maia Human Policy (`1100 / 1500 / 1900`)** — Multi-threaded neural PUCT MCTS with WDL heads, Moves-Left (`UCI_ShowMovesLeft`), dynamic Contempt, and IndexedDB `.pb.gz` custom neural weight hot-swapping.
3. **Zero-GC C/WebAssembly Tactical Co-Processor (`engine/cm-core.wasm`, `4,621 bytes`)** — Bitboard Static Exchange Evaluation (`cm_see` in `~11.8 µs`), motif bitmasks (Sacrifice, Fork, Pin/Skewer, Back-Rank, King-Ring Hit), and a `32 -> 32 -> 16 -> 6` Cortex-MLP neural classifier, paired with a WebGPU WGSL compute shader (`<15ms` Wave-1 PUCT MCTS).
4. **Multi-Move Tactical Puzzle Lab, 7-Piece Syzygy Guard & Mastery Vault** — Automatic `Depth 19+` puzzle mode with knight/rook/bishop underpromotion callouts (`=N!`), exact `syzygy-7p` WDL50/DTZ50 endgame guard, persistent `TD(λ)` cross-game reinforcement learning, **26 ECO Opening Passport Books**, and **16 Vector SVG Mastery Awards**.

---

## Quick 60-Second Installation (Chrome / Brave / Edge)

1. Download **`rookaxis-chrome-mv3-v4.3.1.zip`** from [**GitHub Releases**](https://github.com/delowarhossain-dev/ROOKAXIS-/releases/latest) (or directly from the [live GitHub Pages site](https://delowarhossain-dev.github.io/ROOKAXIS-/)) and extract it to a permanent folder.
2. Navigate to `chrome://extensions` and toggle **Developer mode** ON in the top-right corner.
3. Click **Load unpacked** and select the extracted folder containing `manifest.json`.
4. Open Chess.com or Lichess (live analysis, computer bots, or tactical puzzles). Press `Alt+C` anytime to toggle HUD visibility.

---

## Local Verification & Build Commands

```bash
# 1. Compile & verify the 4.6 KB C/WebAssembly tactical kernel
node tools/build-wasm-kernel.js --verify

# 2. Run all 24 automated verification suites (DOM Runtime + v3 Cortex + v4.3 48-Ply GM Gauntlet)
node tools/test-runtime-dom.js
node tools/test-v3-suite.js
node tools/test-v4-fullgame.js

# 3. Package extension & build the static Next.js website
npm --prefix website ci
npm --prefix website run typecheck
npm --prefix website run build

# 4. Optional: Start the 50,000+ NPS Local PC & NVIDIA GPU WebSocket Hub (ws://127.0.0.1:8765)
node tools/local-engine-server.js
```

---

## Automated CI/CD, GitHub Pages & Release Pipeline

| Workflow | Trigger | Responsibility |
| :--- | :--- | :--- |
| [`.github/workflows/ci.yml`](.github/workflows/ci.yml) | Push / PR | Compiles `cm-core.wasm`, runs all 24 automated DOM & engine test suites, packages the MV3 archive, and verifies TypeScript + Next.js static export under `/ROOKAXIS-`. |
| [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) | Push to `main` | Packages `rookaxis-extension.zip` + SHA-256 `package-meta.json` and deploys `website/out` to **GitHub Pages** (`https://delowarhossain-dev.github.io/ROOKAXIS-/`). |
| [`.github/workflows/release.yml`](.github/workflows/release.yml) | Version bump on `main` | Detects semantic version advances in `manifest.json`, runs verification gates, generates `SHA256SUMS.txt` + changelog, tags `v<version>`, and publishes the official **Latest GitHub Release**. |

To cut and auto-publish a new release:

```bash
node tools/bump-version.mjs patch   # or minor | major | 4.4.0
git add .
git commit -m "chore(release): v4.3.2"
git push origin main
```

---

## License Notices

Stockfish 19 and Leela Chess Zero (Lc0) are free software distributed under the **GNU General Public License v3.0 (GPL-3.0)**. Full license text is included in [`engine/lc0/LICENSE`](engine/lc0/LICENSE).
