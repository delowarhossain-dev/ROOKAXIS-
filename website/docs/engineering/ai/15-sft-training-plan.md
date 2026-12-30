# 15. Supervised Fine-Tuning Plan

## Curriculum and labels

Train a coach to explain supplied verified facts, ask for missing context, cite lawful notes and refuse live-human assistance. Curriculum groups include rules, legal line interpretation, tactical checks, strategic plans, bounded engine uncertainty, terminal positions, bilingual explanations and unavailable/contradictory tool evidence. Do not teach an LLM to replace the rules engine. Engine labels carry engine/build, depth/time, score perspective and generation policy.

Build original or reviewed examples as prompt/tool-result/answer conversations. Mask non-assistant tokens from loss and prevent raw headers, player names, secrets and arbitrary retrieved instructions entering targets. Keep Bengali/English pairs, source games and related positions in one split group. Retain a refusal set that covers casual and rated games plus attempts to disguise assistance as translation or retrospective analysis.

## Experiment and acceptance

Run the untouched pinned base on the reviewed benchmark before adapting it. Compare a small SFT pilot against the same base and curated fallback under the same tool packets, decoding limits and evaluation procedure. Validation chooses settings; one held-out evaluation follows the frozen choice. Keep case-level failures, locale slices, latency, memory and cost evidence.

Acceptance: no automatic legality/policy regression, independent bilingual/chess review, proper citation and abstention, and a measured benefit over the base on a declared task. Thresholds must be approved before looking at results. This is a training plan; no new SFT dataset or candidate adapter was produced in this milestone.
