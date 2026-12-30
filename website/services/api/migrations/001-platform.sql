-- Shared authority schema. Every change after release must use a new migration.
CREATE TABLE IF NOT EXISTS "user" (
  id text PRIMARY KEY, name text NOT NULL, email text NOT NULL UNIQUE,
  "emailVerified" boolean NOT NULL DEFAULT false, image text,
  "isAnonymous" boolean NOT NULL DEFAULT false,
  "createdAt" timestamptz NOT NULL DEFAULT now(), "updatedAt" timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS session (
  id text PRIMARY KEY, "userId" text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE, "expiresAt" timestamptz NOT NULL,
  "ipAddress" text, "userAgent" text,
  "createdAt" timestamptz NOT NULL DEFAULT now(), "updatedAt" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS session_user_idx ON session("userId");
CREATE TABLE IF NOT EXISTS account (
  id text PRIMARY KEY, "userId" text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  "accountId" text NOT NULL, "providerId" text NOT NULL, "accessToken" text, "refreshToken" text,
  "idToken" text, "accessTokenExpiresAt" timestamptz, "refreshTokenExpiresAt" timestamptz,
  scope text, password text,
  "createdAt" timestamptz NOT NULL DEFAULT now(), "updatedAt" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS account_user_idx ON account("userId");
CREATE TABLE IF NOT EXISTS verification (
  id text PRIMARY KEY, identifier text NOT NULL, value text NOT NULL,
  "expiresAt" timestamptz NOT NULL, "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS verification_identifier_idx ON verification(identifier);
CREATE TABLE IF NOT EXISTS "rateLimit" (id text PRIMARY KEY, key text NOT NULL UNIQUE, count integer NOT NULL, "lastRequest" bigint NOT NULL);

CREATE TABLE IF NOT EXISTS profiles (
  user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  bio text NOT NULL DEFAULT '', country text NOT NULL DEFAULT '', locale text NOT NULL DEFAULT 'en',
  role text NOT NULL DEFAULT 'player' CHECK(role IN ('player','moderator','admin')),
  suspended_until timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS ratings (
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  pool text NOT NULL CHECK(pool IN ('bullet','blitz','rapid')),
  rating double precision NOT NULL DEFAULT 1500,
  deviation double precision NOT NULL DEFAULT 350,
  volatility double precision NOT NULL DEFAULT 0.06,
  games integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,pool)
);
CREATE TABLE IF NOT EXISTS live_games (
  id uuid PRIMARY KEY, white_id text NOT NULL, black_id text NOT NULL,
  control text NOT NULL, rated boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'active', state jsonb NOT NULL DEFAULT '{}',
  seq bigint NOT NULL DEFAULT 0, owner_epoch bigint NOT NULL DEFAULT 0,
  lease_owner text, lease_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(), finished_at timestamptz, result jsonb,
  CHECK(white_id <> black_id)
);
CREATE INDEX IF NOT EXISTS game_white_idx ON live_games(white_id,created_at DESC);
CREATE INDEX IF NOT EXISTS game_black_idx ON live_games(black_id,created_at DESC);
CREATE TABLE IF NOT EXISTS user_active_games (
  user_id text PRIMARY KEY, game_id uuid NOT NULL REFERENCES live_games(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS game_events (
  game_id uuid NOT NULL REFERENCES live_games(id) ON DELETE CASCADE,
  seq bigint NOT NULL, type text NOT NULL, payload jsonb NOT NULL,
  request_id text, actor_id text, created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(game_id,seq), UNIQUE(game_id,actor_id,request_id)
);
CREATE TABLE IF NOT EXISTS platform_outbox (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, event_type text NOT NULL,
  aggregate_id text NOT NULL, payload jsonb NOT NULL,
  processed_at timestamptz, attempts integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS outbox_pending_idx ON platform_outbox(id) WHERE processed_at IS NULL;
CREATE TABLE IF NOT EXISTS rating_results (
  game_id uuid PRIMARY KEY REFERENCES live_games(id), pool text NOT NULL,
  white_before jsonb NOT NULL, white_after jsonb NOT NULL,
  black_before jsonb NOT NULL, black_after jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS matchmaking_queue (
  user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  control text NOT NULL, rated boolean NOT NULL, rating double precision NOT NULL,
  joined_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS matchmaking_control_idx ON matchmaking_queue(control,rated,joined_at);
CREATE TABLE IF NOT EXISTS challenges (
  id uuid PRIMARY KEY, creator_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  control text NOT NULL, rated boolean NOT NULL DEFAULT false,
  expires_at timestamptz NOT NULL DEFAULT (now()+interval '15 minutes'),
  accepted_by text, game_id uuid REFERENCES live_games(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS blocks (
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  target_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,target_id), CHECK(user_id<>target_id)
);
CREATE TABLE IF NOT EXISTS reports (
  id uuid PRIMARY KEY, reporter_id text, target_id text NOT NULL,
  game_id uuid REFERENCES live_games(id), reason text NOT NULL, detail text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'open', resolution text,
  created_at timestamptz NOT NULL DEFAULT now(), resolved_at timestamptz
);
CREATE TABLE IF NOT EXISTS audit_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor_id text NOT NULL,
  action text NOT NULL, target_id text, detail jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS training_consent (
  user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT false, revision integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS training_sources (
  id uuid PRIMARY KEY, user_id text REFERENCES "user"(id) ON DELETE SET NULL,
  license text NOT NULL, sha256 text NOT NULL, content jsonb NOT NULL,
  eligible boolean NOT NULL DEFAULT true, positions integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(), revoked_at timestamptz,
  UNIQUE(user_id,sha256)
);
CREATE TABLE IF NOT EXISTS model_memberships (
  model_version text NOT NULL, source_id uuid NOT NULL REFERENCES training_sources(id),
  eligible boolean NOT NULL DEFAULT true, PRIMARY KEY(model_version,source_id)
);
CREATE TABLE IF NOT EXISTS model_retrain_requests (
  model_version text PRIMARY KEY, reason text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), completed_at timestamptz
);
CREATE TABLE IF NOT EXISTS ai_jobs (
  id uuid PRIMARY KEY, user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'queued', input jsonb NOT NULL, result jsonb, error text,
  attempts integer NOT NULL DEFAULT 0, claim_token uuid, lease_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ai_pending_idx ON ai_jobs(status,created_at);
CREATE TABLE IF NOT EXISTS legacy_imports (
  source_hash text NOT NULL, source_id text NOT NULL, imported_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(source_hash,source_id)
);
