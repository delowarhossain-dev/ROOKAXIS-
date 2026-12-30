# 19. Model Serving Specification

## Existing path

The NestJS study queue calls the private FastAPI worker with `X-Worker-Secret`; the worker runs one bounded Stockfish analysis at a time. It supplies verified lines and curated English/Bengali prose. Neither newly listed foundation LLM is loaded. New lexical retrieval and typed tools are offline modules, not public endpoints. Static Next.js hosting cannot supply these server capabilities.

## Target LLM path

Use a versioned internal gateway ahead of a pinned, compatibility-tested vLLM deployment. The API derives identity, ownership and live-game eligibility, persists the job and rechecks eligibility at delivery. Gateway fetches only authorized knowledge, supplies verified rule/engine facts, validates typed outputs and returns a bounded explanation or safe fallback. A candidate cannot provide the authorization decision. Limit queue length, concurrency, tokens, deadlines and tool iterations; cancel stale jobs and reject mismatched activation versions.

Responses identify model/artifact, prompt/tool/knowledge versions, trace ID and fallback reason without exposing private paths. Cache keys include exact position/history, locale, intent, policy and model versions; reauthorize each cache delivery. Never reuse a private answer across accounts through an unscoped key.

Acceptance requires architecture/context/quantization support, artifact hashes, startup health, memory/load tests, disconnect cancellation, invalid output fallback and live-game race tests. Registry activation, GPU server and HTTP tool dispatch remain future work; the seven metadata tables alone cannot serve or promote a model.
