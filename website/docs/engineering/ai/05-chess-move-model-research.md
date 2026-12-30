# 05. Chess Move Model Research Specification

## Experiment contract

Human move prediction and engine move quality are separate tasks. A rating-conditioned policy predicts the distribution of human moves; it must not be marketed as Stockfish strength. Retain the existing small CNN as an experimental baseline. Compare frequency, legal-uniform and rating-conditioned baselines before expanding to a transformer or separately licensed Maia-3 checkpoint.

Split by source game/player/time as appropriate, and keep transposed/duplicated position families out of train/test overlap. Record canonical position keys, legal mask, player rating bucket, time control, label move, provenance and split hash. Report top-1/top-k, cross-entropy, calibration and illegal probability by rating/phase/time slice; use a separate engine-loss analysis to assess move quality. Elo requires controlled matches, not agreement scores.

## Gate

Existing historical metrics remain in the research notes and were not rerun. New experiments need approved data/version, reproducible seed/code and a useful held-out improvement over baseline. Mistake prediction uses Brier/calibration plus independent labels and must pass separately. No research policy can enter live-human assistance or moderation decisions; deployment requires the common registry/review path and resolved checkpoint terms.
