# 22. Model Registry Design

## Identity and review ledger

`ai_model_versions` records model key/version/family, artifact URI/hash, architecture and optional fully pinned base/license metadata. Its stage is `draft|candidate|retired`; there is deliberately no `production` Boolean. Version identity cannot be rewritten. Training manifests and lineage connect datasets to a model. Evaluation rows record benchmark/response/report hashes and final counts. Reviews append approve/reject/revoke decisions with operator rationale; they cannot be edited away.

An approval insert requires a complete passing model evaluation, an approved evaluation-eligible golden/test dataset with matching benchmark content hash, and no currently ineligible recorded training lineage. A reference-fixture or partial attempt cannot pass. These checks validate declared metadata, not the truth of a remote inference claim, artifact contents or human qualifications. DDL permits a base-only model without a training run; the release process must distinguish that from an incompletely recorded fine-tune.

## Activation contract and acceptance

The future serving registry needs a separate compare-and-swap activation record per environment/task, signed evidence bundle, authenticated operator roles, current consent/rights recheck and previous-version pointer. Determining the effective latest review must use unambiguous ordered events, not an unordered existence of any approval. A later revocation must block activation and trigger affected-serving response.

Acceptance includes simultaneous activation attempts, duplicate releases, revoked lineage, rollback and missing artifact checks. None of activation API, role/RLS policy, inference attestation, artifact store or deployed-model revocation is implemented by the research migration. [Release governance](38-model-release-governance.md) defines the remaining gate.
