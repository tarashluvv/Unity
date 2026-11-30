-- Safe alignment for existing deployments (run after reviewing current schema)
ALTER TABLE users ADD COLUMN IF NOT EXISTS assigned_city_id BIGINT REFERENCES cities(id);
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE activists ADD COLUMN IF NOT EXISTS last_name TEXT;
ALTER TABLE activists ADD COLUMN IF NOT EXISTS first_name TEXT;
ALTER TABLE activists ADD COLUMN IF NOT EXISTS telegram TEXT;
ALTER TABLE activists ADD COLUMN IF NOT EXISTS phone_normalized TEXT;
ALTER TABLE activists ADD COLUMN IF NOT EXISTS fio_normalized TEXT;
ALTER TABLE activists ADD COLUMN IF NOT EXISTS role_title TEXT;
ALTER TABLE activists ADD COLUMN IF NOT EXISTS project TEXT;
ALTER TABLE activists ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Backfill from legacy fields where possible
UPDATE activists SET last_name = COALESCE(last_name, NULLIF(split_part(full_name, ' ', 1), '')), first_name = COALESCE(first_name, NULLIF(BTRIM(regexp_replace(full_name, '^\S+\s*', '')), '')) WHERE (last_name IS NULL OR first_name IS NULL) AND full_name IS NOT NULL;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='activists' AND column_name='position') THEN
    UPDATE activists SET role_title = COALESCE(role_title, position) WHERE role_title IS NULL;
  END IF;
END $$;
UPDATE activists SET telegram = COALESCE(telegram, NULLIF(substring(notes from 'Telegram\s*:\s*([^\n\r]+)'), '')) WHERE telegram IS NULL;
UPDATE activists SET project = COALESCE(project, NULLIF(substring(notes from 'Проект\s*:\s*([^\n\r]+)'), '')) WHERE project IS NULL;

-- Normalize existing values (simple SQL normalization; app does stronger normalization)
UPDATE activists SET fio_normalized = LOWER(BTRIM(regexp_replace(COALESCE(last_name,'') || ' ' || COALESCE(first_name,''), '\s+', ' ', 'g'))) WHERE fio_normalized IS NULL;
UPDATE activists SET phone_normalized = regexp_replace(COALESCE(phone,''), '\D', '', 'g') WHERE phone_normalized IS NULL;

CREATE INDEX IF NOT EXISTS idx_activists_phone_normalized ON activists(phone_normalized);
CREATE INDEX IF NOT EXISTS idx_activists_fio_normalized ON activists(fio_normalized);

ALTER TABLE events ADD COLUMN IF NOT EXISTS event_date TIMESTAMPTZ;
ALTER TABLE events ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE files ADD COLUMN IF NOT EXISTS storage_path TEXT;
ALTER TABLE files ADD COLUMN IF NOT EXISTS uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE TABLE IF NOT EXISTS login_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending',
  client_type TEXT,
  ip_address TEXT,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '10 minutes'),
  resolved_by BIGINT REFERENCES users(id),
  resolved_at TIMESTAMPTZ,
  resolution_note TEXT
);
CREATE TABLE IF NOT EXISTS audit_log (
  id BIGSERIAL PRIMARY KEY,
  actor_user_id BIGINT REFERENCES users(id),
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT,
  payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
