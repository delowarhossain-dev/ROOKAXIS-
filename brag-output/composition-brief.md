# Hyperframes Composition Brief: ROOKAXIS

Create a polished 20-second, 1920×1080, 30fps launch film in `composition/`.
Render `brag.mp4`, select `brag.jpg`, and use `brag-plan.md` as the creative contract.

Primary source: `website/components/play/Desk.tsx`, `PlayGame.tsx`, `Review.tsx`,
`website/components/ChessPieceSvg.tsx`, `website/app/play/play.css` and globals.css.
Use the real SVG piece geometry and the actual Play / Practice / Review tool names.
The film recreates the local chess flow for legibility; it is not a screen recording.

Copy: “One board. Your next move.”; “Make a move. Keep the game.”;
“Play. Practice. Review.”; “A clearer view of chess.”; “Open the chess workspace”.
CTA: https://delowarhossain-dev.github.io/ROOKAXIS-/play/

Brand: #0b0c0b ground, #f2f3ed paper, #c3f952 acid, #b1b3ad muted.
Use local Geist and Instrument Serif font files and preserve their OFL notices.
The LOOK line and all four scene timings are in the plan.

Audio is intentionally silent: no music, SFX or voice. No model APIs, protected
external media or usage/feedback submissions. Render on GitHub's free runner;
the user explicitly requested GitHub work and unattended completion.

Use native Hyperframes sub-compositions and paused GSAP timelines. Perform the
full `check --json` gate with real browser, layout and nonzero contrast coverage,
review snapshots, then render and verify decoded output with ffprobe. A valid
output is exactly 1920×1080, 30fps and 600 frames / 20 seconds. Replace frame zero
with the selected settled poster without adding a frame or changing timing.

Do not depict hosted live accounts, persistent online matches, trained AI inference,
quality metrics or extension features. Static Pages hosting is the actual CTA.
