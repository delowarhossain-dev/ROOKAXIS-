# Rust Chess Core and Realtime Engine specification

## Existing module boundary

`services/game/src/rules.rs` owns serializable `GameState`, standard legality through shakmaty, SAN/UCI, repetition keys, outcomes and clock debit/increment. `src/main.rs` owns Axum upgrades, Redis tickets, rooms, PostgreSQL persistence, leases, presence and recovery. Each room is an `Arc<Mutex<Runtime>>`; this serializes commands and ticker writes for that game. It is a per-room lock design, not an existing actor mailbox. A later extraction may use `rules`, `protocol`, `room`, `persistence`, `clock` and `presence` modules without changing the wire contract.

## Wire protocol v1

Acquire an owned-game ticket with `POST /api/v1/socket-ticket` and connect through the gateway to `/ws/v1?ticket=...`. Redis `GETDEL` consumes the ticket once. The ticket binds identity, game, player role and expiry; anonymous access to arbitrary seats is forbidden. Avoid recording query tickets in access logs. Frames have an 8 KiB limit and connections enforce 80 text messages per 10-second window. Heartbeat ping is every 15 seconds, with 45-second inactivity disconnect.

```json
{"v":1,"type":"move","id":"client-request-uuid","gameId":"game-uuid","seq":12,"payload":{"uci":"e2e4"}}
```

`id` is a nonempty request identity up to 100 bytes in the Rust string check. `seq` is the last authoritative sequence the client observed; **clock commits also advance sequence**, so it is not a ply number. A client can alternatively submit `from`, `to`, `promotion` fields for a move, but new clients should use UCI. Unknown major versions, mismatched game IDs, stale sequence and unknown commands produce `error` and no accepted move.

| Command | Payload / behavior |
| --- | --- |
| sync | Empty object; returns current snapshot without mutation |
| move | Legal UCI with explicit promotion suffix when required |
| resign | Empty object; participant concedes |
| draw-offer | Empty object; records the offer until accepted or cleared by move |
| draw-accept | Empty object; requires an opponent offer |
| draw-claim | Optional intended legal `uci`; validates threefold/50-move claim |

| Event | Meaning |
| --- | --- |
| snapshot | Full state at connect/sync or lag recovery |
| state | Committed mutation including terminal result |
| clock | Committed clock update with authoritative snapshot |
| ack | Durable successful request acknowledgment, same request ID |
| error | Rejected command; `payload.message` is display text, not a stable error code |
| paused | Persistence failure; stop speculative clock authority |
| reconnect | Ownership fenced; acquire a fresh ticket and reload |

Server events use the same envelope; unsolicited `id` is null. Snapshot fields include FEN, UCI/SAN moves, white/black milliseconds, side to move, rated/control/seats, lifecycle/result, offer, repetition keys, paused/recovery count and `serverNow`. Clients ignore older state, resync gaps and never overwrite a newer snapshot with an old duplicate acknowledgment. Stable machine-readable error codes are a future protocol extension.

## State machine and clocks

```mermaid
stateDiagram-v2
  [*] --> Active: API creates durable game and seats
  Active --> Active: legal command / clock commit
  Active --> Paused: uncertain storage write
  Paused --> Active: reload durable state and record recovery
  Active --> Fenced: another owner epoch wins
  Paused --> Fenced: another owner epoch wins
  Fenced --> [*]: reconnect to owner
  Active --> Finished: rule outcome / resignation / draw / flag / disconnect
  Finished --> [*]: archive and outbox processing
```

Clocks use monotonic `Instant` within the owner process. Debit the elapsed interval before evaluating a command, detect flag before accepting a later move, then grant increment only for a legal move. Clients interpolate display only. Ticker runs at 250 ms, normally persists after about one second, and stops charging while recovery is paused. Restart reloads the last committed clock and resumes from a new monotonic anchor; outage duration is intentionally not charged. This fairness policy must be visible to players.

Checkmate, stalemate, insufficient material, fivefold repetition and 75-move draw are automatic; 3-fold and 50-move draws require a claim, including an announced intended move. Timeout checks the opponent's possible mating material under the selected rules library. Disconnect adjudication begins after 90 seconds without any live connection for that participant; multiple sockets share presence. No lag-compensation time credit is currently implemented.

## Persistence, idempotency and recovery

One transaction compares `(owner_epoch,lease_owner,previous seq)`, updates snapshot and inserts the next event. Finishing also releases active seats and inserts `GameEnded` outbox data in the same transaction. Only after commit can the owner replace in-memory state, publish state and return `ack`. Unique `(game_id,actor_id,request_id)` makes duplicate retries return their original durable payload. Reusing an ID for a different command still denotes the original command; clients must never do that.

Ownership lease is 15 seconds. New owners acquire a database row lock and increment the epoch after lease eligibility; stale writers fail the fence. An uncertain COMMIT reply triggers a durable reload before any further write. Recovery must not replace a committed move with the process's earlier memory. A lagged broadcast subscriber gets a snapshot. Redis is a ticket/coordination dependency, not the game journal.

## Matchmaking and rating integration

Current controls are `1+0`, `3+2`, `5+0`, `10+0`, `15+10`. API pairing serializes through advisory transaction lock `823614003`, matches exact control/rated, excludes active/suspended/blocked parties, and requires verification for rated play. Rated tolerance grows from 100 by 10 rating points per waited second to 800 using the queued candidate's wait. Seats and game creation are atomic; challenge acceptance replays to the same accepted game. Glicko-2 pools use estimated seconds `base + 40*increment`, with boundaries 180/600 seconds; rating consumer deduplicates by game ledger.

## Acceptance and planned hardening

Retain existing rules tests and API matching/rating tests. The deployed rehearsal must inject duplicate moves, stale clock sequence, dropped COMMIT reply, competing epochs, expired/replayed tickets, connection lag and restart. Confirm exactly one result/ledger update, legal replay and no acknowledged move loss. Add native PostgreSQL/Redis fault tests, bounded room eviction, clock event retention/load evidence and protocol error codes before broad scale. New variants and spectator roles require explicit versioned server authorization and outcome fixtures; browser variant support alone does not enable them here.
