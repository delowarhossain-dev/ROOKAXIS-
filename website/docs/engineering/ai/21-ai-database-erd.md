# 21. AI Database ERD

## Implemented research relationships

```mermaid
erDiagram
  AI_DATASETS ||--o{ AI_DATASET_VERSIONS : versions
  AI_MODEL_VERSIONS ||--o{ AI_TRAINING_RUNS : runs
  AI_TRAINING_RUNS ||--o{ AI_TRAINING_RUN_DATASETS : records
  AI_DATASET_VERSIONS ||--o{ AI_TRAINING_RUN_DATASETS : inputs
  AI_MODEL_VERSIONS ||--o{ AI_EVALUATION_RUNS : evaluated
  AI_DATASET_VERSIONS ||--o{ AI_EVALUATION_RUNS : benchmark
  AI_MODEL_VERSIONS ||--o{ AI_MODEL_REVIEWS : reviewed
  AI_EVALUATION_RUNS ||--o{ AI_MODEL_REVIEWS : evidence
```

Migration 002 adds seven research tables to the original 23-table platform. The [generated dictionary](../database-reference.md) is authoritative for every implemented column, type, null/default, foreign key, unique/check constraint and index. Reviews use a composite evaluation/model foreign key, preventing evidence from a different model. Content-addressed version identities and training lineage are protected against rewriting; final evaluations/reviews are append-only.

## Existing account data and missing bridges

Migration 001 separately owns `training_consent`, `training_sources`, `model_memberships`, `model_retrain_requests` and `ai_jobs`. There is no foreign key connecting account contributions to research dataset versions and no serving activation row in migration 002. Do not infer consent coverage from a research dataset's approval. The next bridge needs immutable export membership with source hash/consent revision, withdrawal lookup and a transactional activation check.

Acceptance: migrations apply in order on an empty database, invalid lineage/review inserts fail and original account tests stay green. PGlite tests cover metadata behavior; native PostgreSQL role enforcement, concurrent rights changes, backup/restore and migration rehearsal remain required before operational activation. No migration was applied to the user's running account database in this task.
