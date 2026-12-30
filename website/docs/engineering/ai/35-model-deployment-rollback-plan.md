# 35. Model Deployment & Rollback Plan

## Proposed release sequence

1. Freeze artifact/base/tokenizer hashes, dataset/code/runtime/prompt/tool versions and license evidence.
2. Verify complete evaluation, current rights/consent lineage and independent bilingual/chess approval. Reject fixtures and unverifiable candidate identity.
3. Load in an isolated staging worker; check health, output contract, quotas, load and failure behavior.
4. Shadow only explicitly authorized study traffic under approved data policy, then a bounded opt-in canary with predeclared stop criteria.
5. Atomically activate a versioned pointer after final current-state checks; retain a known-good previous artifact and verified fallback.

No serving activation pointer or deployment occurred in this foundation. Existing candidate files and seven research tables are not a deployment control plane. SQL additions must be rehearsed on native PostgreSQL with backup/restore before shared-environment rollout.

## Rollback and acceptance

Trigger rollback for critical policy/correctness failures, rights revocation, artifact mismatch or sustained availability regression. Disable generation, stop new affected jobs, prevent stale responses crossing versions, restore the previous eligible artifact or curated fallback and invalidate scoped caches. Revoked artifacts are never rollback candidates. Preserve evidence hashes and an audited reason without retaining unnecessary user text.

Acceptance drills a failed canary, unavailable GPU, stale worker completion and consent revocation during activation. Measure restoration time and prove no live-game assistance leaks. Schema rollback ordinarily disables consumers and preserves append-only evidence; do not drop registry tables as an emergency reversal. Deployment automation and operational operator acceptance remain future implementation.
