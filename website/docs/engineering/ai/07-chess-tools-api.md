# 07. Chess Tools API Specification

## Implemented offline contract

`ai/chessmind/tools.py` accepts one strict discriminated object `{tool,input}`. Unknown fields/tools and coerced scalar types are rejected by Pydantic. `position.inspect` takes a valid standard FEN (15..150 characters), returns normalized FEN/turn/check/result/legal count and sorted UCI legal moves. `line.replay` takes the same FEN and 1..24 UCI moves, rejects each illegal/null move or continuation after a terminal/claimable study state, and returns verified SAN/UCI plus final facts. `knowledge.search` takes query 1..4000 characters, locale en/bn and integer limit 1..6, returning original source identities and lexical scores.

FEN alone has no historical repetition evidence; do not infer an earlier threefold draw from it. Study outcome uses `claim_draw=True`, a documented review convention distinct from the live game's explicit claim commands.

## Private service and acceptance

Existing `/v1/analyze` supplies isolated bounded Stockfish, validated PVs and White-perspective scores. Offline tools are not registered public HTTP routes and perform no shell/network/file-path actions. A future gateway must authorize study before dispatch and result delivery. Acceptance covers promotion, en passant, invalid boards, strict types, bounded lines, terminal states and preserved source IDs; tests live in `ai/tests/test_tools.py`.
