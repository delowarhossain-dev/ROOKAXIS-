# Antigravity Integration Prompt — ROOKAXIS Brand & Chrome Web Store Kit

Copy and paste the prompt block below directly into **Antigravity** inside your ROOKAXIS Chrome extension repository after extracting `rookaxis-chrome-webstore-kit.zip` into your project (e.g., inside a temporary folder `./rookaxis-chrome-webstore-kit/`).

---

```markdown
You are working on the ROOKAXIS Chrome Manifest V3 extension repository.
I have extracted the complete ROOKAXIS Brand & Chrome Web Store Asset Kit into `./rookaxis-chrome-webstore-kit/`.

Perform the following integration tasks step by step and verify the build at the end:

### 1. Wire Extension Icons & Brand Assets
- Copy all icon files from `./rookaxis-chrome-webstore-kit/extension-assets/public/icons/` (`icon-16.png`, `icon-32.png`, `icon-48.png`, `icon-128.png`, `icon-master-512.png`) into the extension's public icon directory (e.g., `public/icons/` or `apps/extension/public/icons/`).
- Copy the master brand logos from `./rookaxis-chrome-webstore-kit/extension-assets/brand/` (`knight-emblem-transparent.png`, `logo-horizontal-dark.png`, `logo-horizontal-light.png`) into the UI assets directory (e.g., `src/assets/brand/`).
- Update `manifest.json` (or WXT/Vite manifest config) using `./rookaxis-chrome-webstore-kit/extension-assets/manifest-icons-snippet.json` so that `name`, `short_name`, `description`, `icons` (`16`, `32`, `48`, `128`), and `action.default_icon` point to the new ROOKAXIS icons. Keep existing extension permissions/entrypoints intact unless they conflict with Manifest V3 best practices.

### 2. Apply ROOKAXIS Design System & Brand Tokens
- Import `./rookaxis-chrome-webstore-kit/extension-assets/tokens/extension-ui.css` globally in the Side Panel, Options, and Popup entry points, and store `./rookaxis-chrome-webstore-kit/extension-assets/tokens/design-tokens.json` in the design system/theme folder.
- Strictly enforce the ROOKAXIS brand palette and typography across all UI components:
  - Ink Graphite (`#111820`): Primary dark surfaces, app background, headings on light
  - Slate Navy (`#202C38`): Panels, cards, secondary surfaces
  - Chalk (`#F4F6F3`): Primary text on dark surfaces and light surfaces
  - Muted Steel (`#87949B`): Secondary text, thin dividers, quiet UI
  - Precision Lime (`#B7E36A`): Primary CTA button, active analysis line, active status dot ONLY (use sparingly — never for long body text)
  - Font: `"Plus Jakarta Sans", Inter, system-ui, sans-serif` (weights 600–800 headings, 400–500 body) with `font-variant-numeric: tabular-nums` on all evaluation scores, depth, nodes/s, and timers.
- Update the Side Panel header/navbar to render `logo-horizontal-dark.png` (or `icon-48.png` + `ROOKAXIS` wordmark) with at least 16% clear space, no drop shadows, no glows, and no stretching.

### 3. Enforce ROOKAXIS UX & Fair-Play Requirements
- Follow `./rookaxis-chrome-webstore-kit/docs/brand-guidelines.md` and `./rookaxis-chrome-webstore-kit/docs/ROOKAXIS-PRODUCT-BLUEPRINT.md`:
  - Show an explicit mode badge (`Analysis`, `Study`, or `Local Training`) in the top bar.
  - Show explicit engine state (`Idle`, `Analyzing`, `Paused`, `Error`) and active hardware backend (`WASM CPU`, `Native CPU`, `CUDA`, `cuDNN`, `ONNX`).
  - Keep all engine runs strictly user-initiated (Start / Pause / Stop). Never silently auto-run heavy CPU/GPU searches.
  - Use sentence case for buttons/controls; reserve all-caps strictly for `ROOKAXIS` and micro-labels.

### 4. Organize Chrome Web Store Release Assets
- Copy `./rookaxis-chrome-webstore-kit/chrome-web-store/` into `docs/chrome-web-store/` (outside `public/` so promo banners and store screenshots do NOT bloat the extension's runtime bundle!).
- Verify that the production build script excludes `docs/chrome-web-store/` from the final extension `.zip` package.

### 5. Verify & Report
- Run the project's typecheck and build command (e.g., `npm run build`).
- Confirm all icon paths in the built `manifest.json` resolve to existing files in `dist/`.
- Summarize every file added or modified.
```
