# Future domain schema contracts

These tables are **design-only**, not migration 002 and not implemented shared features. The [dictionary](database-reference.md) is authoritative for present DDL. This specification defines the next bounded contexts so each can receive a reviewed migration and API without redesigning identity/game authority.

## Common conventions

Unless stated otherwise, `id uuid PRIMARY KEY`, `created_at timestamptz NOT NULL DEFAULT now()` and `updated_at timestamptz NOT NULL DEFAULT now()` accompany every entity row; association rows use the composite primary keys listed. User references are `text` matching Better Auth. All listed columns are NOT NULL unless marked `?`; state strings use CHECK constraints with enumerated values defined by their domain. Foreign keys target the named entity's primary key. User deletion uses reviewed tombstones/anonymization for durable history, not cascades through completed competitions/billing/audit. Private resource reads join membership in the same authorization path.

## Shared study and learning

| Proposed table | Additional columns and constraints | Indexes |
| --- | --- | --- |
| studies | owner_id text FK user; title text CHECK length 1..160; visibility text CHECK private/unlisted/public; revision bigint DEFAULT 1 CHECK >0; archived_at timestamptz? | (owner_id,updated_at DESC), partial public visibility |
| study_members | study_id uuid FK studies; user_id text FK user; role text CHECK viewer/editor; PK(study_id,user_id) | (user_id,study_id) |
| study_chapters | study_id uuid FK studies; ordinal int CHECK >=0; title text; initial_fen text; variant text; revision bigint CHECK >0; UNIQUE(study_id,ordinal) | (study_id,ordinal) |
| study_nodes | chapter_id uuid FK study_chapters; parent_id uuid?; uci text?; fen text; annotation jsonb CHECK object; sibling_order int CHECK >=0; UNIQUE(id,chapter_id); composite FK(parent_id,chapter_id) to study_nodes(id,chapter_id) | (chapter_id,parent_id,sibling_order) |
| courses | author_id text FK user; title text; locale text CHECK en/bn; visibility text CHECK draft/private/public; content_version int CHECK >0; license_id text | (visibility,locale,created_at DESC) |
| lessons | course_id uuid FK courses; ordinal int CHECK >=0; title text; content jsonb CHECK object; UNIQUE(course_id,ordinal) | (course_id,ordinal) |
| lesson_progress | user_id text FK user; lesson_id uuid FK lessons; content_version int CHECK >0; completed_at timestamptz?; progress jsonb CHECK object; PK(user_id,lesson_id,content_version) | (user_id,completed_at DESC) |

Node moves/FEN must be replay-validated before commit; SQL does not prove chess legality. Root nodes require null parent/UCI, descendants require both; enforce one root per chapter with a partial unique index and prohibit cycles through validated append-only tree creation. Moving nodes between chapters is forbidden. Chapter edits require `WHERE revision=expectedRevision`; on conflict return 409 and retain both drafts. Deleting a study first archives it and revokes sharing; physical purge follows retention review. Course publication pins content/rights revision so progress is not reinterpreted after edits.

## Puzzle and repertoire

| Proposed table | Additional columns and constraints | Indexes |
| --- | --- | --- |
| puzzles | initial_fen text; variant text; solution jsonb CHECK array; source_uri text; license_id text; review_status text CHECK pending/approved/retired; difficulty real?; content_sha256 text UNIQUE | (review_status,difficulty) |
| puzzle_attempts | user_id text FK user; puzzle_id uuid FK puzzles; request_id uuid; solved boolean; hint_count int CHECK >=0; elapsed_ms bigint CHECK >=0; moves jsonb CHECK array; UNIQUE(user_id,request_id) | (user_id,created_at DESC),(puzzle_id,created_at DESC) |
| repertoires | owner_id text FK user; title text; side text CHECK white/black; revision bigint CHECK >0 | (owner_id,updated_at DESC) |
| repertoire_positions | repertoire_id uuid FK repertoires; position_key text; fen text; moves jsonb CHECK array; due_at timestamptz; strength real CHECK >=0; PK(repertoire_id,position_key) | (repertoire_id,due_at) |

