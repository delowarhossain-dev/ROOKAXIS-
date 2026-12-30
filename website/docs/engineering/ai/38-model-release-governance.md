# 38. Model Release Governance

## Evidence gates

| Gate | Required evidence |
| --- | --- |
| Identity / licensing | Exact base/tokenizer/adapter/export hashes and revisions, applicable notices and resolved distribution rights |
| Data / privacy | Approved versioned manifests, leakage review, account-consent lineage where relevant, current revocation check |
| Technical evaluation | Complete held-out model run, response/report hashes, automatic slices and reproducible inference manifest |
| Human quality | Independent chess and Bengali/English findings; no unresolved critical issue |
| Operations | Compatibility/load/failure evidence, authorized gateway, monitoring, rollback and accountable operator |

Define thresholds and tradeoffs before inspecting candidate results. Keep failed slices and prior negative evidence. Reference-fixture checks, training loss or self-reported model identity cannot satisfy release evidence by themselves. No Qwen/Gemma release is approved in this milestone.

## Database scope and next control

Research SQL enforces a subset: eligible training lineage, immutable identity/history, complete passing model evaluation and held-out hash-matching dataset at approval insertion. It does not attest inference, appoint reviewers, prevent a privileged database owner changing functions, enforce current consent across systems or activate serving. Final activation must atomically check the latest effective decision and all current eligibility, then append an audited environment/version transition.

Acceptance includes revoked evaluation/training data, missing lineage for a declared fine-tune, duplicate/stale approval, concurrent activation and a revoked previous version during rollback. Release manifests and public model cards state intended use, withheld uses, measured limits and known failures. Publishing or deploying is a separate action after this foundation's evidence gaps are closed.
