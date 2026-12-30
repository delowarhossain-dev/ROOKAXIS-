-- Research metadata only. This migration creates no serving activation pointer.
-- Runtime account contributions remain governed by 001's consent/membership flow.
CREATE TABLE IF NOT EXISTS ai_datasets (
  id uuid PRIMARY KEY,
  name text NOT NULL UNIQUE CHECK (length(trim(name)) BETWEEN 1 AND 160),
  description text NOT NULL DEFAULT '',
  purpose text NOT NULL CHECK (purpose IN ('training','evaluation','knowledge','research')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ai_dataset_versions (
  id uuid PRIMARY KEY,
  dataset_id uuid NOT NULL REFERENCES ai_datasets(id),
  version text NOT NULL CHECK (length(trim(version)) BETWEEN 1 AND 80),
  content_sha256 text NOT NULL CHECK (content_sha256 ~ '^[a-f0-9]{64}$'),
  manifest_sha256 text NOT NULL CHECK (manifest_sha256 ~ '^[a-f0-9]{64}$'),
  source_uri text NOT NULL CHECK (length(trim(source_uri)) > 0),
  license_id text NOT NULL CHECK (length(trim(license_id)) > 0),
  license_uri text NOT NULL CHECK (length(trim(license_uri)) > 0),
  provenance jsonb NOT NULL CHECK (jsonb_typeof(provenance) = 'object'),
  -- Account contributions require a future atomic consent/lineage bridge.
  rights_basis text NOT NULL CHECK (rights_basis IN ('original','public-license','separately-authorized')),
  partition text NOT NULL CHECK (partition IN ('train','validation','test','golden','knowledge','mixed')),
  records bigint NOT NULL CHECK (records > 0),
  review_status text NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending','approved','rejected','revoked')),
  reviewer_id text, reviewed_at timestamptz, review_note text NOT NULL DEFAULT '',
  training_allowed boolean NOT NULL DEFAULT false,
  evaluation_allowed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(dataset_id,version),
  CHECK ((review_status = 'pending' AND reviewer_id IS NULL AND reviewed_at IS NULL)
      OR (review_status <> 'pending' AND reviewer_id IS NOT NULL AND length(trim(reviewer_id)) > 0 AND reviewed_at IS NOT NULL)),
  CHECK (NOT training_allowed OR (review_status = 'approved' AND partition IN ('train','validation','mixed'))),
  CHECK (NOT evaluation_allowed OR review_status = 'approved'),
  CHECK (partition NOT IN ('golden','test') OR NOT training_allowed)
);
CREATE INDEX IF NOT EXISTS ai_dataset_versions_dataset_idx ON ai_dataset_versions(dataset_id,created_at DESC);
CREATE INDEX IF NOT EXISTS ai_dataset_versions_review_idx ON ai_dataset_versions(review_status);

CREATE TABLE IF NOT EXISTS ai_model_versions (
  id uuid PRIMARY KEY,
  model_key text NOT NULL CHECK (length(trim(model_key)) BETWEEN 1 AND 160),
  version text NOT NULL CHECK (length(trim(version)) BETWEEN 1 AND 80),
  family text NOT NULL CHECK (family IN ('language','move-policy','mistake','embedding','research')),
  base_model_id text, base_revision text, base_license_id text,
  artifact_uri text NOT NULL CHECK (length(trim(artifact_uri)) > 0),
  artifact_sha256 text NOT NULL CHECK (artifact_sha256 ~ '^[a-f0-9]{64}$'),
  architecture jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(architecture) = 'object'),
  stage text NOT NULL DEFAULT 'candidate' CHECK (stage IN ('draft','candidate','retired')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(model_key,version),
  CHECK ((base_model_id IS NULL AND base_revision IS NULL AND base_license_id IS NULL)
      OR (base_model_id IS NOT NULL AND base_revision IS NOT NULL AND base_license_id IS NOT NULL
          AND length(trim(base_model_id)) > 0 AND base_revision ~ '^[a-fA-F0-9]{40}$' AND length(trim(base_license_id)) > 0))
);

CREATE TABLE IF NOT EXISTS ai_training_runs (
  id uuid PRIMARY KEY,
  model_version_id uuid NOT NULL REFERENCES ai_model_versions(id),
  status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','running','completed','failed','cancelled')),
  code_revision text NOT NULL CHECK (code_revision ~ '^[a-fA-F0-9]{40}$'),
  seed bigint NOT NULL,
  config jsonb NOT NULL CHECK (jsonb_typeof(config) = 'object'),
  environment jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(environment) = 'object'),
  started_at timestamptz, finished_at timestamptz,
  metrics jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(metrics) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (finished_at IS NULL OR (started_at IS NOT NULL AND finished_at >= started_at)),
  CHECK (status NOT IN ('completed','failed','cancelled') OR finished_at IS NOT NULL),
  CHECK (status <> 'running' OR started_at IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS ai_training_runs_model_idx ON ai_training_runs(model_version_id,created_at DESC);

CREATE TABLE IF NOT EXISTS ai_training_run_datasets (
  run_id uuid NOT NULL REFERENCES ai_training_runs(id),
  dataset_version_id uuid NOT NULL REFERENCES ai_dataset_versions(id),
  usage text NOT NULL CHECK (usage IN ('train','validation')),
  PRIMARY KEY(run_id,dataset_version_id)
);

CREATE OR REPLACE FUNCTION ai_check_training_dataset() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE dataset ai_dataset_versions%ROWTYPE;
BEGIN
  SELECT * INTO dataset FROM ai_dataset_versions WHERE id = NEW.dataset_version_id FOR SHARE;
  IF NOT FOUND OR NOT dataset.training_allowed OR dataset.review_status <> 'approved' THEN
    RAISE EXCEPTION 'Training requires an approved eligible dataset version';
  END IF;
  IF dataset.partition NOT IN (NEW.usage,'mixed') THEN
    RAISE EXCEPTION 'Dataset partition does not match training usage';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS ai_training_dataset_eligibility ON ai_training_run_datasets;
CREATE TRIGGER ai_training_dataset_eligibility BEFORE INSERT OR UPDATE ON ai_training_run_datasets
FOR EACH ROW EXECUTE FUNCTION ai_check_training_dataset();

-- Append-only final attempts: queued/running work belongs to a job system.
-- A failed or cancelled attempt may be partial and can never have a pass verdict.
CREATE TABLE IF NOT EXISTS ai_evaluation_runs (
  id uuid PRIMARY KEY,
  model_version_id uuid NOT NULL REFERENCES ai_model_versions(id),
  dataset_version_id uuid NOT NULL REFERENCES ai_dataset_versions(id),
  run_kind text NOT NULL CHECK (run_kind IN ('model','reference-fixture')),
  status text NOT NULL CHECK (status IN ('completed','failed','cancelled')),
  verdict text NOT NULL CHECK (verdict IN ('pass','fail','inconclusive')),
  benchmark_sha256 text NOT NULL CHECK (benchmark_sha256 ~ '^[a-f0-9]{64}$'),
  responses_sha256 text NOT NULL CHECK (responses_sha256 ~ '^[a-f0-9]{64}$'),
  report_uri text NOT NULL CHECK (length(trim(report_uri)) > 0),
  report_sha256 text NOT NULL CHECK (report_sha256 ~ '^[a-f0-9]{64}$'),
  expected_count integer NOT NULL CHECK (expected_count > 0),
  evaluated_count integer NOT NULL CHECK (evaluated_count BETWEEN 0 AND expected_count),
  passed_count integer NOT NULL CHECK (passed_count BETWEEN 0 AND evaluated_count),
  metrics jsonb NOT NULL CHECK (jsonb_typeof(metrics) = 'object'),
  started_at timestamptz NOT NULL, finished_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(id,model_version_id),
  CHECK (finished_at >= started_at),
  CHECK (status <> 'completed' OR evaluated_count = expected_count),
  CHECK (verdict <> 'pass' OR (status = 'completed' AND run_kind = 'model' AND passed_count = expected_count))
);
CREATE INDEX IF NOT EXISTS ai_evaluation_model_idx ON ai_evaluation_runs(model_version_id,created_at DESC);

CREATE OR REPLACE FUNCTION ai_reject_history_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Research lineage, evaluation and review history is append-only';
END $$;
DROP TRIGGER IF EXISTS ai_evaluation_immutable ON ai_evaluation_runs;
CREATE TRIGGER ai_evaluation_immutable BEFORE UPDATE OR DELETE ON ai_evaluation_runs
FOR EACH ROW EXECUTE FUNCTION ai_reject_history_mutation();

CREATE TABLE IF NOT EXISTS ai_model_reviews (
  id uuid PRIMARY KEY,
  model_version_id uuid NOT NULL REFERENCES ai_model_versions(id),
  evaluation_id uuid NOT NULL,
  decision text NOT NULL CHECK (decision IN ('approved','rejected','revoked')),
  -- Opaque operator principal retained in the audit trail; never an email.
  -- Authentication/role enforcement belongs to the future operator API.
  reviewer_id text NOT NULL CHECK (length(trim(reviewer_id)) > 0),
  rationale text NOT NULL CHECK (length(trim(rationale)) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY(evaluation_id,model_version_id) REFERENCES ai_evaluation_runs(id,model_version_id)
);
CREATE INDEX IF NOT EXISTS ai_model_reviews_model_idx ON ai_model_reviews(model_version_id,created_at DESC);

CREATE OR REPLACE FUNCTION ai_check_model_review() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE evaluation ai_evaluation_runs%ROWTYPE; dataset ai_dataset_versions%ROWTYPE;
BEGIN
  IF NEW.decision = 'approved' THEN
    SELECT * INTO evaluation FROM ai_evaluation_runs WHERE id = NEW.evaluation_id;
    IF NOT FOUND OR evaluation.model_version_id <> NEW.model_version_id OR evaluation.status <> 'completed'
       OR evaluation.verdict <> 'pass' OR evaluation.run_kind <> 'model' THEN
      RAISE EXCEPTION 'Approval requires a complete passing model evaluation';
    END IF;
    SELECT * INTO dataset FROM ai_dataset_versions WHERE id = evaluation.dataset_version_id FOR SHARE;
    IF NOT FOUND OR dataset.review_status <> 'approved' OR NOT dataset.evaluation_allowed
       OR dataset.partition NOT IN ('golden','test') OR dataset.content_sha256 <> evaluation.benchmark_sha256 THEN
      RAISE EXCEPTION 'Approval requires an approved evaluation dataset';
    END IF;
    IF EXISTS (
      SELECT 1 FROM ai_training_runs r
      JOIN ai_training_run_datasets rd ON rd.run_id = r.id
      JOIN ai_dataset_versions d ON d.id = rd.dataset_version_id
      WHERE r.model_version_id = NEW.model_version_id AND (d.review_status <> 'approved' OR NOT d.training_allowed)
    ) THEN
      RAISE EXCEPTION 'Approval denied: training dataset rights were revoked';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS ai_review_quality_gate ON ai_model_reviews;
CREATE TRIGGER ai_review_quality_gate BEFORE INSERT ON ai_model_reviews
FOR EACH ROW EXECUTE FUNCTION ai_check_model_review();
DROP TRIGGER IF EXISTS ai_review_immutable ON ai_model_reviews;
CREATE TRIGGER ai_review_immutable BEFORE UPDATE OR DELETE ON ai_model_reviews
FOR EACH ROW EXECUTE FUNCTION ai_reject_history_mutation();

-- Content-addressed identities cannot be rewritten under an existing version.
-- Review eligibility, lifecycle and final metrics remain explicitly mutable.
CREATE OR REPLACE FUNCTION ai_protect_version_identity() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE mutable_fields text[];
BEGIN
  IF TG_TABLE_NAME = 'ai_dataset_versions' THEN
    mutable_fields := ARRAY['review_status','reviewer_id','reviewed_at','review_note','training_allowed','evaluation_allowed'];
  ELSIF TG_TABLE_NAME = 'ai_model_versions' THEN
    mutable_fields := ARRAY['stage'];
  ELSE
    mutable_fields := ARRAY['status','started_at','finished_at','metrics'];
  END IF;
  IF (to_jsonb(NEW) - mutable_fields) IS DISTINCT FROM (to_jsonb(OLD) - mutable_fields) THEN
    RAISE EXCEPTION 'Research version identity is immutable; create a new version or run';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS ai_dataset_identity ON ai_dataset_versions;
CREATE TRIGGER ai_dataset_identity BEFORE UPDATE ON ai_dataset_versions
FOR EACH ROW EXECUTE FUNCTION ai_protect_version_identity();
DROP TRIGGER IF EXISTS ai_model_identity ON ai_model_versions;
CREATE TRIGGER ai_model_identity BEFORE UPDATE ON ai_model_versions
FOR EACH ROW EXECUTE FUNCTION ai_protect_version_identity();
DROP TRIGGER IF EXISTS ai_run_identity ON ai_training_runs;
CREATE TRIGGER ai_run_identity BEFORE UPDATE ON ai_training_runs
FOR EACH ROW EXECUTE FUNCTION ai_protect_version_identity();
-- Even unused versions retain identity; cancellation/revocation replaces deletion.
DROP TRIGGER IF EXISTS ai_dataset_identity_delete ON ai_dataset_versions;
CREATE TRIGGER ai_dataset_identity_delete BEFORE DELETE ON ai_dataset_versions
FOR EACH ROW EXECUTE FUNCTION ai_reject_history_mutation();
DROP TRIGGER IF EXISTS ai_model_identity_delete ON ai_model_versions;
CREATE TRIGGER ai_model_identity_delete BEFORE DELETE ON ai_model_versions
FOR EACH ROW EXECUTE FUNCTION ai_reject_history_mutation();
DROP TRIGGER IF EXISTS ai_run_identity_delete ON ai_training_runs;
CREATE TRIGGER ai_run_identity_delete BEFORE DELETE ON ai_training_runs
FOR EACH ROW EXECUTE FUNCTION ai_reject_history_mutation();
DROP TRIGGER IF EXISTS ai_training_lineage_immutable ON ai_training_run_datasets;
CREATE TRIGGER ai_training_lineage_immutable BEFORE UPDATE OR DELETE ON ai_training_run_datasets
FOR EACH ROW EXECUTE FUNCTION ai_reject_history_mutation();
