# 33. AI API Documentation

## Existing browser/account routes

The following compatible study router is mounted at **`/api/chessmind`**, not `/api/study`. Mutations require same-origin policy where Origin is supplied and JSON content type (empty DELETE is allowed). Except status, requests require a Better Auth session, including an established guest. Successful handlers use HTTP 200; body job state conveys asynchronous progress.

| Method / relative route | Input / output and guard |
| --- | --- |
| GET `/status` | Allowlisted worker/model research metadata; 503 when worker unavailable |
| POST `/session` | No required fields; `{consent:boolean}` |
| POST `/consent` | `{enabled:boolean}` (legacy `consent` alias); consent/training flags; withdrawal cascades |
| GET `/contributions` | Up to 100 own eligible source summaries in `{items}` |
| POST `/contributions` | `{pgn:string(1..200000),rights:true}`; own source summary; active consent required |
| DELETE `/contributions/:id` | Own UUID; `{ok:true}`; revokes/redacts |
| POST `/analyze` | `{fen:string(15..150),locale?:en|bn,intent?:explain|plan}`; defaults en/explain; `{id,status:'queued'}` |
| GET `/jobs/:id` | Own UUID; `{id,status,result,error}`; no delivery during live human game |
| DELETE `/jobs/:id` | Own UUID; `{status:'cancelled'}`; idempotent even if no row updated |

Analyze is limited to 10 submissions/minute/user and blocked in any human game. Job states are `queued|running|completed|failed|cancelled`. Worker results include normalized FEN, `turn:w|b`, nullable terminal result, engine lines, nullable policy, coaching and trace. Engine scores are White-perspective; optional mate is distinct from cp.

## Private and offline contracts

FastAPI offers authenticated GET `/v1/status`, POST `/v1/analyze` and POST `/v1/data/validate`, all with `X-Worker-Secret`. Validation returns sanitized `{positions:[{fen,move}]}` under existing caps. Worker input/validation is not an account authorization substitute. Public error envelope is `{error,issues?}`; malformed inputs, missing auth, forbidden study, missing own source/job and quota return 400/401/403/404/429 as applicable; dependency failures return 503.

The new `{tool,input}` dispatcher is **offline only**; see [tool contract](07-chess-tools-api.md). There is no new registry, LLM generation or tools HTTP route. A future versioned gateway must document its own strict schemas and reapply authorization, rather than exposing the worker directly. [Platform REST contracts](../api-contracts.md) cover account/game endpoints.
