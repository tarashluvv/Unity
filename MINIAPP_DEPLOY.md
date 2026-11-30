# Деплой miniapp.unitymini.app

Mini App вынесен в папку `miniapp/` (Next.js) и работает отдельным процессом на порту `3001`, чтобы не конфликтовать с основным сайтом `unitymini.app` (порт `3000`).

## DNS

Добавьте A-запись:

- `miniapp` -> IP сервера (тот же, что у `unitymini.app`)

## Сервер (Ubuntu + nginx + systemd)

```bash
cd /var/www/camp-race
git pull

# Mini App env (НЕ коммитить секреты)
cat >/etc/miniapp.env <<'EOF'
NODE_ENV=production
PORT=3001
DATABASE_URL=postgres://app:PASSWORD@localhost:5432/app
NEXT_PUBLIC_APP_URL=https://miniapp.unitymini.app
BETTER_AUTH_URL=https://miniapp.unitymini.app
JWT_SECRET=...
BETTER_AUTH_SECRET=...
TELEGRAM_BOT_TOKEN=...
TELEGRAM_ADMIN_CHAT_IDS=...
SHARED_LOGIN_PASSWORD_HASH='...'
FILE_STORAGE_DIR=/var/www/camp-race/miniapp-data/files
EVENT_EXPORT_TEMPLATE_PATH=/var/www/camp-race/miniapp-data/templates/event-template.xlsx
EOF
chmod 600 /etc/miniapp.env

mkdir -p /var/www/camp-race/miniapp-data/files /var/www/camp-race/miniapp-data/templates
# Скопируйте шаблон мероприятия в /var/www/camp-race/miniapp-data/templates/event-template.xlsx

cd /var/www/camp-race/miniapp
npm ci
npm run build

cp /var/www/camp-race/deploy/miniapp.service /etc/systemd/system/miniapp.service
systemctl daemon-reload
systemctl enable --now miniapp

cp /var/www/camp-race/deploy/nginx-miniapp.unitymini.app.conf /etc/nginx/sites-available/miniapp.unitymini.app
ln -s /etc/nginx/sites-available/miniapp.unitymini.app /etc/nginx/sites-enabled/miniapp.unitymini.app
nginx -t && systemctl reload nginx

certbot --nginx -d miniapp.unitymini.app
```

## Миграции БД

Если используете ту же Postgres БД, выполните:

```bash
cd /var/www/camp-race
psql "$DATABASE_URL" -f miniapp/db/migrations/001_platform.sql
psql "$DATABASE_URL" -f miniapp/db/migrations/002_align_existing.sql
```

## Обновление

```bash
cd /var/www/camp-race
git pull
cd miniapp && npm ci && npm run build
systemctl restart miniapp
```
