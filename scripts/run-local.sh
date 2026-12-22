#!/usr/bin/env bash
# Run the real build on this machine (macOS and Linux). Usage: scripts/run-local.sh [up|down|reset]
#
# PLANNING STAGE: written for the planned layout (backend/, frontend/, backend/requirements.txt,
# manage.py seed). Those files do not exist yet (batches 1.1 and 1.2 create them), so this script has
# been syntax checked only. It is run for real by e2e.yml (batch 8.3). Until a run exists, nothing here is verified.
#
# up    create a virtual environment, install the hash-pinned requirements, generate secrets into the
#       gitignored .local/, migrate, seed, build the Angular app, start Django, print address and login.
# down  stop the server started by `up`.
# reset down, then delete the generated secrets, database, logs and pid file under .local/ and
#       backend/.local/ (the virtual environment is kept), then up with new secrets.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOCAL="$ROOT/.local"
VENV="$LOCAL/venv"
ENV_FILE="$LOCAL/run.env"
PID_FILE="$LOCAL/django.pid"
LOG_FILE="$LOCAL/django.log"
HOST="127.0.0.1"
PORT="${PORT:-8000}"
ADMIN_USER="staff"   # the staff user created by manage.py seed

die() { echo "run-local: $*" >&2; exit 1; }

need() { command -v "$1" >/dev/null 2>&1 || die "$1 is not installed"; }

new_secret() { python3 -c 'import secrets; print(secrets.token_urlsafe(48))'; }

write_env() {
  [ -f "$ENV_FILE" ] && return 0
  mkdir -p "$LOCAL"
  umask 077
  {
    echo "DJANGO_SECRET_KEY=$(new_secret)"
    echo "DJANGO_ALLOWED_HOSTS=$HOST,localhost"
    echo "DJANGO_ADMIN_PASSWORD=$(new_secret)"
    echo "DJANGO_DEBUG=0"
  } > "$ENV_FILE"
  chmod 600 "$ENV_FILE"
}

stop_server() {
  if [ -f "$PID_FILE" ]; then
    pid="$(cat "$PID_FILE")"
    case "$pid" in ''|*[!0-9]*) die "$PID_FILE does not hold a process number" ;; esac
    if kill -0 "$pid" 2>/dev/null; then
      kill "$pid"
      for _ in 1 2 3 4 5 6 7 8 9 10; do kill -0 "$pid" 2>/dev/null || break; sleep 0.5; done
      echo "run-local: stopped server $pid"
    fi
    rm -f "$PID_FILE"
  else
    echo "run-local: no server was started by this script"
  fi
}

up() {
  need python3; need npm; need curl
  [ -f "$ROOT/backend/requirements.txt" ] || die "backend/requirements.txt not found (the backend is not built yet)"
  if [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then die "already running (pid $(cat "$PID_FILE")); use down or reset"; fi

  mkdir -p "$LOCAL"
  [ -d "$VENV" ] || python3 -m venv "$VENV"
  "$VENV/bin/python" -m pip install --quiet --upgrade pip
  "$VENV/bin/python" -m pip install --quiet --require-hashes -r "$ROOT/backend/requirements.txt"

  write_env
  set -a; . "$ENV_FILE"; set +a
  # This script serves plain HTTP on 127.0.0.1, so the HTTPS-only settings (redirect, HSTS, secure cookies) are
  # switched off here and only here (DECISIONS.md D-38). The generated run.env does not carry this switch.
  export DJANGO_LOCAL_HTTP=1

  (cd "$ROOT/frontend" && npm ci --ignore-scripts --no-audit --no-fund && npm run build)

  cd "$ROOT/backend"
  # Seed only a new database, so a restart (down, then up) keeps the bookings made since.
  fresh=0; [ -f "$ROOT/backend/.local/db.sqlite3" ] || fresh=1
  "$VENV/bin/python" manage.py migrate --noinput
  if [ "$fresh" = 1 ]; then "$VENV/bin/python" manage.py seed; fi
  # The log file never receives the admin password: it is read from the environment by the seed command only.
  nohup "$VENV/bin/python" manage.py runserver "$HOST:$PORT" --noreload > "$LOG_FILE" 2>&1 &
  echo $! > "$PID_FILE"

  for _ in $(seq 1 40); do
    if curl -fsS "http://$HOST:$PORT/api/v1/health/" >/dev/null 2>&1; then
      echo "Running at http://$HOST:$PORT/"
      echo "Staff login at http://$HOST:$PORT/admin/  user: $ADMIN_USER  password: $DJANGO_ADMIN_PASSWORD"
      echo "(generated into $ENV_FILE, never committed; stop with: scripts/run-local.sh down)"
      return 0
    fi
    sleep 0.5
  done
  stop_server
  die "the server did not answer on /api/v1/health/ within 20 seconds; see $LOG_FILE"
}

reset() {
  stop_server
  # Only generated paths, only inside this repository.
  rm -f "$ENV_FILE" "$PID_FILE" "$LOG_FILE"
  rm -rf "$ROOT/backend/.local"
  up
}

case "${1:-up}" in
  up) up ;;
  down) stop_server ;;
  reset) reset ;;
  *) die "usage: scripts/run-local.sh [up|down|reset]" ;;
esac
