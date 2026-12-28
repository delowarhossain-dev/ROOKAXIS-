# ROOKAXIS — Brand Guidelines

**Category:** Chess engine / analysis / training browser extension  
**Positioning:** Precision chess intelligence, presented with calm and clarity.  
**Tagline:** Think. Analyze. Improve.

## Brand idea

ROOKAXIS combines the chess rook's disciplined geometry with an axis: a reference point for evaluating every position. The signature symbol is a sculpted chess knight, not a literal rook; it represents calculation, creativity, and the ability to see beyond the obvious move.

## Personality

- Precise, calm, capable, transparent.
- Technical without looking like a terminal.
- Premium and professional, never arcade-like.
- No noisy gradients, neon overload, or ornamental gaming effects.

## Core palette

| Token | Hex | Use |
|---|---|---|
| Ink Graphite | `#111820` | Primary dark surfaces, icon base, headings |
| Slate Navy | `#202C38` | Panels, secondary surfaces |
| Chalk | `#F4F6F3` | Light surfaces and reversed text |
| Muted Steel | `#87949B` | Secondary text, dividers, quiet UI |
| Precision Lime | `#B7E36A` | Primary action, selected line, status accent |

Use lime sparingly: one primary action or one important data state per visual region. Do not use it for long text.

## Typography

- **Primary:** Plus Jakarta Sans (600–800 for headings, 400–500 for body).
- **Fallback:** Inter, system-ui, sans-serif.
- **Numeric/engine telemetry:** `font-variant-numeric: tabular-nums`.
- Use sentence case in controls. Keep all-caps for the wordmark and short micro-labels only.

## Logo rules

- Keep clear space around the icon equal to 16% of the icon width.
- Minimum standalone icon size: 16 px (simplified raster export); use 32 px and above where possible.
- Do not add outlines, glows, drop shadows, or extra chess pieces to the mark.
- Use the dark-background icon on light surfaces only when a separate background is not required; use the app icon for browser/app tiles.
- Never stretch or skew the mark.

## UI design direction

- Compact but breathable extension panel; 12–16 px corner radius.
- Thin separators, minimal shadow, crisp board coordinates.
- Board is the visual anchor. Analysis and engine telemetry sit beside it, not above it.
- Show engine state explicitly: Idle, Analyzing, Paused, Error.
- Display whether inference is CPU or GPU-backed; never claim GPU acceleration unless the selected engine reports it.
- Keep analysis transparent and user-initiated, with a visible mode label.

## Product promise

Strong analysis, understandable options, and training that makes the player better. Rookaxis is not designed to secretly automate competitive online play or bypass fair-play systems.
