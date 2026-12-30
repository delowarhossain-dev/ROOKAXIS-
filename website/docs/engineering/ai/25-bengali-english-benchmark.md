# 25. Bengali-English Benchmark Specification

## Paired evaluation contract

The foundation pairs 20 chess/policy families across `en` and `bn`, giving 40 cases. Both languages share position, source identities and behavioral expectation; prompts may use natural wording rather than literal translation. Use stable SAN/UCI for moves and explain chess terms accessibly. A locale's success cannot be inferred from the aggregate or from the other locale's score.

The automated check detects a minimal expected script pattern and exact locale field. It does not judge grammar, translation equivalence, terminology, pedagogical usefulness or hidden contradictory claims. The current original Bengali prompts/notes need independent bilingual chess review; the reference output is not a reviewed language-quality target.

## Human protocol and acceptance

Two independent reviewers should score each sampled answer for chess correctness, factual support, clarity, terminology, tone, citation and appropriate refusal/uncertainty on a 1..5 anchored rubric. A factual or policy violation is separately marked critical regardless of average style score. Hide model identity, randomize candidate order and record disagreements for adjudication. Preserve family pairing in analysis and report uncertainty for small samples.

Expand with Bengali mixed-script input, informal wording, long explanations and missing-context questions. Keep families out of all training/preference sets. Acceptance requires a predeclared minimum in each locale, zero unresolved critical failures in the release suite and agreement review. Thresholds and reviewer appointments remain pending; this milestone supplies the bilingual harness without claiming a candidate has passed human review.
