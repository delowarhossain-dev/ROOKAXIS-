# 27. AI Coach UX Specification

## Existing experience and target behavior

The current ChessMind study mode provides bounded Stockfish candidates, replayable verified lines and original curated English/Bengali text. Present it as verified fallback; candidate research cards remain withheld. New offline evaluation/retrieval tools do not change the live workbench or add an active LLM.

The target coach starts from an explicit position/finished-game selection, intent and locale. Show queued/running/completed/failed/cancelled states, an accessible board, legal line controls, sources and the analysis limit. Distinguish engine facts, curated knowledge and model explanation through clear attribution. If facts conflict or generation times out, retain the board and offer a grounded fallback/retry with a useful reason.

## Assistance and acceptance

During every live human game disable study entry and result delivery with a clear explanation that study resumes after finishing. The server check is authoritative; hiding UI alone is insufficient. Do not stream tactical hints before eligibility is resolved. A source opens an authorized note with version/attribution. Long Bengali paragraphs wrap comfortably, SAN remains legible and keyboard/focus behavior follows the [platform PRD](../product-spec.md).

Acceptance: language switching, empty input, engine unavailability, cancellation, refresh, stale result, worker timeout and entering a human game during analysis. No optimistic accuracy/Elo score or fabricated review badge. Human testing must check that beginners understand why a candidate is suggested and what remains uncertain. These LLM-specific screens are contracts for later implementation, not newly shipped UI.
