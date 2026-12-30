# Chess Platform — Master Engineering Specification v1.0

## Product and architecture decision

ROOKAXIS serves play, learning and post-game improvement in Bengali and English. The first platform release prioritizes trustworthy standard chess, recoverable accounts/games, clear study boundaries and durable ratings. Clubs, shared competitions, curricula, billing, federation links and mobile follow through the contracts below. The [PRD](product-spec.md) defines observable user behavior; [database](database-spec.md) and [realtime](realtime-spec.md) define implementation authority.

```mermaid
flowchart LR
  Web[Next.js static UI] --> Edge[Nginx / HTTPS]
  Edge --> API[NestJS + Express / Better Auth]
  Edge --> Game[Rust Axum / Tokio]
  API --> PG[(PostgreSQL)]
  Game --> PG
  API --> Redis[(Redis tickets and limits)]
  Game --> Redis
  API --> Worker[Private FastAPI worker]
  Worker --> Engine[Isolated Stockfish]
  Worker --> Notes[Original bilingual notes]
  Eval[Offline golden evaluator] --> Reports[Private HTML and JSON]
```

Game ownership and persisted state belong to Rust/PostgreSQL. Identity, matchmaking, challenges, ratings, moderation and study eligibility belong to the API. Python supplies verified study computations. No model can mutate a game, rating, consent, account role or moderation decision. PostgreSQL outbox polling is the existing event mechanism; NATS is a future transport behind the same transactional contracts.

## Service and data contracts

The account REST surface is `/api/v1`, with Better Auth under `/api/auth`; compatible study routes use `/api/chessmind`. [REST contracts](api-contracts.md) give the source-checked route, request, response and permission matrix. Private Python routes use `/v1` and are not directly exposed to browsers. WebSocket protocol is [version 1](realtime-spec.md). All mutations validate types/size, require authorized identity, and use parameterized SQL. Do not advertise proposed routes in generated public API documentation until implemented.

| Boundary | Existing contract | Target addition |
| --- | --- | --- |
| Matchmaking | `{control,rated}` to queued or `{gameId,status:'matched'}` | Region/variant dimension, bounded queue leases and load-tested sharding |
| Challenges | Create UUID invite, 15-minute expiry, idempotent acceptance | Invite permission/revocation controls and private competitions |
| Game archive | Own games cursor pagination and durable snapshots | Stable composite cursor for equal timestamps; export and spectator privacy |
| Study | `{fen,locale,intent}` to durable job ID; owned result polling | Typed orchestrator, cancellation propagation and grounded LLM responses |
| Training | Explicit consent and per-source contribution/withdrawal | Atomic versioned export lineage and revocation-to-serving bridge |
| Moderation | Report, review, suspension and operator audit | Appeals workflow, evidence retention and two-person high-impact actions |

## Domain implementation contracts

| Domain | Implementation decision and acceptance gate |
| --- | --- |
| Chess rules | Reuse shakmaty for standard legality; replay special-move, draw and timeout fixtures across server/client. Unknown variants never enter standard rated pools. |
| Clocks/recovery | Monotonic elapsed debit, commit-before-ack, fenced ownership and recovery pause; fault tests must prove one result and no clock loss from double debit. |
| Matchmaking | Current global advisory transaction lock serializes pairing. Match by exact control/rated, exclusions and expanding rated tolerance; retain until contention justifies sharding. |
| Ratings | Glicko-2 state per bullet/blitz/rapid pool; game-keyed ledger and locked paired update. Replayed `GameEnded` changes no rating twice. Inactivity deviation policy must be explicit before broader ranking claims. |
| Variants | Versioned Rust rules adapter exposing legal moves/apply/outcome/repetition key; separate rating pools and replay fixtures per variant. Local browser support is research for server adoption. |
| Tournaments | Server organizer ACL, registration, published rules version, append-only result adjustments; deterministic Swiss/Arena/RR pairing and persisted round transitions. Local organizer remains local until this exists. |
| Learning/studies | Versioned chapters and ACL, legal position trees, original/licensed content, revocable sharing. A duplicate progress or XP request grants credit once. |
| Gamification | Immutable XP ledger with unique cause key; achievements derived from verified events, never optimistic browser claims. No purchased competitive advantage. |
| Fair play | Server eligibility plus user reporting; investigate with human review and appeals. Engine agreement alone is insufficient sanction evidence. |
| Community | Club membership/roles and moderation precede chat/events; blocks and visibility apply to reads, invites and notifications. |
| Billing | Provider-hosted checkout; signed, idempotent webhook inbox updates entitlements transactionally. No card data stored; provider/currency/tax configuration remains unresolved. |
| Mobile | Flutter consumes the same versioned account and realtime contracts. Offline studies queue explicit edits; live clocks and results remain authoritative on server. |
| Federation | External identifiers are verified claims with provenance/review; internal ratings are never presented as official federation ratings. No automatic official submissions. |

## Events, operations and service objectives

Existing outbox `GameEnded` payload contains game ID, seats, winner, reason, control and rated flag. A future transport envelope adds `eventId`, `schemaVersion`, `occurredAt`, `aggregateId`, `aggregateVersion` and `traceId`; consumers deduplicate `eventId` and use aggregate version for ordering. Publish after commit. Record retries/dead-letter diagnosis without logging private request bodies. Retention/partitioning follows measured write volume.

Proposed launch targets: p95 in-region move acknowledgment under 250 ms at declared load; no acknowledged move lost during owner restart; p95 study job completion under 10 seconds at declared bounded concurrency; API availability 99.9% monthly; proposed backup RPO 15 minutes and RTO 60 minutes. None is a measured SLO in this milestone. Declare hardware, concurrency, network, durations and failure rate in the acceptance report.

Metrics cover queue age, commit/ack latency, lease fencing, result/outbox lag, rating retries, study rejection/duration, worker restarts, backup age and restore duration. Trace IDs connect API jobs to worker requests. Logs exclude credentials, raw PGNs and email addresses. Current Compose is a local deployment, not a multi-region architecture. Region routing eventually assigns one writable owner region per game; replicas never accept competing writes.

## Delivery and acceptance

1. **Foundation (this milestone):** audit/specification, exact implemented schema dictionary, additive research registry, original benchmark/scorer/report and lexical retrieval. No large-model quality claim.
2. **Launch hardening:** review assistance boundaries across extension/web, close security/dependency decisions, HTTPS/SMTP, load/failure/restore drills, alerts and operator procedures. Existing game/API acceptance must stay green.
3. **Trustworthy AI:** expert-reviewed benchmark, real pinned candidate comparison, consent lineage, typed tools/gateway, single activation and rollback. Training follows reviewed data and baseline evidence.
4. **Shared platform:** shared studies/learning, clubs and tournaments one domain at a time using [target schemas](target-domain-schema.md), then billing/mobile/federation.

The [implementation backlog](implementation-backlog.md) decomposes the next work into dependencies, concrete code/data changes, acceptance and reversal. Each task must attach a migration/backfill/rollback plan where relevant and authorization evidence. Feature work cannot bypass account-level live-game study blocks. [Coverage](product-spec.md#blueprint-document-coverage) maps the blueprint's 32 platform documents to this set so architectural requirements remain reviewable without creating redundant sources of truth.
