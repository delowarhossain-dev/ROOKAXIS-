# Rookaxis film studies

Two original chess shorts share pieces, surface materials and legal positions with the playground. The film section, hero and studies share titles and routes in [films.ts](../../../lib/films.ts). Each study begins at a decision, so a viewer can try the position without seeing the ending.

## Shot list

Times are in seconds. [beats.json](beats.json) is the edit list for both aspect ratios. The `contacts` array drives piece landings and synchronized impacts. [edit.js](edit.js) sets the cameras, positions, transitions and type for each shot. [stage.js](stage.js) draws the 3D scene. [graphics.js](graphics.js) composites the titles, captured interface and transitions at the delivery resolution.

| The price of a queen | Picture and sound |
| --- | --- |
| 0–4.2 | Camera pulls out from the queen’s crown. Air, felt and the first mechanical beat. |
| 4.2–15.7 | The clock starts. Four pairs of opening moves, ending with 4…g6. |
| 15.7–25.25 | The knight leaves f3 for e5. The bishop takes the queen on d1. |
| 25.25–28 | White to move. The viewer takes over here in training lesson 3. |
| 28–39.6 | Bxf7+, the forced Ke7 and Nd5#. Three synchronized impacts. |
| 39.6–49.9 | An actual Stockfish review of the sample game. Save a missed move, then solve it. |
| 49.9–61.4 | Daily puzzle, local variants, notebook branches and a club tournament form. |
| 61.4–65.4 | Rook and signal marks illustrate reconnection. Online play requires a game server. |
| 65.4–75.4 | Local study server, English and Bengali explanations, experimental model card. |
| 75.4–84 | The actual interactive board at move six, followed by the knight portrait. |

| The fourth choice | Picture and sound |
| --- | --- |
| 0–5.98 | F7 pawn portrait and the four ways to promote. Play from here in lesson 4. |
| 5.98–16.55 | Reset to the same position for queen, rook and bishop. Each leads to stalemate. |
| 16.55–21.45 | The knight promotion ends in checkmate. |
| 21.45–28 | Trace the check from f8 to h7 and return to the knight. |

The longer film uses the line `1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 g6 5. Nxe5 Bxd1 6. Bxf7+ Ke7 7. Nd5#`. The short starts at `8/4NPBk/5K2/8/8/8/8/8 w - - 0 1`. The builder replays SAN with chess.js and verifies the four promotions against the rules. The [lesson definitions](../../../lib/film-lessons.ts) remain the source of truth.

## Inputs and rights

- Six original GLB meshes, the grain image and the site's studio set come from the website. The existing 22-second film stays in its own pipeline.
- The screen images come from a fresh browser context on a disposable local application stack. Use the supplied example and local studies only. Engine scores, research metrics and the daily puzzle can change when recapturing.
- [sound.py](sound.py) synthesizes the stereo foley from impulses, damped resonances, deterministic noise and filtered air. No recordings, third-party music or generated stock clips enter the mix.
- The working composition uses Three.js, chess.js, GSAP and local font files for Inter Tight, Instrument Serif, Geist and IBM Plex Mono. The Bengali app capture uses the website typeface. See the corresponding installed package licenses. The web player ships standard video files and VTT tracks. It does not load the production editor or GSAP.

## Reproduction

Work from the website directory. The published site only needs the checked-in assets. For production, use a Chrome installation with WebGL, the website dependencies, Python with NumPy, Pillow and Playwright, and FFmpeg with libx264 and ffprobe on PATH. The renderer also accepts `FFMPEG` and `FFPROBE` executable paths.

```sh
npm ci
npm install --prefix output/tools/cinema --no-save gsap@3.15.0
python -m pip install numpy pillow playwright
python -B scripts/art/cinema/sound.py
```

For the longer film, run the full website dev service on port 3000 at the root path. Use disposable room and study databases. These PowerShell commands start the capture target.

```powershell
$env:CHESSMIND_DATABASE='cinema/film-study.sqlite'
$env:ROOMS_DATABASE='cinema/rooms.sqlite'
npm run dev -- --webpack -p 3000
```

In a second terminal, capture the screens and check the report before preparing the edit. To build only the underpromotion film, omit the capture and pass `--film fourth` to the renderer.

```sh
node scripts/art/cinema/capture.cjs
python -B scripts/art/cinema/render.py --mode prepare
python -B scripts/art/cinema/render.py --mode proof
python -B scripts/art/cinema/render.py --mode animatic
```

The four generated HyperFrames projects live in `output/cinema/{master,master-portrait,fourth,fourth-portrait}`. Each contains its own seekable composition and local assets. Review the 3 fps animatics, contact sheets and motion in the editor before a full render. Use the local HyperFrames CLI with `check`, `snapshot --review` or `preview` on each directory as needed. The final renderer seeks the exact same timeline at 30 fps in an isolated browser.

```sh
python -B scripts/art/cinema/render.py --mode render
python -B scripts/art/cinema/render.py --mode poster
python -B scripts/art/cinema/render.py --mode verify
npm test
```

The renderer caches encoded shots by scene inputs and resumes interrupted jobs. Select a cut with `--film queen --layout portrait --only-cuts 5,6`, then assemble a complete set with `--mode encode`. Use `--mode proof --times 2.46,23.9,38.6` for focused checks. Rebuild the static site after replacing any published asset. The published files live in `public/studio/`. Intermediate captures, editor projects, WAVs, animatics, frame proofs and render caches stay in the ignored output directory.
