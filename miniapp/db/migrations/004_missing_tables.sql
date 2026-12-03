-- 004: missing core tables (categories/campaigns/campaign_regions/category_access)
ALTER TABLE regions ADD COLUMN IF NOT EXISTS category_id BIGINT REFERENCES categories(id) ON DELETE SET NULL;
CREATE TABLE IF NOT EXISTS categories (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'campaigns',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS campaigns (
  id BIGSERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT DEFAULT 'Претендент',
  category_id BIGINT REFERENCES categories(id) ON DELETE SET NULL,
  region_id BIGINT REFERENCES regions(id) ON DELETE SET NULL,
  city_id BIGINT REFERENCES cities(id) ON DELETE SET NULL,
  team_leader_name TEXT,
  team_leader_activist_id BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS campaign_regions (
  id BIGSERIAL PRIMARY KEY,
  campaign_id BIGINT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  region_id BIGINT NOT NULL REFERENCES regions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS category_access (
  id BIGSERIAL PRIMARY KEY,
  category_id BIGINT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  can_view BOOLEAN NOT NULL DEFAULT TRUE,
  can_edit BOOLEAN NOT NULL DEFAULT FALSE,
  can_delete BOOLEAN NOT NULL DEFAULT FALSE,
  granted_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(category_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_campaigns_category_id ON campaigns(category_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_region_id ON campaigns(region_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_city_id ON campaigns(city_id);
CREATE INDEX IF NOT EXISTS idx_campaign_regions_campaign_id ON campaign_regions(campaign_id);
CREATE INDEX IF NOT EXISTS idx_category_access_user_id ON category_access(user_id);


ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_photo_url TEXT;
ALTER TABLE activists ADD COLUMN IF NOT EXISTS position TEXT;
