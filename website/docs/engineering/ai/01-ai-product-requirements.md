# 01. AI Product Requirements Document

## Product contract

ChessMind helps a player understand a study position, review a finished game and select practice. Required locales are Bengali and English. The first usable product is bounded Stockfish analysis with cited original notes; a domain-adapted LLM is a later candidate explanation layer. Move truth belongs to validated chess tools, never fluent prose. There is no automatic cheating judgment or live-human move adviser.

Inputs are an authorized study FEN/PGN, locale, intent and optional learning context. Outputs identify engine facts, candidate/PV, knowledge sources, limitations and experimental-model status. Quotas and cancel/retry states must be visible. Product acceptance requires owned job access, valid move replay, terminal-position handling, bilingual review and refusal of both rated and casual live-human assistance, including delivery of earlier results.

## Evidence and owner

Existing implementation is `study.ts` plus `chessmind/worker.py`; foundation evaluation/tools are offline modules. The proposed product owner signs journey acceptance, with chess/language reviewers signing explanation quality. Adoption metrics are completed reviews, useful-source feedback and retained practice; no Elo, expert-level understanding or learning gain is claimed without a separate controlled evaluation.
