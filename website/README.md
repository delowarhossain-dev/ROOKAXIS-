# Rookaxis website and chess playground

A standalone Next.js static website for discovering and downloading the Rookaxis browser extension, with an interactive chess playground. All source, assets and build output belong to this `website` directory. The website does not need access to the extension's source files.

The [master engineering specification](docs/engineering/README.md) records audits, implemented database/ERD, Rust/realtime, product/API contracts and all 40 AI documents. Its first implementation adds research-registry DDL, strict offline tools, lexical retrieval and a bilingual benchmark/report. [Validation](docs/engineering/foundation-validation.md) separates local evidence from remaining model comparison, human review and serving activation.

GitHub runs the platform quality checks, disposable full-stack recovery rehearsal and verified image publication. Pages deploys only the tested artifact from a successful main run. See [GitHub delivery](docs/github-delivery.md) for workflow gates, image deployment, rollback and the static/dynamic hosting boundary. The [film notes](docs/film-production-brief.md) document the six films, their interactive lessons and the remaining device checks.

## Run locally

Use Node.js 22.16 or newer (with the built-in [`node:sqlite` module](https://nodejs.org/api/sqlite.html)) and run these commands **inside `website`**:

```sh
npm ci
npm run dev
```

Open <http://localhost:3000/> or <http://localhost:3000/play/>. Development starts an additional local service for guest game rooms and ChessMind study requests.

The development server also accepts <http://127.0.0.1:3000/> for local previews, including Hot Reload.

### Browser extension hydration warnings

If React's hydration diff lists `bis_skin_checked`, `bis_register` or `__processed_…` attributes, a browser extension has modified the page before React loaded. An accompanying error from `chrome-extension://…/executors/200.js` belongs to that extension. These attributes and scripts are not emitted by this website.

Verify in a Guest browser window without extensions. For the affected profile, use the extension ID in the error to identify it in `chrome://extensions/` or `edge://extensions/` with Developer mode enabled, then restrict that extension's site access for the local preview and reload. This does not require changing the Rookaxis extension or the website's hydration checks.

```sh
npm test
npm run typecheck
npm run build
npm start
```

The production build creates `out/`. The included preview serves it at <http://127.0.0.1:4173/> and runs guest rooms on the same server. Build before starting the preview. `npm test` covers chess rules, import/export, clocks, saved data, move classification and real WebSocket room clients.

Neither `dev` nor `build` packages, reads or changes the extension. The legacy `package:ext` command is unrelated to this website workflow and should not be run for website development.

## Account platform and current neural research

The Docker platform adds recoverable accounts, verification/reset email, casual and verified rated human matchmaking, invitations, authoritative Rust games, durable game events, Glicko-2 ratings, account archives, blocking, reports and operator review. Start it from `website/` with `npm run platform:setup` followed by `npm run platform:up`.

Open <http://localhost:8080/play/?mode=online>. Local verification and reset emails appear at <http://localhost:8025>. Docker Desktop needs a working Linux engine; the first build downloads substantial dependencies. See [the platform runbook](docs/platform-runbook.md) for architecture, backup/restore, validation and public-launch requirements. The `dev` and `start` commands below retain the separate lightweight guest companion; the Docker gateway is the account platform entry point.

An original **751,121-parameter residual policy/mistake network** was trained on a bounded Lichess CC0 corpus. The recorded run used 2,921 training and 579 held-out positions. Top-1 agreement was 10.36% versus a 9.67% frequency baseline; top-3 was 25.56% versus 19.52%. Mistake Brier was .1534 versus .1411 (lower is better), so the candidate **is not promoted**. The research tab exposes actual evaluation metadata while the worker keeps candidate inference disabled. No Elo or coaching-quality claim follows from these measurements.

A separate Qwen2.5-0.5B LoRA experiment adapts an existing base model using original bilingual fact packets. It remains withheld from live answers pending generation evaluation and human review. Private artifacts stay in ignored `.data/chessmind-v2/`; static exports contain no weights or contributions. The live account study service uses verified Stockfish and curated English/Bengali lessons. See [current research notes](docs/chessmind-research.md) for implementation and limits.

## Study on GitHub Pages

Open [ChessMind](https://delowarhossain-dev.github.io/ROOKAXIS-/play/?mode=coach) or choose **Ask ChessMind** at a move in Analysis. Explore [the queen sacrifice](https://delowarhossain-dev.github.io/ROOKAXIS-/play/?mode=coach&n=3&board=studio), [underpromotion](https://delowarhossain-dev.github.io/ROOKAXIS-/play/?mode=coach&n=4&board=studio), [the smothered mate](https://delowarhossain-dev.github.io/ROOKAXIS-/play/?mode=coach&n=5&board=studio), [an en passant discovery](https://delowarhossain-dev.github.io/ROOKAXIS-/play/?mode=coach&n=6&board=studio), [a castling mate](https://delowarhossain-dev.github.io/ROOKAXIS-/play/?mode=coach&n=7&board=studio) or [double check](https://delowarhossain-dev.github.io/ROOKAXIS-/play/?mode=coach&n=8&board=studio) from the film collection.

- Choose **Explain position** or **Make a plan** to compare up to three legal continuations with English or Bengali notes. Scores use White’s point of view.
- Select a line, then use the move strip, board controls or arrow keys. **Back to position** or Escape discards the preview. **Keep moves** applies just the steps you have reached. The study report can be downloaded as JSON.
- On a `.github.io` host with no configured study endpoint, Stockfish 19 runs in a browser worker. The browser downloads the engine when needed. Imported positions and reports stay on that device. There are no shared jobs, contributions or neural predictions in this edition.
- On service-backed sites the original study API remains authoritative. Service failures, access refusals and URL parameters cannot enable browser coaching on those sites.

## Legacy companion ChessMind workflow

This section describes the separate SQLite/Node preview and its original Tiny Policy. Its synthetic benchmark and guest identity are independent of the Docker account platform and residual CNN described above.

On the Node companion, open `/play/?mode=coach` or choose **ChessMind** in the playground. This edition combines isolated server-side Stockfish analysis, original English/Bengali rule-grounded explanations, and an experimental original neural move ranker. There is no language model or external AI provider connected. The **Our model** tab shows the active model's real evaluation; **Your data** manages explicit, revocable training contributions. Study requests never become training examples automatically.

Train the initial model once on the original synthetic teaching trajectories, then start the website:

```sh
npm run ai:train
npm run ai:evaluate
npm run dev
```

The CPU training command records weights, settings, dataset fingerprint, separate training/validation groups and evaluation in the private ignored `.data/chessmind/models/` directory. Keep this directory on the server; static exports never include weights or training contributions. A fresh checkout needs `ai:train` before a learned policy is available; Stockfish study analysis still works without it. Evaluation measures agreement with synthetic teaching moves, with no Elo or human-strength claim.

For production preview, run `npm run build` and `npm start`; both rooms and ChessMind use the same origin. A static host cannot run the study API. GitHub Pages has the device edition described above. The development launcher configures its companion service automatically. `NEXT_PUBLIC_CHESSMIND_URL` can override the study endpoint at build time, but a separate production origin needs a properly configured gateway, credentialed origin policy and session cookies. Prefer the included same-origin server.

Opt-in game contributions are normalized into legal main lines without names, headers or comments. Operators can run `npm run ai:export` and then `npm run ai:train -- --input .data/chessmind/approved-games.json` to include currently approved sources. Use the same `CHESSMIND_DATABASE` as the serving process; its production default is `chessmind/service.sqlite` and development default is `chessmind/dev-service.sqlite`, both under `.data/`. Withdrawal redacts the source, excludes future exports, and disables any affected model at inference until retraining. Delete stale private export files after withdrawal. Guest identity expires after 30 days; these controls do not provide account synchronization.

`npm run test:ai` covers input validity, legal engine lines, reproducible training, dataset separation, consent withdrawal, private jobs and the live-game assistance gate. It also runs as part of `npm test`. See [the implementation and release notes](docs/chessmind-implementation.md) for the architecture, API, operating limits and remaining platform launch work.

## Included experience

- English and Bengali homepage with a cinematic chess atelier: a single Three.js canvas switches between Knight, King and Rook, with reflected studio lights, a quiet chess grid, contact shadows, keyboard rotation and touch dragging. Hero copy and the download action are visible immediately.
- The hero renders only when visible, the tab is active and the film is closed; it settles after interaction. DPR is capped at 1.5 on desktop and 1.25 on small screens. Touch devices and Data Saver users see a matching poster until they tap or deliberately drag. Reduced motion removes the light sweep and pointer parallax; missing WebGL keeps posters and piece selection usable.
- Six original chess films run for 4 minutes 46 seconds. Each has a wide and portrait cut, WebVTT captions in English and Bengali, and a playable handoff. The hero opens a cinema dialog. The film section plays inline. No MP4 loads until the viewer starts a film or selects a chapter. Each screening starts muted and pauses when hidden. Sound, captions and playback position follow the viewer into cinema view. The player includes retry and a direct file link on failure.
- A longer editorial narrative: a perspective scene, a four-chapter sticky study of Légal’s mate, an interactive extension-to-playground workflow, and the learning principles behind the browser desk. Every illustrated position follows legal moves. Chapter buttons and scrolling update the study board; all three workflow steps change the layered browser illustration. Examples are clearly labelled as authored illustrations.
- Scroll-triggered entrances, hero depth, perspective-grid parallax, board transitions, layered workspace motion and a reading-progress line. Content stays visible without animation. Reduced motion removes the entrances and parallax, and scroll updates use passive listeners with one scheduled animation frame.
- A four-tab feature desk for game review, engine profiles, openings and the bilingual coach. Arrow keys, Home and End move between tabs; the opening preview has all 26 opening families and working move controls. The engine profiles are illustrative; Stockfish runs in the separate playground.
- A playable homepage mating challenge with a three-step progress rail, hints, reset and a next-puzzle action. On phones, the board comes before its controls so the full position is visible sooner. Four explained mode links and a direct playground entrance connect the homepage to the existing chess desk.
- A browser-specific installation guide with a clearly marked extension-manager diagram, release/checksum details and clipboard actions. Small screens offer a desktop download link to copy and a play-in-browser alternative. The bilingual navigation distinguishes the homepage puzzle from the full playground; FAQ answers include related actions and keep collapsed links out of keyboard focus.
- Computer games with the independently installed Stockfish 19 lite single-thread WASM engine, five strength settings, local two-player games and six clock options.
- Twelve mating puzzles and twenty-six opening drills, playable from either side, with hints, progress and practice streaks.
- PGN/FEN imports, interactive analysis, up to five engine lines, full-game evaluation graph, move classification, per-side accuracy, key-moment navigation, variations, PGN export and a browser-local library.
- Guest invite rooms, matching by time control, spectators, draw offers, resignation, rematches and reconnect. The server validates legal moves and owns the clocks. SQLite stores confirmed moves, clocks, seat ownership and rematch rounds before acknowledgement, so rooms survive server restarts. Reconnect keys stay in the tab's session storage; the private server database retains them for reconnect validation.
- Online room history keeps the latest 20 completed rounds for up to seven days, with PGN download and analysis handoff. **Join → Find past rounds** retrieves games by room code even after the live room expires. Analysis stays disabled for a seated player during their live game. History is visible to anyone with its room code, just like spectators; reconnect keys are never included.
- Studio 3D: the film's original sculpted pieces on a physical perspective board with ivory/graphite finishes, frame inlay, studio lighting, contact shadows, legal-move markers and animated moves. Tap, drag and keyboard controls share the same camera projection. Four palettes, coordinates, board flip and a keyboard-contained focus view are available. The renderer settles between interactions and falls back to a fully playable Classic 2D board when WebGL is unavailable or lost.
- A chess lobby connects Play, Online, Variants, Puzzles, Training, Openings, Tournaments, Studies, Analysis and Library. It shows actual activity saved in this browser, the daily authored puzzle and recent games. `/play/` opens this lobby; existing mode links and the film's Studio link remain supported.
- Nine local two-player rulesets: Standard, Chess960 (all 960 Scharnagl positions), Crazyhouse with reserves and drops, King of the Hill, Three-check, Antichess including king promotions, Atomic, Horde and Racing Kings. Each has its own legal moves and victory rules, replay, undo, FEN import, full JSON save/restore, PGN export and browser-local autosave. In this studio, castling uses king onto own rook. Variants are local; online rooms currently use standard chess.
- Tactics sprint with 3-minute, 5-minute and untimed survival sessions, three lives, no repeated puzzles within the 12-position collection, recent scores and personal bests. Coordinate training offers 30-second sessions from either side. These are device-local training scores, not ratings.
- Local club tournament organizer for 3–16 players: round robin or club Swiss, byes, result entry, locked earlier rounds, standings, Buchholz and Sonneborn–Berger, plus JSON import/export. Club Swiss is an independent score/color/rematch-aware organizer, not certified FIDE Dutch pairing. It does not run server-side events or award ratings.
- Study notebooks with chapters, per-position comments, replay, independent variation chapters, custom FEN/PGN chapters, a legal-position editor, engine-analysis handoff, multi-game PGN export and JSON backup/restore. Up to 12 notebooks and 24 chapters per notebook are stored in this browser. JSON retains notebook comments; PGN imports currently import the main line and starting position.

The download action points to the existing public GitHub release ZIP. Version and checksum metadata live in `public/downloads/package-meta.json`. No extension bundle is generated or copied by the website build.

## Play the film board and review a game

Open `/play/?board=studio` for the cinematic board. Use board settings to switch to Classic 2D. Studio links explicitly request 3D and keep the playable fallback if WebGL is missing.

| Film | Watch | Play the position |
| --- | --- | --- |
| The price of a queen · 84 s | `/?film=queen#film` | `/play/?mode=training&n=3&board=studio` |
| The fourth choice · 28 s | `/?film=fourth#film` | `/play/?mode=training&n=4&board=studio` |
| A queen for a square · 22 s | `/?film=square#film` | `/play/?mode=training&n=5&board=studio` |
| The vanishing pawn · 46 s | `/?film=passing#film` | `/play/?mode=training&n=6&board=studio` |
| The last exit · 50 s | `/?film=castle#film` | `/play/?mode=training&n=7&board=studio` |
| Counterpoint · 56 s | `/?film=duet#film` | `/play/?mode=training&n=8&board=studio` |

Enable **Pause and solve** before or during a film, or open [The vanishing pawn in interactive mode](https://delowarhossain-dev.github.io/ROOKAXIS-/?film=passing&solve=1#film). The player stops before the answer. Play on the board, switch to Studio 3D, or choose **Continue film** at any time. The original video keeps its position, sound and captions. Skipping past the answer leaves playback uninterrupted. **Try the position** opens the board manually. Replaying the question re-enables the automatic pause.

In [The last exit](https://delowarhossain-dev.github.io/ROOKAXIS-/?film=castle&solve=1#film), try checking with the rook first. Black plays the only legal reply. **Try again** restores the original castling rights. In Training you can also open the attempted line in Analysis. Studio and Classic animate the two pieces of a castle together.

In [Counterpoint](https://delowarhossain-dev.github.io/ROOKAXIS-/?film=duet&solve=1#film), play Black. A mechanism with two strings tracks a rook and a knight. Compare the slower forced mate with the immediate finish. Ask ChessMind why blocking the rook fails against the double check. The handoff, replay and study all start from Black’s perspective.

The in-film board and **Training → Film studies** share hints, forced replies and progress on this device. Solving a position without hints or mistakes earns a checkmark. The film selector shows progress across tabs and **Next unsolved film** skips completed positions. **Start over** gives you a fresh attempt. Complete a study in Training to examine the full line in Analysis. The separate “My mistakes” queue at `/play/?mode=training&n=2` takes legal alternatives saved from completed game reviews and stores progress on the device.

[My finishes](https://delowarhossain-dev.github.io/ROOKAXIS-/play/?mode=training&n=90) builds a private practice round from the last 100 games saved in this browser. It replays each candidate, accepts only actual mates and groups identical positions. Play either side in Classic or Studio. **My losses** puts you in the opponent’s seat. Local two-player and imported games appear under **All games**. Account archives offer an explicit save action on deployments with an account service.

The first legal attempt, hint or reveal schedules a review. A miss or assistance sets a ten-minute retry. Unassisted success when due advances the interval to one, three, seven, fourteen and then thirty days. Skipping leaves the schedule alone. A round offers a retry of missed and skipped positions. Removing a game removes its practice record along with its saved review.

After playing, choose **Review & classify moves**, then **Review game** in Analysis. Finished games also offer **Analyse game**. You can import a PGN instead. Review runs the local Stockfish engine with up to depth 15 and 650 ms per search, comparing two candidates and using a root-restricted search when the played move is outside those candidates. A progress bar, Stop action and partial results are available. Classification runs in the study workspace, including for previously completed online games.

Move labels are Rookaxis study heuristics, not Chess.com's proprietary classification or accuracy system. From the mover's perspective, expected score is `(1 + tanh(cp / 500)) / 2`. Loss is the decrease in that score in percentage points:

| Label | Rule |
| --- | --- |
| Best | Matches Stockfish's top root move at the completed search depth. |
| Excellent / Good | Loss at most 2 / 5 percentage points. |
| Inaccuracy / Mistake / Blunder | Loss at most 10 / 20 / above 20 points. Missing a forced mate is at least a Mistake; newly allowing forced mate from a position that was not already hopeless is a Blunder. |
| Brilliant | A top non-pawn, non-king, non-promotion move offers at least 2 material points after the current capture and best immediate legal recapture, retains at least 45% expected score, and beats the next candidate by 5 points. Both candidate lines and the played line need depth 12 or more. |
| Forced | Only one legal move; takes precedence over other labels and is excluded from accuracy. |

Per-side move accuracy averages `100 × exp(-loss / 25)` over eligible moves. An empty eligible set displays a dash. Scores are shown from White's view. These metrics are for study; they are neither Elo ratings nor calibrated win probabilities. Deeper analysis can change labels, and the sacrifice heuristic does not replace a complete human explanation. The review panel discloses these rules in English and Bengali.

### Saved reports and Insights

Once a review finishes, **Save report** keeps an imported game with its analysis. Games already in the Library get their completed report automatically. Stopping a new review leaves the previous complete report in place. Select the grade next to the board to read the explanation.

Open **Library → Insights** at `/play/?mode=library&n=1`. “My games” includes decisions from finished computer and online games where your side is known. White and Black include imported studies and local games too. The chart shows individual moves for one game and per-game accuracy for multiple games. The headline averages all eligible decisions. At ten games you can compare the latest five against the preceding five. Select a mistake to reopen the precise move or choose **Practise** to start one move earlier.

Reports stay in this browser. The library keeps up to 100 games and prioritises the newest 24 complete reports within a 480,000-character budget, subject to available storage. Report evidence includes scores and up to five plies of the top continuation. Older reports can be regenerated. Deleting a saved game removes its report. Positions explicitly sent to Training have their own history.

### Make a game film

Open **Watch game film** from the end of a standard game, **Analysis**, or a game in your **Library**. Import a PGN in Analysis to use your own moves. Try the supplied studies at `/play/?mode=analysis&replay=queen`, `replay=square`, `replay=fourth`, `replay=passing`, `replay=castle` or `replay=duet`. These links contain a lesson ID only. Your own game, its report and video stay on the device.

Use **K** for play or pause, the left and right arrow keys to step through moves, and Home or End for the titles and result. The timeline also accepts touch. **Study this position** opens the original game at the last completed move. Only completed reviews add Stockfish move labels. A clip that stops before the last move omits the outcome.

After a checkmate, choose **Find the finish** on the result screen or in the film editor. The board opens one move before mate with the attacking side at the bottom. Any legal checkmate works. If your move allows a reply, play it on the board or undo it and retry. The reply is one legal example. After mate, select a square around the king to see which piece blocks or guards it. Hints, attempts and alternate finishes leave the original moves, grades and training progress untouched. **Back to film** keeps your edits.

**Create puzzle clip** selects the recorded final move and gives viewers five seconds to find it. For longer clips that include checkmate, set **Thinking time** to 5 or 10 seconds. Both the preview and the download hold the exact pre-mate position for that long at every speed, without move labels, highlights or grades. Enable sound for a stereo clock tick. Trim the ending away or choose **Off** to remove the countdown. Try [the last move of the castling study](https://delowarhossain-dev.github.io/ROOKAXIS-/play/?mode=analysis&replay=castle).

Enable **Explain mate** on [the double-check clip](https://delowarhossain-dev.github.io/ROOKAXIS-/play/?mode=analysis&replay=duet) or any game that ends in a verified checkmate. Six seconds before the score show how the checks reach the king and which escape squares are blocked by friendly pieces (−) or guarded by the other side (+). Use the arrow keys to pause on either diagram. The explanation works with the countdown, both camera orientations and the downloaded video. Trimming away the mate removes both extras.

Choose the first and last moves, orientation, camera, speed and crop. Names start hidden. Enabling sound includes a stereo track in the download. Reduced motion starts with a fixed view, and unsupported 3D falls back to a 2D board. **Export video** checks the browser for an MP4 or WebM encoder, then renders at 30 frames per second. Landscape offers 1280 × 720 or 1920 × 1080, and portrait uses 960 × 1200. The 90-second export limit bounds in-memory video and audio data. Longer games can play in full. Keep the dialog open until the download link appears.

The encoder loads [Mediabunny 1.66.8](https://github.com/Vanilagy/mediabunny) on demand. The unmodified package is distributed under MPL-2.0. Its [source and license](https://www.npmjs.com/package/mediabunny/v/1.66.8) are available in the published package.

## Configuration

Set public variables **before `npm run build`**; Next.js embeds them in the exported application. The preview server also needs `NEXT_PUBLIC_BASE_PATH` when the build uses a prefix.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_BASE_PATH` | Optional directory prefix, such as `/ROOKAXIS-`. Leave empty for a root domain. |
| `NEXT_PUBLIC_SITE_URL` | Absolute public URL, including a trailing slash and any base directory, for social metadata. |
| `NEXT_PUBLIC_GITHUB_REPO` | Optional GitHub owner/repository for release links. Defaults to `delowarhossain-dev/ROOKAXIS-`. |
| `NEXT_PUBLIC_ROOMS_URL` | Optional absolute `wss://` guest room endpoint for a separately hosted backend. Leave empty for same-origin discovery. |
| `ROOM_ORIGINS` | Comma-separated allowed webpage origins for WebSocket connections. Same-origin requests are allowed automatically. Needed when the frontend is on another origin. |
| `ROOMS_DATABASE` | Optional SQLite filename, relative to `website/.data/`, e.g. `preview.sqlite`. Must remain inside `.data/`; public and export directories are rejected. Defaults to `rooms.sqlite` in production and `dev-rooms.sqlite` in development. |
| `HOST` | Production preview bind address. Defaults to `127.0.0.1`; use `0.0.0.0` behind your hosting proxy when appropriate. |
| `PORT` | Production preview port, default `4173`. Also accepted by the development launcher. |

For example, in PowerShell:

```powershell
$env:NEXT_PUBLIC_BASE_PATH = '/ROOKAXIS-'
$env:NEXT_PUBLIC_SITE_URL = 'https://your-account.github.io/ROOKAXIS-/'
npm run build
npm start
```

Remove those environment variables before rebuilding for a root URL.

## Static hosting and online games

Upload the **contents of `out/`** to a static host. Keep `.nojekyll` when using GitHub Pages. The homepage, downloads, computer games, local games, puzzles, drills, library and analysis work without an application server. The default GitHub Pages build also offers on-device ChessMind study. Serve `.wasm` as `application/wasm`, `.glb` as `model/gltf-binary`, `.vtt` as `text/vtt` and `.mp4` as `video/mp4`. Byte-range support allows film seeking.

Live rooms require a running Node.js WebSocket service. `npm start` provides the website and the endpoint at `[basePath]/rooms`. A reverse proxy must forward WebSocket upgrades; use HTTPS/WSS for a public site. For a separate static frontend, build with `NEXT_PUBLIC_ROOMS_URL=wss://your-backend.example/rooms` (including its base path if used) and set `ROOM_ORIGINS` on the backend to the frontend origin. Without a configured backend, static hosting displays an offline state for online rooms.

The included development and production launchers use separate durable SQLite databases in the ignored `website/.data/` directory. Keep that directory on persistent local storage. WAL mode with full synchronization commits each accepted game mutation before sending confirmation; completion saves the room snapshot and archive in one transaction. If storage fails, the room service closes its connections and refuses further acknowledgements rather than pretending moves were saved. A malformed or incompatible database stops startup without silently resetting games.

On restart, the server legally replays the stored moves, preserving repetition history, castling and en passant. Clocks continue during downtime. Connected seats become disconnected; a clean shutdown records the shutdown time, while crash recovery uses the last durable server heartbeat or later room mutation. Already-disconnected seats retain their original deadline. Players have 90 seconds to reconnect with their existing tab key. Expired clock and disconnect deadlines are resolved in chronological order before play can resume. Closing the tab or clearing session storage can lose a guest's reconnect key.

Waiting rooms expire after 30 minutes without activity, active rooms after two hours without activity, and finished rooms after 24 hours without activity. The archive retains at most 20 completed rounds per code for seven days from each round's finish. Keep the code to retrieve that archive without rejoining a live room; download PGNs for longer retention. Database files include display names, legal move histories, results, timing and private reconnect keys. Store them privately; the static server serves only `out/`. To make a consistent backup, stop the room service cleanly before copying its database; do not copy a live SQLite file without its WAL state.

A database lease permits one authoritative process per file, with a five-second heartbeat and a 15-second crash takeover interval. A second live owner is rejected and a superseded process cannot write again. Deploy one room instance per database; this is not shared multi-instance matchmaking. Development and production defaults can run simultaneously. When validating another preview, give it a distinct `ROOMS_DATABASE` and port.

The standalone `npm start` room server supports casual guest play. Use the separate account platform stack described above for verified accounts, persistent ratings, authoritative matchmaking, reports and account game history. Shared online tournaments, clubs/chat and production anti-cheat operations remain future work. The local tournament organizer does not connect its results to online rooms. The library, notebooks, events, settings and training progress belong to the current browser, with no cloud synchronization. Unsaved analysis survives mode changes within the page session. Rookaxis has no official FIDE affiliation or rating service.

## Framer

The live source is a Next.js/React application with `motion/react` and Three.js. It has not been published to a Framer account. To embed the hosted application in a Framer page, use [the supplied Code Component](integrations/framer/Rookaxis.tsx) and [its setup guide](integrations/framer/README.md). This embeds the application; it does not convert the source into editable Framer layers.

The films use original scene code under `scripts/art/`, the website’s own meshes and synthesized sound. Production used no Higgsfield credits or external footage.

## Recreate the hero and film media

The checked-in media works without Python. See the [cinema source guide](scripts/art/cinema/SPEC.md) for the 84-second, 28-second, 46-second, 50-second and 56-second films, and the [verification notes](scripts/art/cinema/REVIEW.md) for their delivery checks.

To regenerate the original 22-second film and the hero posters, install Python with NumPy, Pillow, Playwright and `imageio-ffmpeg` (or provide an `FFMPEG` executable), plus a local Chrome installation. Run from `website/`:

```sh
python scripts/art/atelier-posters.py
python scripts/art/film.py --proof
python scripts/art/film.py --proof --portrait
python scripts/art/film.py
python scripts/art/film.py --portrait
```

The scripts use an isolated local origin, local fonts and original chess models. Proof sheets go to `output/film/contact-landscape.jpg` and `contact-portrait.jpg`. Final MP4 and WebP files go to `public/studio/`; the 22-second landscape video is limited to 9 MiB, portrait to 6 MiB, and each of its posters to 150 KiB. The renderer checks these budgets before accepting its output. Rebuild the website after regenerating assets.

## Assets and licenses

- Original chess meshes, posters, film, foley and UI effects: `public/studio/`, `scripts/art/` and `lib/audio.ts`. The films use original sound effects without a music track.
- Stockfish.js 19.0.2 / Stockfish 19: GPL v3. `prepare:engine` copies the independent npm package's lite single-thread JS/WASM and `Copying.txt` into `public/engine/`. License: `/engine/Copying.txt`. Corresponding source: <https://github.com/nmrugg/stockfish.js/tree/v19.0.2>. Keep the license and source attribution when distributing the engine.
- Locally hosted fonts: Geist, Inter Tight, Instrument Serif, IBM Plex Mono and Hind Siliguri, distributed by their `@fontsource` packages under the SIL Open Font License. Their license texts remain in the installed packages.
- Chess rules use `chess.js` (BSD-2-Clause), 3D uses Three.js (MIT), icons use Lucide (ISC), and animation uses Motion (MIT). Their respective package licenses apply.
- Variant rules use `chessops` 0.15.0 (GPL-3.0-or-later). `prepare:rules` copies the exact library source and license to `/vendor/chessops/`. This is a GPL dependency bundled with the variant application; publishing the combined build requires compatible distribution terms and complete corresponding application source. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) before distributing it.

Generated builds, engine copies and visual QA artifacts are ignored by Git. Recreate the engine with `npm run prepare:engine`; normal builds do this automatically.
