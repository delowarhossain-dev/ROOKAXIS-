# PostgreSQL database specification

## Implemented schema and ownership

The [generated dictionary](database-reference.md) is the exact table/column/type/default/nullability/FK/check/index reference for migrations [001](../../services/api/migrations/001-platform.sql) and [002](../../services/api/migrations/002-ai-foundation.sql). It contains 23 existing runtime tables and seven new research tables. `schema_migrations` is created by the runner separately. The ERD intentionally distinguishes database-enforced relationships from logical ownership; inspect individual constraints for nullable/unique cardinality.

| Aggregate | Tables | Canonical writer / transaction boundary |
| --- | --- | --- |
| Identity | user, session, account, verification, rateLimit, profiles | Better Auth and authorized profile API; auth-managed cascade rules |
| Play | live_games, user_active_games, game_events | API creates seats; Rust commits state/event/result atomically |
| Pairing | matchmaking_queue, challenges | API advisory transaction lock and row lock; one active seat per user |
| Ratings/events | platform_outbox, rating_results, ratings | API consumer locks result/users and records both updates once |
| Safety | blocks, reports, audit_log | Authorized account/operator actions; retention preserves audit purpose |
| Study | ai_jobs | API lease-token compare-and-swap; owned reads and active-game checks |
| Account data | training_consent, training_sources, model_memberships, model_retrain_requests | API consent lock, withdrawal, membership invalidation and retrain requests |
| Migration | legacy_imports | Explicit local-data import deduplication |
| Research data | ai_datasets, ai_dataset_versions | Research operator, version identity and rights review |
| Research models | ai_model_versions, ai_training_runs, ai_training_run_datasets | Artifact identity, pinned code/config/seed and approved partition lineage |
| Research evidence | ai_evaluation_runs, ai_model_reviews | Append-only final evaluation and matching review; no serving activation |

## Invariants enforced by migration 002

Dataset versions require hashes, source/license references, rights basis, positive record count and a valid review principal/time. Training is default-off, requires approval, and is forbidden for `golden`/`test`. A lineage insert checks eligibility and `train`/`validation` partition. Dataset content/provenance, model identity/artifact and training code/config/seed cannot change under an existing identity. Lineage links, final evaluations and model reviews reject updates/deletes. Dataset review eligibility can change to support revocation.

An evaluation pass requires a complete successful **model** run with every case passing; reference fixtures and partial attempts cannot pass. An approval must reference an evaluation of the same model, an approved evaluation-eligible held-out dataset, matching benchmark content hash and currently eligible recorded training lineage. Reviewer names are opaque operator principals, never email addresses. This is a metadata gate: arbitrary SQL inserts do not prove actual inference, identity, rights or independent review. There is no activation table or privileged registry endpoint in this release.

## Logical relationships and gaps

`live_games.white_id/black_id`, event actors, report parties, audit actors and some active-seat identifiers deliberately lack user FKs in 001. The current application manages them, but database-level orphan prevention is incomplete. Do not silently add cascades: game/rating/audit retention must survive account deletion. Before a future migration, audit orphan rows, choose anonymized identity/tombstone policy, backfill and validate constraints in stages.

Existing `training_sources` and `model_memberships` do not reference the new dataset/model UUID registry. They cannot enter new training exports until an atomic bridge pins source ID, consent revision and export hash, and withdrawal traverses the same lineage. An existing model file marked promoted is not governed automatically by SQL review. Deployed artifact revocation and immutable object storage remain implementation prerequisites.

## Migration, locking and recovery

`src/db.ts` takes session advisory lock `823614002` on one connection, executes lexically ordered files inside individual transactions and records their names. API startup runs migrations; `npm run migrate` is the explicit command from `services/api`. This task validates 002 on fresh PGlite instances; it does not run that command against the user's account database.

Use additive expand/backfill/validate/contract migrations. Deploy compatible readers before new writers; create large production indexes with a separately designed non-transactional/concurrent procedure where required. Take and verify a backup before changing a production schema. A rollback normally disables the new code and leaves additive research tables intact; destructive down migrations require a separately reviewed export/restore plan. Final evidence rows must not be edited to disguise a failed run.

`FOR SHARE` dataset checks coordinate with revocation updates. The future activation transaction must lock all dataset versions in stable UUID order, recheck reviews/rights and update one serving pointer atomically. Direct research data writers must be restricted by database role before operational use; this migration does not create roles or RLS. Test concurrency with native PostgreSQL before activation, since PGlite unit tests do not establish distributed locking behavior.

## Capacity and retention

Retain current game/participant/time and pending-job/outbox indexes. Add composite cursor `(created_at,id)` if archive pagination must be stable under equal timestamps. Measure query plans before partitioning game events or adding vector indexes. Backups/PGNs/model responses remain private. Retention periods and regional obligations are a deployment decision that must be recorded before public collection. [Target schemas](target-domain-schema.md) define future domains; they are not applied DDL.
