# Chrome Web Store Pre-Submission Checklist — ROOKAXIS

- [ ] `manifest.json` uses `"manifest_version": 3` and declares `16`, `32`, `48`, and `128` icons pointing to `icons/icon-*.png`.
- [ ] Extension builds cleanly (`npm run build`) with zero console errors or remote code execution (MV3 CSP compliant).
- [ ] All bundled third-party engines (Stockfish / Lc0) include their respective GPL-3.0 license notices and source links in `docs/licenses/`.
- [ ] No broad `<all_urls>` host permissions are requested by default; any site-specific board reader is opt-in and restricted to permitted analysis/review views.
- [ ] Engine analysis is strictly user-initiated (Start / Pause / Stop) with a visible mode banner (`Analysis`, `Study`, or `Local Training`).
- [ ] Uploaded `store-icon-128x128.png`, `promo-small-440x280.png`, `promo-marquee-1400x560.png`, and both `1280x800` screenshots to the Chrome Web Store Developer Dashboard.
- [ ] Filled out Single Purpose, Permission Justifications, and Privacy Practices from `store-listing-copy.md`.
- [ ] Tested the packaged `.zip` build unpacked in `chrome://extensions` on both light and dark browser themes.
