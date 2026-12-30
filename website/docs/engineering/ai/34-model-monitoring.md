# 34. Model Monitoring Specification

## Operational signals

Track queued age/depth, completion/cancellation/failure counts, worker lease expiry, engine availability, latency and bounded analysis depth. A future LLM path adds active artifact/prompt/tool/knowledge versions, token/context distribution, GPU memory, throughput, timeout/fallback, schema rejection, citation/legality failures and per-locale quality samples. Keep high-cardinality request IDs in traces rather than metric labels.

Do not log raw PGNs, prompts, responses, contribution content, credentials or email by default. A trace records opaque job/request IDs, approved version identities, reason codes and timings. Access-controlled content sampling needs explicit purpose, retention and review authorization. Locale/outcome aggregates must avoid exposing individual player behavior.

## Quality and alert acceptance

Use fixed regression suites plus reviewed fresh samples; live traffic is not silently reused as training data. Compare each activated version to its release baseline and report slices, sample counts and uncertainty. A rise in fallback is an availability signal; low fallback does not establish factual quality. Separate policy denials from system errors.

Before activation define owners and numeric alerts from measured rehearsal, including unavailable eligibility service, failed artifact verification, stale queue, worker crash loop and discovered critical assistance/factual defect. Route critical defects to [incident response](36-ai-incident-response.md) and disable the implicated model while retaining authorized verified fallback. OpenTelemetry/Grafana integration, production dashboards and alert delivery are target work; the new standalone offline HTML evaluation report is not a live monitoring system.
