# Platform repository audit

## Evidence and scope

The audited repository has a legacy browser extension at its root and a newer account-based platform under `website/`. Its existing [validation record](../platform-validation.md) describes an earlier local rehearsal; those Docker, browser, Rust and backup results were not rerun by this foundation task. Root README strength/latency claims are historical product claims, not newly established measurements.

| Component | Observed implementation | Consequence |
| --- | --- | --- |
| Web | Next.js 16, React 19, TypeScript, static export; `app/page.tsx`, `app/play/page.tsx` | Next.js is the UI, while account APIs run separately |
| Account API | NestJS 11 using Express, Better Auth, PostgreSQL/Redis; `services/api/src/` | Retain the working modular API; there is no Fastify migration |
| Realtime | Tokio/Axum, SQLx, Redis, shakmaty; `services/game/src/main.rs`, `rules.rs` | Server owns moves, clocks and durable sequencing |
| Study | FastAPI private worker; API-backed durable jobs | Stockfish facts and curated explanations already exist |
| Database | Migration 001: 23 tables; foundation 002: seven research tables | Dictionary now covers 30 tables plus separately described migration bookkeeping |
| Operations | Compose/Nginx/Postgres/Redis/Mailpit and backup/restore scripts | Usable local stack, with public launch prerequisites still outstanding |
| Local product | Puzzles, variants, notebooks, opening drills and tournament organizer | Browser features do not imply shared server-side services |

## Preserved strengths

Game creation, matching, challenge acceptance and study eligibility share transactional coordination. A player has at most one active human game. Rated access requires a verified, non-anonymous identity. Game writes compare ownership epoch and sequence, persist events with request identity, and send success only after database commit. Completion inserts an outbox event in the same transaction; rating handling has a game-keyed ledger. Redis tickets are single-use and short-lived. Study submission, worker completion and result delivery all check active-game eligibility.

## Prioritized findings

| ID / priority | Finding | Required completion evidence |
| --- | --- | --- |
| P-01 / launch | Legacy extension/local engine paths have a different assistance boundary from the account platform | Public product entry points inventory; prevent external live-human assistance in any promoted study workflow |
| P-02 / high | Runtime schema leaves several user/actor references logical rather than FK-enforced | Orphan audit and explicit deletion policy before any FK backfill |
| P-03 / high | Local variants/tournament organizer are not authoritative shared competitions | Server rules, participant ACL, deterministic pairing and recovery tests before rated exposure |
| P-04 / high | New research registry is not connected to consent withdrawal or serving activation | Atomic lineage bridge, activation transaction and revocation rehearsal |
| P-05 / launch | Public capacity, HTTPS/SMTP, alerts and off-machine recovery are environment-specific | Load report, verified callbacks and isolated restore report |
| P-06 / medium | Existing file-based experimental model activation is separate from SQL research review | Remove alternate activation path before enabling any newly trained artifact |
| P-07 / medium | Event schema, operator action audit retention and shared content versioning need formal contracts | Versioned schemas, consumer replay tests and retention runbook |

## Decision

Keep the current repository layout, Rust rules service, modular NestJS API and PostgreSQL canonical state. Introduce no NATS, GPU cluster, pgvector or mobile rewrite simply to match an illustrative directory tree. Add those components only when their prerequisite contracts and measured needs exist. The first implementation is deliberately additive: provenance/registry DDL, reproducible evaluation, retrieval prototype and exact schema documentation. Untracked root Mermaid images belong to the user's existing work.
