# 14. Model Training Specification

## Preconditions and reproducibility

Training starts only after dataset rights/consent eligibility, family-separated splits, a fixed baseline and bounded experiment budget are reviewed. Qwen3.5-9B and Gemma 4 12B remain disabled candidates with no pinned revisions. This milestone runs no candidate inference or training. The existing Qwen2.5-0.5B adapter and residual policy network have separate historical evidence and remain withheld.

A run manifest pins base/tokenizer revisions, artifact hashes, dataset versions, code commit, seed, preprocessing, prompt template, loss masks, optimizer/scheduler, precision, batch/accumulation, sequence cap, checkpoint policy and environment/container digest. Migration 002 stores the core run identity and eligible dataset lineage. MLflow, private object storage and consent-aware export are target integrations; no tracking server is installed here.

## Execution and acceptance

First verify architecture/runtime support and perform a tiny forward/backward and checkpoint-reload test. Then run a bounded pilot with validation-only selection, memory/throughput measurements and explicit stop conditions for nonfinite loss, rights revocation, budget exhaustion or severe safety regression. Exclude golden/test from training and hyperparameter selection. Report failed runs as evidence rather than deleting them.

Acceptance requires a second operator to reconstruct the configuration and dataset hashes, reload a checkpoint and reproduce evaluation within declared numerical tolerance. Record practical nondeterminism. A completed loss curve does not approve deployment; independent generation, bilingual/chess review and [release governance](38-model-release-governance.md) still apply.
