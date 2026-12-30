# Platform REST service contracts

## Implemented transport rules

Source authority is `services/api/src/main.ts`, `router.ts`, `platform.ts` and `study.ts`. Routes below are relative to `/api/v1`. Better Auth is mounted separately at `/api/auth/{*path}`; use the installed library's client/types and configured flow rather than a second custom auth protocol. [Study API](ai/33-ai-api-documentation.md) specifies `/api/chessmind` and the private worker.

Except health and signed-out GET `/me`, a Better Auth session is required. Guests may access casual features; rated requires verified non-anonymous identity. Mutations enforce JSON (empty DELETE allowed) and reject a mismatched supplied Origin. The account router limits 180 requests/minute/user via Redis. Server JSON limit is 256 KiB. Responses disable caching. Never log socket tickets or credentials.

Successful handlers return HTTP 200 JSON. Shared error envelope is `{error:string,issues?:[{path,message}]}`. Failures include 400 validation, 401 session, 403 eligibility/role, 404 unavailable owned resource, 409 conflict/duplicate, 413 body cap, 415 media type, 429 quota and 503 dependency failure. Messages are human text rather than stable machine codes. Existing Zod objects strip unknown fields; new offline typed tools instead forbid them.

## Identity, matchmaking and games

`GameRequest = {control:'1+0'|'3+2'|'5+0'|'10+0'|'15+10',rated?:boolean}` with rated default false. UUID means a validated UUID string where the service uses its UUID validator; account user IDs are opaque text.

| Method / route | Request | Success and authorization |
| --- | --- | --- |
| GET `/health` | none | `{ok:true,service:'rookaxis-platform',version:1}` if PostgreSQL/Redis reachable; 503 `{ok:false}` otherwise |
| GET `/me` | none | Signed-out `null`; otherwise `{user,profile,ratings,activeGameId,matchmaking,consent:{training}}`; initializes profile/pools |
| PATCH `/profile` | `{bio,country,locale}` | `{ok:true}`; bio trimmed max600, country empty or two uppercase letters, locale en/bn; all required |
| POST `/matchmaking` | GameRequest | `{status:'queued',control,rated}` or `{status:'matched',gameId}`; eligibility/exclusion checks |
| DELETE `/matchmaking` | none | `{status:'cancelled'}`; own queue entry |
| POST `/challenges` | GameRequest | `{id,challengeId,control,rated,expiresIn:900}`; player eligibility |
| GET `/challenges/:id` | UUID | `{id,control,rated,expiresAt,gameId,creator}` while unexpired; authenticated link holder |
| POST `/challenges/:id/accept` | UUID | `{status:'matched',gameId}`; eligible parties, no self/block; participant retry returns same game |
| GET `/games` | optional opaque string query `cursor` from the previous response | `{items,nextCursor}`; own games, up to30, descending `(created_at,id)` ordering; null cursor at end |
| GET `/games/:id` | UUID | Own `live_games` row plus `gameId` and ordered `{seq,type,payload,createdAt}` events |
| POST `/socket-ticket` | `{gameId:UUID}` | `{ticket,wsUrl:'/ws/v1',gameId}`; owned seat, 30-second single-use ticket |

Archive items contain `id,control,rated,status,seq,result,createdAt,finishedAt,whiteId,blackId,whiteName,blackName`. Treat `nextCursor` as opaque and URL-encode it. Its versioned key preserves PostgreSQL microseconds and the UUID tie breaker. Invalid, repeated or legacy timestamp cursors return HTTP 400; refresh from the first page. Cursors never grant access to another player's games. Pagination is a keyset traversal, not a snapshot: newly inserted newer games appear after a refresh. Profile/rating and raw game fields are specified by the [dictionary](database-reference.md). Existing game detail returns the stored row shape to its participant; a stable DTO should avoid exposing new internal columns automatically. [Realtime](realtime-spec.md) defines ticket consumption, socket protocol and recovery.

## Safety and study aliases

| Method / route | Request | Success / guard |
| --- | --- | --- |
| GET `/blocks` | none | `{items:[{targetId}]}` for own blocks |
| POST or DELETE `/blocks/:id` | Opaque other user ID | `{ok:true}`; idempotent add/remove, no self-block |
| POST `/reports` | `{targetId,gameId?,reason,detail?}` | `{id,status:'open'}`; reason abuse/cheating/stalling/other, target1..128, detail trimmed max2000; game/target membership checked when supplied |
| GET `/admin/reports` | none | `{items}` up to100 open reports; moderator/admin |
| POST `/admin/reports/:id` | `{resolution,suspendHours?}` | `{ok:true}`; resolution trimmed3..2000, integer hours0..8760 default0; moderator/admin, audited transaction |
| GET `/admin/audit` | none | `{items}` latest100; moderator/admin |
| POST `/study/analyze` | Study input | Same durable job as compatible study router |
| GET or DELETE `/study/jobs/:id` | Owned UUID | Read/cancel per study contract |
| POST `/training/consent` | `{enabled:boolean}` | Consent update/withdrawal cascade |
| GET or POST `/training/contributions` | none or `{pgn,rights:true}` | Own summaries or validated source |
| DELETE `/training/contributions/:id` | Own UUID | Source revocation |

## Target API conventions

No shared club/tournament/study, billing, federation, registry activation or LLM endpoint is present. Future mutation inputs require strict schemas, resource ACL, idempotency for externally retried creation and optimistic revision for edits. Responses use resource ID/revision and explicit async state; cursors are opaque composite keys. Proposed families: `/studies` with chapter/node edits and sharing; `/courses` with progress; `/clubs` with membership; `/tournaments` with registration/round/results; `/puzzles` with versioned solves; `/billing` for hosted checkout/entitlements. Payment webhooks use provider signatures and unique provider-event IDs.

The [target schema](target-domain-schema.md) defines ownership and constraints, and [backlog](implementation-backlog.md) sets acceptance. Knowing a UUID grants no private access. Conflicting edits return409; private-resource failures should avoid revealing existence. Machine-readable OpenAPI generation remains follow-up work; this source-checked matrix documents actual behavior without claiming generated schemas or speculative handlers already exist.
