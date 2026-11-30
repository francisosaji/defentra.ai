#!/bin/bash
set -euo pipefail
APP=/home/defentra/htdocs/defentra.ai
export PATH=/usr/local/bin:$PATH
set -a
# shellcheck disable=SC1091
. /home/defentra/.config/defentra/env
set +a
cd "$APP"
sudo -u defentra -E env PATH="$PATH" HOME=/home/defentra npm run build:node
chown -R defentra:defentra "$APP/dist"
systemctl restart defentra.service
sleep 2
systemctl is-active defentra.service
curl -sS -o /dev/null -w "home:%{http_code}\n" http://127.0.0.1:3010/
echo REBUILD_OK
