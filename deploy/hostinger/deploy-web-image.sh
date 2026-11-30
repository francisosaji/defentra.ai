#!/usr/bin/env bash
set -euo pipefail
umask 077
image=${1:-}
if [[ ! "$image" =~ ^ghcr\.io/francisosaji/defentra-web@sha256:[0-9a-f]{64}$ ]]; then
  echo 'Expected a Defentra web image pinned by digest.' >&2
  exit 2
fi

cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
exec 9>.web-release.lock
flock 9
previous=
if [[ -f .web-release ]]; then
  previous=$(<.web-release)
fi

compose() {
  DEFENTRA_IMAGE="$1" docker compose -p defentra-web --env-file /dev/null -f compose.web.yml "${@:2}"
}

compose "$image" pull web
if compose "$image" up -d --wait --wait-timeout 100 web; then
  printf '%s\n' "$image" > .web-release.tmp
  mv -f -- .web-release.tmp .web-release
else
  echo 'New web release failed its health check.' >&2
  if [[ "$previous" =~ ^ghcr\.io/francisosaji/defentra-web@sha256:[0-9a-f]{64}$ ]]; then
    compose "$previous" up -d --wait --wait-timeout 100 web
  else
    compose "$image" down
  fi
  exit 1
fi
