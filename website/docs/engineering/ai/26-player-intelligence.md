# 26. Player Intelligence Specification

## Product and data boundary

Player intelligence is a future post-game learning service. It may summarize repeated tactical motifs, time-management patterns, opening familiarity and training progress from the player's authorized history. It cannot diagnose intelligence, infer sensitive personal traits or treat engine agreement as proof of misconduct. Show sample size, time period and confidence; insufficient evidence produces an explicit abstention.

The existing residual policy/mistake network is withheld research with recorded metrics in `docs/chessmind-research.md`. Its historical move agreement and Brier scores are not a personalized learner model and were not rerun in this milestone. Browser-local progress also does not imply account-level analytics.

## Computation and acceptance

Proposed pipeline: consent/authorization check, owned completed-game selection, versioned bounded engine labels, per-player aggregated features, calibrated weakness estimates, then an explainable exercise recommendation. Split evaluation by player and time to measure generalization and avoid leaking the same games across folds. Compare with frequency/simple rule baselines before fitting a specialized network. Store feature/model version and derivation IDs; retention and deletion follow source rights.

Acceptance includes private-history isolation, live-game inaccessibility, minimum sample thresholds, calibrated uncertainty and user correction/opt-out. A recommendation must cite a real reviewed example and permit inspecting the underlying position after the game. Account analytics tables/jobs, calibrated player models and recommendation service remain specified; no hidden profiling or new analytics collection was enabled.
