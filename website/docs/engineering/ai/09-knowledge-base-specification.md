# 09. Knowledge Base Specification

## Record and editorial contract

Current `chessmind/knowledge.json` contains six original English/Bengali notes with unique `id`, `title`, `en`, `bn`. The foundation loader rejects missing text and duplicate IDs. It is a small curated seed, not an independently certified chess encyclopedia. Preserve source IDs across edits; issue a new corpus hash/version whenever content changes.

The target record adds source URI, author/rights basis, license reference, locale, topic/level tags, reviewer principal/time, content hash, version and retired flag. Each chunk points to its exact record/version and text span. A note may explain a general principle but cannot support an invented concrete tactic. Store board examples as legal FEN/PGN fixtures with explicit variant and rule semantics.

## Publication gate

A chess reviewer validates claims/examples and a Bengali-English reviewer checks meaning/terminology. Content owner approves rights and provenance. A revised or retired source triggers retrieval rebuild, citation compatibility review and cache invalidation. Acceptance includes paired-language completeness, no private PGN headers, replayable examples and stable source lookup. Expert verification remains pending for the current seed; the UI must not call it a fully verified corpus before sign-off.
