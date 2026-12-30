# Legacy ChessMind companion implementation

This document records the SQLite/Node guest preview and its original Tiny Policy. For the current Postgres/Redis/Rust/Python account stack, see [the platform runbook](platform-runbook.md) and [current research notes](chessmind-research.md). The remaining-work list below belongs to the older companion; account, matchmaking and rating services now exist separately in `services/`.

ChessMind is the first working intelligence subsystem inside the Rookaxis website's Chess Playground. Open `/play/?mode=coach` to use it. All implementation files belong to `website/`; the browser extension is independent.

The supplied platform and AI blueprints describe the target product architecture. This implementation establishes a usable study service and an original trainable neural model. It does not implement every service or model in those blueprints.

## Browser study on Pages

The Playground offers a distinct browser study mode for its GitHub Pages deployment. `usesDeviceStudy` in `lib/chessmind.ts` checks the hostname and the absence of an explicit `NEXT_PUBLIC_CHESSMIND_URL`. It never tests a server failure to make that choice. All other deployments use the configured or same-origin service and preserve the server’s assistance controls.

The browser edition reuses the local Stockfish 19 worker. It searches up to three lines at depth 16 or 950 ms, whichever limit the engine reaches first. The report records completed depth, legal move count and elapsed time. Starting a new study or changing position or language discards stale results. Terminal boards skip the search. The app can check threefold repetition from the supplied moves, while a lone FEN lacks earlier repetitions. No study request, identity cookie, model file, manual contribution or consent API is involved on Pages.

The browser and companion validate every UCI move by replay and reconstruct SAN before showing a preview. Users can move through one variation without overwriting their position, accept a prefix, or return to the original board. Verified mating lines show actual checking pieces and escape squares, including discovered checks. The lesson describes this continuation without asserting that an arbitrary principal variation is forced. A single legal reply can be identified directly from the board.

Open `/play/?mode=coach&n=3&board=studio` for the queen sacrifice, `n=4` for the underpromotion and `n=5` for smothered mate. An in-session link from Analysis carries the selected move history in memory. It never includes an imported game in the URL.

## What runs on the companion

- A playable study board with Studio 3D and Classic rendering, legal moves, undo, reset, and FEN/PGN import.
- Server-side Stockfish analysis with verified legal principal variations and bounded engine execution.
- Original English and Bengali explanations grounded in curated chess rules and the verified engine lines. These explanations are rule generated; no language model is connected.
- A learned move ranking panel backed by the original ChessMind Tiny Policy network.
- A model card with held-out evaluation, the random-initialization baseline, training settings, and dataset fingerprint.
- Optional, explicit training contributions with private receipts, individual deletion, and full withdrawal.
- A same-origin guest study API with private jobs, request limits, cancellation, and a live-room assistance gate.

The wider Playground already contains computer and local play, guest online rooms, puzzles, opening drills, variants, local tournament tools, study notebooks, analysis, and a browser-local game library. These features have different persistence and service boundaries; their presence does not imply production accounts, rated matchmaking, or a global tournament service.

## Runtime boundaries

When connected to the Node companion, `components/play/ChessMind.tsx` calls `scripts/chessmind/service.mjs`. The gateway validates the study task, guest identity, position, and live-room eligibility, then queues a bounded analysis job. Jobs and their results are held in memory and expire after 15 minutes. Restarting the process clears them.

`engine.mjs` runs Stockfish as an isolated subprocess and validates the returned continuation against legal moves. `position.mjs` handles study input and strips contributed PGNs to a legal main line. `knowledge.mjs` produces the bilingual explanation from verified chess facts. `policy.mjs` loads an approved local neural artifact and ranks the available legal moves.

`store.mjs` keeps guest identities, consent, and normalized contributions in SQLite. Runtime room occupancy comes from `scripts/rooms.mjs`, using the same guest identity for the online seat and study service. Both new analysis and retrieval of earlier study results are denied while that identity holds a live room seat. This is a product boundary for the current guest system, not a complete anti-cheat system: new browser identities and external tools remain outside its enforcement.

The browser never receives private model weights, raw contribution records belonging to other guests, or access to the training CLI.

## Original neural model

ChessMind Tiny Policy is an original legal-move ranker, trained locally on CPU:

| Property | Implementation |
| --- | --- |
| Architecture | 22 input features → 12 tanh hidden units → 1 score per legal move |
| Parameters | 289 stored network parameters |
| Output | Softmax probabilities over the position's legal moves |
| Default training | 32 epochs, learning rate 0.018, seed 73 |
| Default corpus | Procedurally generated synthetic teaching games from `seed.mjs` |
| Split | Game-content hash into train/validation, with duplicate FEN positions removed across both groups |
| Activation | Versioned artifact plus checksum manifest; only permitted sources may serve |

The initial local artifact `tiny-c4a1688d-0628ba92` was trained on 969 positions and evaluated on 282 held-out positions:

| Measure | Random initialization | Trained |
| --- | ---: | ---: |
| Top-1 teaching-move agreement | 4.3% | 31.6% |
| Top-3 teaching-move agreement | 9.9% | 48.9% |
| Cross-entropy, lower is better | 3.176 | 2.411 |
| Illegal outputs after legal masking | 0% | 0% |

These are agreement scores against a simple synthetic teaching policy. They do not establish human move prediction, Elo, playing strength, coaching quality, or language understanding. Legal masking guarantees that the ranker selects from legal candidates; the zero illegal rate is not evidence that the network learned the chess rules independently. The network's shared output bias is stored but is redundant under softmax.

