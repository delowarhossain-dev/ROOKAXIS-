# 28. Game Review Specification

## Analysis contract

Review consumes an owned/authorized completed standard game, replays legality and records the exact engine build/options, time/depth budget and score perspective. Existing board review and private single-position analysis are bounded tools; a durable whole-game cloud review pipeline is future work. Missing engine output produces a partial review with explicit gaps, never invented evaluation.

For each reviewed ply retain before/after position, legal move, bounded candidate PV, centipawn/mate representation and annotation provenance. Mate scores require separate semantics; do not treat sentinel centipawns as an ordinary numeric accuracy measure. Use a documented loss/classification function with tests for both colors, forced moves, promotions, terminal outcomes and tablebase evidence. Avoid presenting a made-up global accuracy percentage.

## Delivery and acceptance

Proposed asynchronous review is idempotent by game/version/engine-config, checks ownership before queueing and delivery, supports cancellation and exposes progress/partial failures. Current live-game study gates apply even to an old game's review while the user is playing another human game. Coaching uses verified facts and reviewed notes, with optional model prose only after release approval.

Acceptance covers legal replay, deterministic labeling under a fixed captured engine result, cache invalidation on version change, stale-worker fencing, result privacy and retry without duplicate billing or computation. Long-game chunking, analysis persistence, export, retention and a durable review API need implementation; source games do not enter training without the separate explicit consent/rights flow.