Puzzle solutions require engine and legal-line verification plus a human publication gate. Attempt scoring is server-derived from a pinned solution version; a resubmitted request ID never duplicates progress. Repertoire due dates can change only through owned study events; transposition keys include variant, turn, castling and en-passant semantics. Future source records should point into the research registry only when their rights permit that usage separately.

## Clubs and competitions

| Proposed table | Additional columns and constraints | Indexes |
| --- | --- | --- |
| clubs | owner_id text FK user; slug text UNIQUE; name text; visibility text CHECK private/public; description text | (visibility,created_at DESC) |
| club_members | club_id uuid FK clubs; user_id text FK user; role text CHECK member/moderator/organizer; status text CHECK invited/active/suspended; joined_at timestamptz?; PK(club_id,user_id) | (user_id,status) |
| tournaments | organizer_id text FK user; club_id uuid? FK clubs; format text CHECK swiss/arena/round-robin; variant text; control text; rated boolean; status text CHECK draft/registration/running/finished/cancelled; starts_at timestamptz; ends_at timestamptz?; rules jsonb CHECK object; rules_version int CHECK >0 | (status,starts_at),(club_id,starts_at DESC) |
| tournament_entries | tournament_id uuid FK tournaments; user_id text FK user; seed_rating real; status text CHECK registered/withdrawn/disqualified; joined_at timestamptz; PK(tournament_id,user_id) | (user_id,tournament_id) |
| tournament_rounds | tournament_id uuid FK tournaments; number int CHECK >0; state text CHECK pairing/playing/closed; pairing_seed bigint; pairing_version text; published_at timestamptz?; UNIQUE(tournament_id,number); UNIQUE(id,tournament_id) | (tournament_id,state) |
| tournament_pairings | tournament_id uuid; round_id uuid; board_no int CHECK >0; white_id text; black_id text?; game_id uuid? FK live_games UNIQUE; bye boolean; result jsonb?; composite FK(round_id,tournament_id) to tournament_rounds; composite seat FKs to tournament_entries(tournament_id,user_id); UNIQUE(round_id,board_no); CHECK white_id differs from nonnull black_id | (tournament_id,round_id) |
| tournament_adjustments | tournament_id uuid FK tournaments; actor_id text FK user; request_id uuid UNIQUE; reason text; target_pairing_id uuid? FK tournament_pairings; previous jsonb; replacement jsonb | (tournament_id,created_at) |

Round publication locks the tournament and writes pairings in one transaction. Enforce one participation per player/round via a separate round-seat association or a constraint trigger in the implementation migration; two independent unique seat columns do not prevent cross-color duplicates. A bye has no opponent/game and a fixed rules-derived score. Swiss excludes rematches and applies published tie-break rules; Arena derives eligibility from committed completion events; round-robin uses a persisted deterministic schedule. Finished results remain immutable; adjustments append with operator rationale and versioned standings recalculation. Never rewrite the game rating ledger through a tournament UI.

## Gamification, notifications and moderation

| Proposed table | Additional columns and constraints | Indexes |
| --- | --- | --- |
| xp_events | user_id text FK user; cause_type text; cause_id text; amount int CHECK amount<>0; rules_version int; UNIQUE(user_id,cause_type,cause_id,rules_version) | (user_id,created_at DESC) |
| achievement_awards | user_id text FK user; achievement_key text; rules_version int; evidence jsonb CHECK object; PK(user_id,achievement_key,rules_version) | (user_id,created_at DESC) |
| notifications | user_id text FK user; event_id uuid; kind text; payload jsonb CHECK object; read_at timestamptz?; UNIQUE(user_id,event_id) | (user_id,created_at DESC), partial unread |
| moderation_appeals | report_id uuid FK reports; appellant_id text FK user; status text CHECK open/reviewing/resolved; detail text; resolution text?; resolver_id text? FK user; resolved_at timestamptz? | (status,created_at),(appellant_id,created_at DESC) |

