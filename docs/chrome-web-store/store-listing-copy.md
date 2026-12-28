# ROOKAXIS — Chrome Web Store Listing Copy

Use the copy below directly in the Chrome Web Store Developer Dashboard.

---

## 1. Store Listing Fields

- **Extension Name (max 75 chars):**
  `ROOKAXIS — Chess Analysis & Engine Lab`

- **Short Description / Summary (max 132 chars):**
  `Precision chess analysis, Multi-PV evaluation, Stockfish & Lc0 engine lab, and local training desk right in Chrome.`
  *(115 characters)*

- **Category:**
  `Productivity` (or `Fun` / `Education` depending on positioning; `Productivity` or `Education` fits study/analysis best)

- **Language:**
  `English`

---

## 2. Detailed Description (Copy-Paste Ready)

ROOKAXIS brings calm, precision chess intelligence directly into your Chrome Side Panel. Designed for players who want deep analysis, clear engine telemetry, and structured local training without cluttered interfaces.

**Think. Analyze. Improve.**

### Key Features
- **Analysis Desk:** Interactive chessboard with coordinates, evaluation bar, move timeline, and Multi-PV candidate lines (1–5 lines) with tabular numeric telemetry.
- **Browser WASM + Optional Local Native Companion:** Start analyzing immediately with Stockfish WebAssembly inside a dedicated Worker, or connect the optional local Native Messaging companion to supervise native Stockfish, Leela Chess Zero (Lc0), and custom UCI engines.
- **Engine Lab:** Dynamic UCI capability discovery, explicit CPU/GPU backend badges, adjustable depth/nodes/time budgets, hash controls, and safe hardware power profiles (Quiet, Balanced, Performance).
- **Syzygy Tablebases:** Local WDL50/DTZ50 endgame probing for eligible positions with 7 or fewer pieces.
- **Local Training Arena & Game Library:** Practice positions against calibrated local difficulty presets, import/export PGN and FEN locally in IndexedDB, and review games with annotations.

### Transparent & Fair-Play First
ROOKAXIS is strictly for user-initiated study, post-game analysis, and local training. Analysis never starts silently in the background, and ROOKAXIS does not automate moves or bypass fair-play systems in live competitive online games.

### Privacy
All PGN games, analysis sessions, and preferences are stored locally on your device by default.

---

## 3. Chrome Web Store Privacy Tab — Justifications

- **Single Purpose Description:**
  `ROOKAXIS provides user-initiated chess position analysis, Multi-PV engine evaluation, local game study, and offline training tools inside the Chrome Side Panel.`

- **Permission Justifications:**
  - `sidePanel`: Required to render the ROOKAXIS Analysis Desk, Engine Lab, Training Arena, and Game Library in Chrome's Side Panel.
  - `storage`: Required to save user UI preferences, board themes, and engine configuration locally via chrome.storage.local.
  - `nativeMessaging` *(optional permission)*: Requested only when the user explicitly installs and enables the local ROOKAXIS Native Companion to run local Stockfish, Lc0, or custom UCI chess engines.

- **Data Usage Disclosure:**
  - Does this extension collect or transmit user data to remote servers? **No.** All PGN/FEN data and preferences stay local in IndexedDB and `chrome.storage.local`.

---

## 4. Uploaded Graphic Assets Mapping

| Chrome Web Store Slot | File in `chrome-web-store/` | Dimensions |
|---|---|---|
| Store Icon | `store-icon-128x128.png` | 128 × 128 px (PNG, transparent 16px margin) |
| Small Promo Tile | `promo-small-440x280.png` | 440 × 280 px (24-bit RGB PNG, no alpha) |
| Marquee Promo Tile | `promo-marquee-1400x560.png` | 1400 × 560 px (24-bit RGB PNG, no alpha) |
| Screenshot #1 | `screenshot-1-analysis-desk-1280x800.png` | 1280 × 800 px (24-bit RGB PNG, no alpha) |
| Screenshot #2 | `screenshot-2-engine-lab-1280x800.png` | 1280 × 800 px (24-bit RGB PNG, no alpha) |
