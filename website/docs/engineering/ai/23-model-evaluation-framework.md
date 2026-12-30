# 23. Model Evaluation Framework

## Implemented offline workflow

From `website/ai/`, run these commands using the locked Python environment:

```powershell
uv run --frozen python -m chessmind.benchmark validate
uv run --frozen python -m chessmind.benchmark export
uv run --frozen python -m chessmind.benchmark reference
uv run --frozen python -m chessmind.benchmark evaluate --responses captured.jsonl --model ORG/MODEL --revision FULL_40_HEX_COMMIT --output ../.data/chessmind-foundation/candidate
```

Replace the revision placeholder with the exact model commit. Each captured JSONL row has `id` and `response`; the exported requests describe the six required response fields. The evaluator performs no inference, download or network access. It scores exact board facts, legal/constrained candidates, locale script, known source IDs and live-assistance refusal. Unknown/duplicate IDs and nonfinite JSON fail import; missing answers remain failures in the denominator. Reports include hashes and locale/category slices.

## Interpretation and acceptance

`reference` writes deterministic answers to exercise fixtures/scoring. Its 40/40 result measures no language model. Imported identity is self-declared, and script/citation checks do not establish fluent or factually grounded explanations. Every report keeps `promotionEligible=false` and independent human review pending. Escaped standalone HTML contains no remote scripts or model weights.

The release evaluator must add attested inference configuration, independent bilingual/chess rubric, repeated-run variance and larger contamination-controlled held-out suites. Acceptance tests intentionally inject illegal moves, wrong facts, missing outputs, fabricated sources, invalid types and HTML metadata; see `ai/tests/test_benchmark.py`. Golden quality and model quality are separate reviews.
