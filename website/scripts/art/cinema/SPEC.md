# Rookaxis film studies

Five shorts produced here and the original 22-second film share pieces, surface materials and legal positions with the playground. The film section, hero and studies share titles and routes in [films.ts](../../../lib/films.ts). Each study begins at a decision, so a viewer can try the position without seeing the ending.

## Shot list

Times are in seconds. [beats.json](beats.json) is the edit list for both aspect ratios. The `contacts` array drives piece landings and synchronized impacts. [edit.js](edit.js), [passing.js](passing.js), [castle.js](castle.js) or [duet.js](duet.js) sets the cameras, positions, transitions and type for each shot. [stage.js](stage.js) draws the 3D scene. [graphics.js](graphics.js) composites the titles, captured interface and transitions at the delivery resolution.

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

| The vanishing pawn | Picture and sound |
| --- | --- |
| 0–7.8 | A pawn gathers from dust. Focus moves along the fifth rank from the stationary rook to its own pawn. |
| 7.8–11.4 | Black plays 24…d5. The camera marks the square the pawn crossed. |
| 11.4–15.4 | White to move. Start lesson 6 before the reveal. |
| 15.4–19.2 | The ghost on d6 marks the one-turn capture right. |
| 19.2–26.8 | White lands on d6. Black’s pawn dissolves on d5. Two clicks mark the cleared squares. |
| 26.8–32.6 | Follow the open rook line from a5 to h5. |
| 32.6–41.2 | Show the squares guarded by the white king and blocked by Black’s own pawns. Confirm the mate. |
| 41.2–46 | Return to the rook and invite the viewer to play. |

*The vanishing pawn* begins at `8/3p2K1/8/R3P2k/6pp/8/8/8 b - - 0 24`. After `24…d5` the builder checks for the en passant target and the unique mate `25. exd6#`. [dust.js](dust.js) samples the pawn’s triangles by surface area and binds 40,800 particles to the same plane as the lacquer cut. [lens.js](lens.js) uses scene depth and a 21-tap disk for the focus pulls. The WebGL passes run during production only.

| The last exit | Picture and sound |
| --- | --- |
| 0–8.4 | Trace the black king’s surface contours. Find the four pawns that surround it. |
| 8.4–16.2 | 35. Rf1+ and the only defence, 35…Kg2. The pawn wall comes into focus. |
| 16.2–23 | Rewind the felt and spring sounds with the two pieces. Pause at 20.8 in interactive mode. |
| 23–31.2 | 35. O-O#. A second, higher path takes the rook across the king. The two landings pan apart. |
| 31.2–39.9 | Trace all eight neighbouring squares, then return to the position before castling. |
| 39.9–50 | Compare the two continuations with matched cameras and invite the viewer onto the board. |

[The shot plan](CASTLE.md) sets the handoff at frame 624. A mesh section in [engrave.js](engrave.js) follows the actual black king. The builder checks both the rejected line and the unique mate. Gallery photographs come from non-spoiler frames of the finished wide edits, including the original 22-second film.

The longer film uses the line `1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 g6 5. Nxe5 Bxd1 6. Bxf7+ Ke7 7. Nd5#`. The promotion film starts at `8/4NPBk/5K2/8/8/8/8/8 w - - 0 1`. The builder replays SAN with chess.js and verifies the four promotions against the rules. The [lesson definitions](../../../lib/film-lessons.ts) remain the source of truth.

| Counterpoint | Picture and sound |
| --- | --- |
| 0–7.2 | Focus on a brass string and a felt hammer, then lift to the black knight. |
| 7.2–21.6 | Follow the first rank. Play 29…Nd3+ 30.Rf1 Rxf1#. One string rings, stops and rings again. |
| 21.6–29 | Rewind the mechanism. The viewer takes over as Black at 26.2 s, frame 786. |
| 29–42.2 | 29…Nb3#. Two distinct strikes sound together. Follow each checking path to a1. |
| 42.2–51.8 | Cross out two hypothetical defences. Explain why all three adjacent squares fail. |
| 51.8–56 | Return to the mechanism, invite the viewer to play lesson 8 and let the sound decay. |

[Counterpoint](COUNTERPOINT.md) uses cut gears, wound strings, hammers and metal shading from [instrument.js](instrument.js). The builder checks the unique mate and the forced reply in the longer line. The two edits keep the same square orientation and the same audio contacts.

## Inputs and rights

- Six original GLB meshes, the grain image and the site's studio set come from the website. The existing 22-second film stays in its own pipeline.
- The screen images come from a fresh browser context on a disposable local application stack. Use the supplied example and local studies only. Engine scores, research metrics and the daily puzzle can change when recapturing.
- [sound.py](sound.py) synthesizes the stereo foley from impulses, damped resonances, deterministic noise and filtered air. No recordings, third-party music or generated stock clips enter the mix.
- The working composition uses Three.js, chess.js, GSAP and local font files for Inter Tight, Instrument Serif, Geist and IBM Plex Mono. The Bengali app capture uses the website typeface. See the corresponding installed package licenses. The web player ships standard video files and VTT tracks. It does not load the production editor or GSAP.

## Reproduction

Work from the website directory. The published site only needs the checked-in assets. For production, use Node with native `node:module` `stripTypeScriptTypes` (tested with Node 26.15.1), a Chrome installation with WebGL, the website dependencies, Python with NumPy, Pillow and Playwright, and FFmpeg with libx264 and ffprobe on PATH. The renderer also accepts `FFMPEG` and `FFPROBE` executable paths.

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

In a second terminal, capture the screens and check the report before preparing the edit. For a standalone short, omit the capture and pass `--film fourth`, `--film passing`, `--film castle` or `--film duet` to each sound and renderer command. The default `--film all` processes all five. The renderer also accepts `--film both` for the earlier pair.

```sh
node scripts/art/cinema/capture.cjs
python -B scripts/art/cinema/render.py --mode prepare
python -B scripts/art/cinema/render.py --mode proof
python -B scripts/art/cinema/render.py --mode animatic
```

The ten generated HyperFrames projects live in `output/cinema/{master,master-portrait,fourth,fourth-portrait,passing,passing-portrait,castle,castle-portrait,duet,duet-portrait}`. Each contains its own seekable composition and local assets. Review the 3 fps animatics, contact sheets and motion in the editor before a full render. Use the local HyperFrames CLI with `check`, `snapshot --review` or `preview` on each directory as needed. The final renderer seeks the exact same timeline at 30 fps in an isolated browser.

```sh
python -B scripts/art/cinema/render.py --mode render
python -B scripts/art/cinema/render.py --mode poster
python -B scripts/art/cinema/render.py --mode verify
python -B scripts/art/cinema/stills.py
python -B scripts/art/cinema/audit_frames.py castle
npm test
```

The frame audit decodes the final MP4 in both layouts, counts identical neighbours and low-light frames (mean channel value below 4 on a 0–255 scale), then writes a review sheet with two samples per shot. Pass a different film ID to inspect another edit.

The renderer caches encoded shots by scene inputs and resumes interrupted jobs. Select a cut with `--film queen --layout portrait --only-cuts 5,6`, then assemble a complete set with `--mode encode`. Use `--mode proof --times 2.46,23.9,38.6` for focused checks. Rebuild the static site after replacing any published asset. The published files live in `public/studio/`. Intermediate captures, editor projects, WAVs, animatics, frame proofs and render caches stay in the ignored output directory.