Default artifacts are private, ignored local files under `.data/chessmind/models/`. They are deliberately excluded from source control and the static export. A fresh checkout needs training before the learned policy appears. Stockfish study analysis can still run without an active policy.

## Train, inspect, and evaluate

Run from `website/` using the installed dependencies:

```powershell
npm run ai:train
npm run ai:evaluate
npm run test:ai
```

Training evaluates the candidate before replacing the active manifest. A non-finite loss, illegal outputs, or a cross-entropy worse than the initialization baseline rejects the candidate. This small gate is suitable for the current experiment; it is not a production model approval process.

Contributions are never used automatically. An operator may explicitly export currently permitted normalized games and include that export in training:

```powershell
npm run ai:export
npm run ai:train -- --input .data/chessmind/approved-games.json
npm run ai:evaluate -- --input .data/chessmind/approved-games.json
```

Use the same `CHESSMIND_DATABASE` when serving, exporting, training, and evaluating contributed data. Otherwise the CLI cannot resolve those contribution permissions. Evaluation without `--input` uses the default synthetic corpus; compare its fingerprint with the active model card before comparing numbers.

Treat `.data/chessmind/approved-games.json`, SQLite files, backups, and model artifacts as private operational data. Runtime permission checks disable a model whose contributed source was withdrawn or expired. Operators must also remove stale exports and follow their backup retention policy; withdrawal does not mathematically erase learned information from old artifact files. Retrain from permitted sources before reactivating an affected model.

## Consent and guest identity

Training permission starts off. A contribution requires both session-level opt-in and confirmation that the player has permission to contribute the game. Only the starting FEN and legal main-line moves are retained; PGN headers, player names, annotations, and comments are discarded. Contributions are bounded and deduplicated per guest.

Turning permission off redacts all that guest's active normalized contributions. Deleting one receipt redacts that contribution. Re-contributing an earlier game produces a new source ID, so an older revoked model source cannot silently reactivate.

The guest token is an HttpOnly, SameSite=Strict cookie with a 30-day lifetime. The database stores its digest. Clearing cookies loses access to the guest's private receipts; this implementation has no account recovery. Expired identities cannot authorize training, and pruning removes their normalized source data. Database startup, guest creation, and training export trigger pruning. A production scheduler should enforce a documented retention interval independently of traffic.

## API

All paths below are relative to `/api/chessmind` (or the configured base path). Browser mutations require an allowed Origin and JSON request body where applicable. Authenticated routes use the guest cookie, never an owner ID supplied by the browser.

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/status` | Engine availability, public model card, knowledge version |
| POST | `/session` | Create or resolve the guest study identity |
| GET | `/me` | Current guest's permission and contribution count |
| POST | `/consent` | Set `{ "enabled": true/false }` |
| GET | `/contributions` | Current guest's receipt list |
| POST | `/contributions` | Submit `{ pgn, license: "user-authorized", consent: true }` |
| DELETE | `/contributions/:id` | Withdraw an owned contribution |
| POST | `/analyze` | Queue `{ fen, locale: "en"/"bn", intent: "explain"/"plan" }` |
| GET | `/jobs/:id` | Retrieve an owned job and its result |
| DELETE | `/jobs/:id` | Cancel an owned job |

Models and explanations are experimental study assistance. They must not be presented as official FIDE evaluation, an adjudication service, or evidence for automated cheating sanctions.

## Serving and deployment

```powershell
npm run dev
```

Development starts Next.js plus a local companion service. Its default AI database is `.data/chessmind/dev-service.sqlite`. `NEXT_PUBLIC_CHESSMIND_URL` can override the compiled client API URL; the normal development launcher supplies it automatically.

```powershell
npm run build
npm start
```

The production launcher serves the exported website, ChessMind API, and room WebSocket from the same origin. It defaults to `http://127.0.0.1:4173` and `.data/chessmind/service.sqlite`. `PORT`, `HOST`, `NEXT_PUBLIC_BASE_PATH`, `ROOMS_DATABASE`, and `CHESSMIND_DATABASE` configure the service. `CHESSMIND_SECURE_COOKIE=1` marks study cookies Secure behind an HTTPS reverse proxy.

Static-only hosting can display the website and local tools, but cannot execute the ChessMind API or online room service. Use the Node companion service with persistent private storage, or deploy a compatible dedicated backend. Do not expose `.data/` as static assets. The present SQLite and in-memory queue design targets a single process; running multiple instances requires shared identity/consent storage, coordinated jobs and live-game eligibility, and distributed limits.

## Remaining launch milestones

Before calling this a complete public chess platform, implement and validate:

1. Recoverable player accounts, authenticated room identity, account privacy controls, and moderation/admin access.
2. Production deployment with HTTPS, persistent database storage, backups and restore drills, monitoring, bounded resource capacity, and scheduled retention jobs.
3. Matchmaking, internal rating calculation and history, reconnect/abandonment policies, abuse controls, and load testing. Official federation ratings require their own authorized integration.
4. Server-backed tournaments, clubs/community, and cross-device studies and game archives.
5. An authorized, representative chess dataset, stronger independent evaluation, model approval and rollback, and appropriate GPU infrastructure before larger neural or language-model training.
6. A language-model serving adapter with verified chess tools, bilingual quality evaluation, provenance, and the same study-only permission boundary before enabling conversational coaching.

The modular-monolith service can be evolved toward the supplied PostgreSQL/Redis/Rust/worker architecture as requirements and measured load justify it. Those technologies and the blueprint's additional model families are roadmap work, not services already running here.
