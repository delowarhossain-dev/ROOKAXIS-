# Implementation-ready delivery backlog

Tasks follow the completed audit/specification/first-foundation milestone. Assign an owner/reviewer before implementation. Future DDL remains in the target specification until its implementation slice is ready.

| Task / prerequisite | Concrete code/data work | Acceptance and reversal |
| --- | --- | --- |
| ENG-01 / first | Inventory extension/local/preview/account assistance; unify promoted study restrictions | Direct endpoint, cached result and live-game race tests; disable failing entry point |
| ENG-02 / ENG-01 | Native PostgreSQL/Redis fault tests: dropped COMMIT reply, duplicate command, fenced epoch, result/outbox replay, study/match race | No acknowledged loss, one ledger update, legal replay; retain previous service image |
| ENG-03 / ENG-02 | Extract Rust protocol/room/persistence/clock/presence modules with bounded cleanup, preserving contracts | Rules/recovery behavior unchanged; no simultaneous wire rewrite |
| ENG-04 / first | Audit user-reference orphans, choose tombstone retention, staged FK backfill/validation and composite archive cursor | No game/audit loss on deletion; equal-time paging; additive compatible migration |
| ENG-05 / ENG-02 | Bounded metrics/traces, alerts, HTTPS/mail and off-machine backup restore | Declared-load and isolated-restore report; no private bodies in logs |
| AI-F01 / first | Independent golden/note review; pin candidate/base/tokenizer/runtime/license | Reviewed fixtures and bounded compatible inference; no activation |
| AI-F02 / AI-F01 | Actual Qwen/Gemma captures with same packets/decoding budget, latency/memory and hashes | Complete automatic report and blind bilingual/chess review, retaining failed slices |
| AI-F03 / first | Authenticated registry/import, private hash-verified objects, complete manifests | Tamper, rights and unauthorized review rejected; quarantine on failure |
| AI-F04 / AI-F03 | Source/export/dataset/model membership with consent revision and revocation traversal | Export/training/activation withdrawal races; disable affected serving |
| AI-F05 / AI-F02..04 | Authorized typed gateway, dispatch/delivery checks, schema validation, budgets/scoped cache/fallback | Invalid output, timeout, cross-account/live-game tests; switch to curated worker |
| AI-F06 / AI-F05 | Environment/task activation pointer with compare-and-swap, current evidence/review checks and rollback | Concurrent release/revocation drills; revoked artifact cannot be rollback target |
| AI-T01 / AI-F02..04 | Reviewed SFT splits, compatible QLoRA pilot, pinned tracking/checkpoints | Predeclared gain over base/fallback with human review; otherwise withhold |
| DOMAIN-01 / ENG-04 | Shared study/chapter/legal nodes, ACL/share/revision API and migration | No cycles/cross-chapter parents; private reads fail; edit conflicts visible |
| DOMAIN-02 / DOMAIN-01 | Versioned curriculum/puzzle/solution, progress/solve records and lawful content | Legal alternatives, idempotent credit, readable bilingual lessons; retire bad version |
| DOMAIN-03 / ENG-02,04 | Club roles, registrations, persisted Swiss/Arena/RR pairing/round/result and corrections | No duplicate cross-color seats; restart/replay/organizer ACL; no rated launch before rules tests |
| DOMAIN-04 / domain events | XP cause ledger, achievements, notification inbox and appeals | Replays grant once; block/privacy and human decision history preserved |
| DOMAIN-05 / provider/legal choice | Hosted checkout, signed unique webhook inbox, entitlement version/reconciliation | Replayed/out-of-order/refund/cancel cases; no card data; disable checkout safely |
| DOMAIN-06 / stable APIs | Flutter client/offline-study conflicts and verified external identity provenance | Mobile suspension recovery; internal rating never represented as federation rating |

Each migration uses expand/backfill/validate before contract/drop with restore rehearsal. Each event consumer deduplicates a stable cause/event ID and enforces aggregate ordering. Each endpoint needs direct permission tests alongside UI acceptance. Adopt NATS, pgvector or GPU infrastructure only after the corresponding contracts and measured capacity need exist. Target entities and migration constraints are in [domain schemas](target-domain-schema.md); feature journeys are in the [PRD](product-spec.md).
