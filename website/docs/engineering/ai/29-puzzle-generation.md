# 29. Puzzle Generation Specification

## Proposed authoring pipeline

Generate candidates only from lawful, approved source games or original compositions after legality replay. A bounded engine scan identifies an instructional turning point, then a deeper independent verification checks a defensible solution, alternatives, opponent replies and terminal state. Store engine/config versions, source provenance, motifs, difficulty evidence and author/reviewer. An LLM may draft prose; it cannot certify the solution.

Define equivalence and acceptable alternatives explicitly rather than demanding a single line when several moves preserve the objective. Handle castling, en passant, underpromotion, forced mate and both colors. Reject trivial already-terminal setups, duplicate positions and solutions depending on unknown history. Motifs derived by heuristic/model carry confidence and review status.

## Publication and acceptance

Keep generated candidates private until legal/solution validation and human editorial review pass. Publishing creates an immutable puzzle version; corrections retire or supersede it without corrupting player progress. Difficulty needs calibrated solve data and uncertainty; engine depth or a language model's guess is not a rating. Hint progression should teach the motif without immediately revealing the move.

Acceptance includes alternative winning moves, ambiguous defense, source withdrawal, duplicated solve events, locale consistency and keyboard-accessible board progression. Current local puzzle/practice tools remain separate. This milestone creates no automatic puzzle generator, public puzzle dataset or global rating service. Shared puzzle tables and solve records are design-only in [target domain schema](../target-domain-schema.md).
