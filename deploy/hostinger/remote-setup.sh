#!/bin/bash
set -euo pipefail

APP=/home/defentra/htdocs/defentra.ai
NODE_BIN=/home/rockpay/.nvm/versions/node/v22.14.0/bin

mkdir -p "$APP/.well-known/acme-challenge"
tar -xzf /tmp/defentra-app.tgz -C "$APP"
SECRET_FILE=/home/defentra/.config/defentra/env
sed -i 's/^PORT=.*/PORT=3010/' "$SECRET_FILE"
sed -i 's/^HOST=.*/HOST=127.0.0.1/' "$SECRET_FILE"
chown -R defentra:defentra "$APP"

ln -sfn "$NODE_BIN/node" /usr/local/bin/node
ln -sfn "$NODE_BIN/npm" /usr/local/bin/npm
ln -sfn "$NODE_BIN/npx" /usr/local/bin/npx
hash -r
node -v
npm -v

cd "$APP"
sudo -u defentra env HOME=/home/defentra PATH="/usr/local/bin:$PATH" npm ci --omit=dev

install -m 644 "$APP/defentra.ai.nginx.conf" /etc/nginx/sites-enabled/defentra.ai.conf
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
LimitNOFILE=65535

[Install]
WantedBy=multi-user.target
UNIT

systemctl daemon-reload
systemctl enable --now defentra.service
sleep 2
systemctl --no-pager --full status defentra.service || true
curl -sS -o /dev/null -w "local:%{http_code}\n" http://127.0.0.1:3010/ || true
curl -sS -o /dev/null -w "local_health:%{http_code}\n" http://127.0.0.1:3010/api/public/health || true
