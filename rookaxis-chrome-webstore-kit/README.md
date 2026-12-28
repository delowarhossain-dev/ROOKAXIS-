# ROOKAXIS — Chrome Web Store & Brand Asset Kit

Everything you need to brand your ROOKAXIS Chrome Manifest V3 extension and publish it on the Chrome Web Store.

## Folder Contents

1. **`extension-assets/`** — Drop directly into your extension codebase:
   - `public/icons/`: Pixel-accurate `16x16`, `32x32`, `48x48`, `128x128`, and `512x512` PNG icons.
   - `brand/`: Transparent knight emblem, light & dark horizontal logo lockups, and full brand board.
   - `tokens/`: `design-tokens.json` and `extension-ui.css`.
   - `manifest-icons-snippet.json`: Ready-to-merge Manifest V3 icons & metadata block.
2. **`chrome-web-store/`** — Upload directly to the Chrome Web Store Developer Dashboard *(do NOT ship inside your extension's `dist/` bundle)*:
   - `store-icon-128x128.png` (128×128 with CWS 16px transparent margin)
   - `promo-small-440x280.png` (440×280 RGB PNG)
   - `promo-marquee-1400x560.png` (1400×560 RGB PNG)
   - `screenshot-1-analysis-desk-1280x800.png` (1280×800 RGB PNG)
   - `screenshot-2-engine-lab-1280x800.png` (1280×800 RGB PNG)
   - `store-listing-copy.md` (Title, Summary, Description, Privacy & Permission Justifications)
   - `cws-submission-checklist.md`
3. **`ANTIGRAVITY-INTEGRATION-PROMPT.md`** — Copy-paste prompt for **Antigravity** to wire all assets, manifest icons, and CSS tokens automatically into your extension project.
4. **`docs/`** — Full `brand-guidelines.md` and `ROOKAXIS-PRODUCT-BLUEPRINT.md`.
