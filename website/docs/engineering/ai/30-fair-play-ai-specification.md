# 30. Fair Play AI Specification

## Existing enforceable boundary

The account study service checks `user_active_games` before submission and owned result reads, including casual games. Queue claiming/delivery also cancels or suppresses results when the user enters a human game. Match creation and study commit/delivery use the shared game lock where required. The private worker trusts its authenticated API caller; it does not independently know account game state. Offline golden refusals test answer behavior, not this authorization boundary.

Root extension/local-engine assistance has a separate boundary from the account platform and remains an audit/launch concern. No extension assistance path was changed in this milestone. A single product-wide fair-play claim requires reviewing these surfaces together.

## Investigation and acceptance

Future fair-play analytics may prioritize reports using documented, privacy-reviewed signals. Engine agreement, move-policy likelihood, a single unusual move or model confidence alone cannot justify sanctions. Require human evidence review, reasons, bounded access, retention and an appeal process; never expose detection thresholds as a user score. No new automated anti-cheat classifier is enabled.

Acceptance tests cover direct API bypass, old-result polling, cached answers, casual/rated games, matchmaking races, reconnect and worker completion after cancellation. Release a new model only if the same gate protects all dispatch/delivery paths. Account controls reduce in-platform assistance; they do not prove detection of outside devices or external services. [Threat model](31-ai-security-threat-model.md) assigns the remaining cross-surface work.