XP is an append-only ledger: corrections are compensating rows, never silent edits. Notifications contain an authorized resource reference instead of duplicating private content. Appeal decisions append operator audit entries atomically; reporter confidentiality and evidence ACL remain separate from the appealed user's view. Chat storage is deferred until moderation staffing and retention are defined.

## Billing and verified external identity

| Proposed table | Additional columns and constraints | Indexes |
| --- | --- | --- |
| billing_customers | user_id text FK user UNIQUE; provider text; provider_customer_id text; UNIQUE(provider,provider_customer_id) | user unique |
| billing_webhook_events | provider text; provider_event_id text; received_at timestamptz; signature_verified boolean CHECK true; payload_sha256 text; processing_state text CHECK received/applied/failed; processed_at timestamptz?; UNIQUE(provider,provider_event_id) | (processing_state,received_at) |
| subscriptions | customer_id uuid FK billing_customers; provider_subscription_id text UNIQUE; plan_key text; state text CHECK pending/active/past_due/cancelled/expired; period_end timestamptz?; revision bigint CHECK >0 | (customer_id,state) |
| entitlements | user_id text FK user; feature_key text; subscription_id uuid? FK subscriptions; expires_at timestamptz?; revision bigint CHECK >0; PK(user_id,feature_key) | (subscription_id),(expires_at) |
| federation_links | user_id text FK user; federation text; external_id text; review_status text CHECK pending/verified/rejected/revoked; evidence_uri text?; reviewer_id text? FK user; verified_at timestamptz?; UNIQUE(federation,external_id) | (user_id,federation) |

Hosted billing is provider-specific and has no selected provider yet. Persist only minimal verified event facts; no payment card data. Event deduplication and entitlement transition commit together, with provider version/time ordering preventing stale webhooks from reactivating a cancelled plan. Federation IDs are verified claims; an official rating/submission requires a separately authorized integration.

## Target relationship overview

```mermaid
erDiagram
  USER ||--o{ STUDIES : owns
  STUDIES ||--o{ STUDY_MEMBERS : grants
  STUDIES ||--o{ STUDY_CHAPTERS : contains
  STUDY_CHAPTERS ||--o{ STUDY_NODES : contains
  COURSES ||--o{ LESSONS : contains
  LESSONS ||--o{ LESSON_PROGRESS : records
  PUZZLES ||--o{ PUZZLE_ATTEMPTS : receives
  REPERTOIRES ||--o{ REPERTOIRE_POSITIONS : contains
  CLUBS ||--o{ CLUB_MEMBERS : grants
  CLUBS o|--o{ TOURNAMENTS : hosts
  TOURNAMENTS ||--o{ TOURNAMENT_ENTRIES : admits
  TOURNAMENTS ||--o{ TOURNAMENT_ROUNDS : schedules
  TOURNAMENT_ROUNDS ||--o{ TOURNAMENT_PAIRINGS : publishes
  LIVE_GAMES o|--o| TOURNAMENT_PAIRINGS : backs
  TOURNAMENTS ||--o{ TOURNAMENT_ADJUSTMENTS : audits
  USER ||--o{ XP_EVENTS : earns
  USER ||--o{ ACHIEVEMENT_AWARDS : earns
  USER ||--o{ NOTIFICATIONS : receives
  REPORTS ||--o{ MODERATION_APPEALS : receives
  USER ||--o| BILLING_CUSTOMERS : links
  BILLING_CUSTOMERS ||--o{ SUBSCRIPTIONS : holds
  SUBSCRIPTIONS o|--o{ ENTITLEMENTS : grants
  USER ||--o{ FEDERATION_LINKS : claims
```

## Migration acceptance

Implement one context per migration with populated-database upgrade fixtures, ACL/IDOR tests, index plans, optimistic-concurrency cases and archive/delete policy. Stage shared studies/learning first, then competitions/community, then billing/integrations. A migration must resolve cross-color round seats, recursive study integrity and provider-specific subscription ordering before implementation; the specification calls out these invariants instead of claiming simple foreign keys already enforce them.
