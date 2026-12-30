# 17. Preference Optimization Specification

## Deferred DPO experiment

DPO follows a useful SFT baseline and a reviewed preference corpus. Each pair shares an identical prompt, verified facts, locale and tool results. Prefer fact-grounded, clear and appropriately uncertain answers over fluent invention; reject illegal candidates, fabricated sources, personal-data disclosure and live assistance regardless of style. Record reviewer rubric/version and disagreements. Model-generated preference labels cannot be the sole quality evidence.

Store chosen/rejected content hashes, source/family grouping, reviewer identity and rights/consent references in a future versioned dataset. Do not derive preference training pairs from the protected golden suite. Split by original prompt/game family before pair generation. Audit locale balance and length bias; longer explanations must not win merely by length.

## Evaluation and acceptance

Pin reference policy, SFT starting adapter, beta/search range, loss implementation and complete run environment. Begin with a bounded pilot; compare against the frozen SFT model on held-out factuality, legal tools, refusal, citation, readability and latency. Use blinded paired human review with an agreed tie/disagreement process. Report both improvements and regressions.

Advance only when independent evidence shows a useful gain without a policy or chess-correctness regression. Otherwise retain SFT/fallback. DPO tooling, preference labeling UI and training runs are not implemented in this foundation; existing captured-output evaluation can support later automatic checks but cannot replace the human preference study.
