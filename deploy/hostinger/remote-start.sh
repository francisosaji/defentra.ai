#!/bin/bash
set -euo pipefail
APP=/home/defentra/htdocs/defentra.ai
SECRET_FILE=/home/defentra/.config/defentra/env
sed -i 's/^PORT=.*/PORT=3010/' "$SECRET_FILE"
sed -i 's/^HOST=.*/HOST=127.0.0.1/' "$SECRET_FILE"
grep -E '^(PORT|HOST|SITE_URL)=' "$SECRET_FILE"
cp "$APP/defentra.ai.nginx.conf" /etc/nginx/sites-enabled/defentra.ai.conf
nginx -t
systemctl reload nginx
cat >/etc/systemd/system/defentra.service <<'UNIT'
[Unit]
Description=Defentra.ai Node app
After=network.target

[Service]
Type=simple
User=defentra
Group=defentra
WorkingDirectory=/home/defentra/htdocs/defentra.ai
EnvironmentFile=/home/defentra/.config/defentra/env
Environment=PORT=3010
Environment=HOST=127.0.0.1
Environment=NODE_ENV=production
ExecStart=/usr/local/bin/node /home/defentra/htdocs/defentra.ai/server-listen.mjs
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --now defentra.service
sleep 2
systemctl --no-pager --full status defentra.service || true
echo '--- curl ---'
curl -sS -w '\nhome:%{http_code}\n' http://127.0.0.1:3010/ | head -c 400
echo
curl -sS -w '\nhealth:%{http_code}\n' http://127.0.0.1:3010/api/public/health || true
