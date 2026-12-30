# 37. Human Review and Escalation Policy

## Review rubric

Dataset reviewers assess provenance, rights, privacy and split leakage. Chess reviewers replay rules/PVs and assess grounded claims, ambiguity and uncertainty. Bilingual reviewers assess equivalent task meaning, readable Bengali/English, terminology and teaching value. Release reviewers verify complete evidence, limitations, current eligibility and rollback readiness. A person may have several skills, but high-impact release decisions should have an independent reviewer and an audit trail.

For answers, score factual support, chess correctness, clarity, terminology and useful guidance on an anchored 1..5 scale. Record critical flags separately: illegal/tactical invention, unsupported source, personal-data disclosure or live assistance. A high style average cannot offset a critical defect. Keep examples explaining each score anchor and adjudicate disagreement rather than averaging away a safety issue.

## Escalation and acceptance

Quarantine ambiguous rights, disputed facts and critical policy failures. A candidate remains withheld while required reviewers or evidence are missing. The public UI must not display an independent review badge until actual review exists. Model-generated judgments can help triage but cannot be the sole reviewer of their own outputs.

Acceptance requires identified reviewers, rubric version, blind/randomized candidate presentation, case-level findings and a reproducible sign-off record. The existing 40 golden cases and six original notes still need independent chess/bilingual review. This milestone supplies policy and metadata, not fictional reviewer approvals or a complete labeling operation. Access to private review samples must itself be authorized and retained only for the approved purpose.
