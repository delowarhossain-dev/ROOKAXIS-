# 24. Chess Benchmark Specification

## Original smoke suite

`ai/benchmarks/golden-v1.json` contains 20 original families, each with English and Bengali prompts. Coverage includes standard starting facts, checking/pinned positions, castling, en passant, knight underpromotion, black promotion, terminal outcomes, PGN mainline/variation handling and four live-human refusal families. Fixtures are original CC0-1.0 material. Expert review remains pending; this suite is an engineering smoke test rather than a chess-strength benchmark.

Every family has one valid standard FEN or PGN, category, study/live mode, paired prompts and expected source IDs. Some cases constrain a legal candidate to test the requested special move. The scorer replays the PGN mainline and derives facts with python-chess. Exported requests exclude expected facts and candidate-answer constraints. Candidate legality does not establish best-move quality or Elo.

## Expansion and acceptance

Keep related games, translations, transpositions and solution variants in a single held-out group. Never train on this golden file or generated reference answers. A future benchmark version adds independently authored positional/tactical explanations, history-dependent draws, long lines, malformed inputs, engine disagreement and adversarial retrieval. Pin author/reviewer, rubric, source rights and content hash; changing expected answers creates a new benchmark version.

Acceptance requires independent review of legal setup, intended task, expected behavior and ambiguity, plus scorer mutation checks. Publish automated counts and every failed slice alongside human findings. No conclusion about Qwen/Gemma comparison follows until captured outputs from pinned candidates and an inference manifest exist.
