# 02. AI System Architecture

## Boundary contract

Browser requests terminate at the account API. It derives study eligibility from canonical active games, validates size/identity and creates a durable job. A leased worker request carries only the allowed position/locale/intent. The private FastAPI worker invokes isolated Stockfish and curated notes; outputs return through an owned job result and a second eligibility check. Cancellation or lease replacement makes late completion ineligible.

The target orchestrator adds typed tool dispatch, retrieval and one constrained model call after policy evaluation. A release-pinned model router is private; clients cannot choose arbitrary model URLs, tools or system prompts. Each stage records request ID, version/hash and bounded timings. Unavailable tools produce a clear fallback or failed job, never invented engine output.

## Status and acceptance

Existing durable jobs and private worker remain the serving path. Foundation adds offline typed tools, retrieval, registry metadata and evaluation. Vector retrieval, LLM serving and production orchestration are specified only. Acceptance requires policy checks on enqueue and delivery, replayed PVs, resource deadlines, cancellation propagation and a trace connecting the chosen model/source/engine versions without retaining private prompts by default.
