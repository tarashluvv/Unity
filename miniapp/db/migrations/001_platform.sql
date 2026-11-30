-- Core extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Regions / cities
CREATE TABLE IF NOT EXISTS regions (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cities (
  id BIGSERIAL PRIMARY KEY,
  region_id BIGINT NOT NULL REFERENCES regions(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(region_id, name)
);

-- Users
CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  telegram_id BIGINT UNIQUE,
  name TEXT,
  family_name TEXT,
  role TEXT NOT NULL DEFAULT 'city_hr',
  permissions JSONB NOT NULL DEFAULT '{"can_upload": false, "can_edit": true, "can_delete": true}'::jsonb,
  assigned_region_id BIGINT REFERENCES regions(id),
  assigned_city_id BIGINT REFERENCES cities(id),
  password_hash TEXT,
  pin_hash TEXT,
  session_token TEXT,
  session_created_at TIMESTAMPTZ,
  birth_date DATE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Activists
CREATE TABLE IF NOT EXISTS activists (
  id BIGSERIAL PRIMARY KEY,
  last_name TEXT NOT NULL DEFAULT '',
  first_name TEXT NOT NULL DEFAULT '',
  full_name TEXT GENERATED ALWAYS AS (TRIM(last_name || ' ' || first_name)) STORED,
  telegram TEXT,
  phone TEXT,
  phone_normalized TEXT,
  fio_normalized TEXT,
  city_id BIGINT REFERENCES cities(id),
  region_id BIGINT REFERENCES regions(id),
  birth_date DATE,
  role_title TEXT,
  project TEXT,
  status TEXT DEFAULT 'active',
  notes TEXT,
  created_by BIGINT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activists_city_id ON activists(city_id);
CREATE INDEX IF NOT EXISTS idx_activists_region_id ON activists(region_id);
CREATE INDEX IF NOT EXISTS idx_activists_phone_normalized ON activists(phone_normalized);
CREATE INDEX IF NOT EXISTS idx_activists_fio_normalized ON activists(fio_normalized);

-- Events
CREATE TABLE IF NOT EXISTS events (
  id BIGSERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  event_type TEXT,
  description TEXT,
  event_date TIMESTAMPTZ,
  location TEXT,
  photo_url TEXT,
  photo_file_id BIGINT,
  region_id BIGINT REFERENCES regions(id),
  city_id BIGINT REFERENCES cities(id),
  created_by BIGINT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS event_participants (
  id BIGSERIAL PRIMARY KEY,
  event_id BIGINT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  activist_id BIGINT NOT NULL REFERENCES activists(id) ON DELETE CASCADE,
  added_by BIGINT REFERENCES users(id),
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(event_id, activist_id)
);

-- Files / versions
CREATE TABLE IF NOT EXISTS file_groups (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  created_by BIGINT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS files (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT REFERENCES users(id),
  telegram_file_id TEXT,
  file_name TEXT NOT NULL,
  file_type TEXT,
  file_size BIGINT,
  file_url TEXT,
  storage_path TEXT,
  description TEXT,
  category_id BIGINT,
  region_id BIGINT REFERENCES regions(id),
  campaign_id BIGINT,
  city_id BIGINT REFERENCES cities(id),
  file_group_id BIGINT REFERENCES file_groups(id),
  version INT NOT NULL DEFAULT 1,
  is_latest BOOLEAN NOT NULL DEFAULT TRUE,
  file_hash TEXT,
  device_info TEXT,
  ip_address TEXT,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_files_group_latest ON files(file_group_id, is_latest);
CREATE INDEX IF NOT EXISTS idx_files_created_at ON files(created_at DESC);

-- Login requests for shared-password fallback
CREATE TABLE IF NOT EXISTS login_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending', -- pending/approved/rejected/expired
  client_type TEXT,
  ip_address TEXT,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '10 minutes'),
  resolved_by BIGINT REFERENCES users(id),
  resolved_at TIMESTAMPTZ,
  resolution_note TEXT
);

CREATE INDEX IF NOT EXISTS idx_login_requests_status ON login_requests(status, requested_at DESC);

-- Audit log
CREATE TABLE IF NOT EXISTS audit_log (
  id BIGSERIAL PRIMARY KEY,
  actor_user_id BIGINT REFERENCES users(id),
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT,
  payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_log_created_at ON audit_log(created_at DESC);
