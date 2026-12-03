-- 003: team leader activist + seed requested file hierarchy
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS team_leader_activist_id BIGINT;

-- Ensure categories exist (type used by UI)
INSERT INTO categories (name, type)
SELECT 'Кампусы', 'campus'
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE type='campus');
INSERT INTO categories (name, type)
SELECT 'БЭК', 'bek'
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE type='bek');
INSERT INTO categories (name, type)
SELECT 'Республиканские Команды', 'republican_teams'
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE type='republican_teams');
INSERT INTO categories (name, type)
SELECT 'Unity', 'unity'
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE type='unity');

-- Seed Кампусы regions/cities (idempotent)
DO $$
DECLARE
  campus_id BIGINT;
  r_id BIGINT;
BEGIN
  SELECT id INTO campus_id FROM categories WHERE type='campus' ORDER BY id LIMIT 1;
  IF campus_id IS NULL THEN RETURN; END IF;

  -- Столицы
  SELECT id INTO r_id FROM regions WHERE category_id=campus_id AND name='Столицы' LIMIT 1;
  IF r_id IS NULL THEN INSERT INTO regions(name, category_id) VALUES ('Столицы', campus_id) RETURNING id INTO r_id; END IF;
  INSERT INTO cities(name, region_id) SELECT 'Астана', r_id WHERE NOT EXISTS (SELECT 1 FROM cities WHERE region_id=r_id AND name='Астана');
  INSERT INTO cities(name, region_id) SELECT 'Алматы', r_id WHERE NOT EXISTS (SELECT 1 FROM cities WHERE region_id=r_id AND name='Алматы');
  INSERT INTO cities(name, region_id) SELECT 'Шымкент', r_id WHERE NOT EXISTS (SELECT 1 FROM cities WHERE region_id=r_id AND name='Шымкент');

  -- Юг
  SELECT id INTO r_id FROM regions WHERE category_id=campus_id AND name='Юг' LIMIT 1;
  IF r_id IS NULL THEN INSERT INTO regions(name, category_id) VALUES ('Юг', campus_id) RETURNING id INTO r_id; END IF;
  INSERT INTO cities(name, region_id) SELECT 'Туркестан', r_id WHERE NOT EXISTS (SELECT 1 FROM cities WHERE region_id=r_id AND name='Туркестан');
  INSERT INTO cities(name, region_id) SELECT 'Талдыкорган', r_id WHERE NOT EXISTS (SELECT 1 FROM cities WHERE region_id=r_id AND name='Талдыкорган');
  INSERT INTO cities(name, region_id) SELECT 'Кызылорда', r_id WHERE NOT EXISTS (SELECT 1 FROM cities WHERE region_id=r_id AND name='Кызылорда');
  INSERT INTO cities(name, region_id) SELECT 'Тараз', r_id WHERE NOT EXISTS (SELECT 1 FROM cities WHERE region_id=r_id AND name='Тараз');

  -- Запад
  SELECT id INTO r_id FROM regions WHERE category_id=campus_id AND name='Запад' LIMIT 1;
  IF r_id IS NULL THEN INSERT INTO regions(name, category_id) VALUES ('Запад', campus_id) RETURNING id INTO r_id; END IF;
  INSERT INTO cities(name, region_id) SELECT 'Актау', r_id WHERE NOT EXISTS (SELECT 1 FROM cities WHERE region_id=r_id AND name='Актау');
  INSERT INTO cities(name, region_id) SELECT 'Атырау', r_id WHERE NOT EXISTS (SELECT 1 FROM cities WHERE region_id=r_id AND name='Атырау');
  INSERT INTO cities(name, region_id) SELECT 'Актобе', r_id WHERE NOT EXISTS (SELECT 1 FROM cities WHERE region_id=r_id AND name='Актобе');
  INSERT INTO cities(name, region_id) SELECT 'Уральск', r_id WHERE NOT EXISTS (SELECT 1 FROM cities WHERE region_id=r_id AND name='Уральск');

  -- Север
  SELECT id INTO r_id FROM regions WHERE category_id=campus_id AND name='Север' LIMIT 1;
  IF r_id IS NULL THEN INSERT INTO regions(name, category_id) VALUES ('Север', campus_id) RETURNING id INTO r_id; END IF;
  INSERT INTO cities(name, region_id) SELECT 'Костанай', r_id WHERE NOT EXISTS (SELECT 1 FROM cities WHERE region_id=r_id AND name='Костанай');
  INSERT INTO cities(name, region_id) SELECT 'Кокшетау', r_id WHERE NOT EXISTS (SELECT 1 FROM cities WHERE region_id=r_id AND name='Кокшетау');
  INSERT INTO cities(name, region_id) SELECT 'Петропавловск', r_id WHERE NOT EXISTS (SELECT 1 FROM cities WHERE region_id=r_id AND name='Петропавловск');
  INSERT INTO cities(name, region_id) SELECT 'Жезказган', r_id WHERE NOT EXISTS (SELECT 1 FROM cities WHERE region_id=r_id AND name='Жезказган');

  -- Восток
  SELECT id INTO r_id FROM regions WHERE category_id=campus_id AND name='Восток' LIMIT 1;
  IF r_id IS NULL THEN INSERT INTO regions(name, category_id) VALUES ('Восток', campus_id) RETURNING id INTO r_id; END IF;
  INSERT INTO cities(name, region_id) SELECT 'Караганда', r_id WHERE NOT EXISTS (SELECT 1 FROM cities WHERE region_id=r_id AND name='Караганда');
  INSERT INTO cities(name, region_id) SELECT 'Павлодар', r_id WHERE NOT EXISTS (SELECT 1 FROM cities WHERE region_id=r_id AND name='Павлодар');
  INSERT INTO cities(name, region_id) SELECT 'Семей', r_id WHERE NOT EXISTS (SELECT 1 FROM cities WHERE region_id=r_id AND name='Семей');
  INSERT INTO cities(name, region_id) SELECT 'Усть-Каменогорск', r_id WHERE NOT EXISTS (SELECT 1 FROM cities WHERE region_id=r_id AND name='Усть-Каменогорск');
END $$;
