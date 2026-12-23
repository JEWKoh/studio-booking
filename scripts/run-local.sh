#!/usr/bin/env bash
# Run the real build on this machine (macOS and Linux). Usage: scripts/run-local.sh [run|down|reset]
#
# run   (the default) create a virtual environment, install the hash-pinned requirements, generate secrets
#       into the gitignored .local/, build the Angular app, migrate, seed a new database, start Django (which
#       serves the built app and the API on one origin) and print the address and the staff login. If a step
#       fails the script stops and prints the name of the step.
# down  stop the server started by `run`.
# reset ask, then delete .local/ (secrets, virtual environment, log, pid file) and backend/.local/ (the database)
#       and print what was removed. It does not start anything. Run `run` again for new secrets and a new database.
# The script run end to end is checked by e2e.yml (batch 8.3). Here its subcommands, the secret handling and the
# health wait are checked by scripts/pages-local.test.mjs; a full run is not part of the unit tests.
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

CURRENT=""
step() { CURRENT="$1"; echo "run-local: $1"; }
die() { echo "run-local: $*" >&2; exit 1; }
# Any failure after a step began prints which step it was (F-DEMO-02 R3).
trap 'rc=$?; if [ "$rc" -ne 0 ] && [ -n "$CURRENT" ]; then echo "run-local: step failed: $CURRENT" >&2; fi' EXIT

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

run() {
  step "check the tools"
  need python3; need npm; need curl
  step "check the backend files"
  [ -f "$ROOT/backend/requirements.txt" ] || die "backend/requirements.txt not found"
  if [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then die "already running (pid $(cat "$PID_FILE")); use down or reset"; fi

  step "create the virtual environment"
  mkdir -p "$LOCAL"
  [ -d "$VENV" ] || python3 -m venv "$VENV"
  step "install the pinned requirements"
  "$VENV/bin/python" -m pip install --quiet --upgrade pip
  "$VENV/bin/python" -m pip install --quiet --require-hashes -r "$ROOT/backend/requirements.txt"

  step "generate the secrets into .local/"
  write_env
  set -a; . "$ENV_FILE"; set +a
  # This script serves plain HTTP on 127.0.0.1, so the HTTPS-only settings (redirect, HSTS, secure cookies) are
  # switched off here and only here (DECISIONS.md D-38). The generated run.env does not carry this switch.
  export DJANGO_LOCAL_HTTP=1

  step "build the Angular app"
  (cd "$ROOT/frontend" && npm ci --ignore-scripts --no-audit --no-fund && npm run build)

  cd "$ROOT/backend"
  # Seed only a new database, so a restart (down, then run) keeps the bookings made since.
  fresh=0; [ -f "$ROOT/backend/.local/db.sqlite3" ] || fresh=1
  step "migrate the database"
  "$VENV/bin/python" manage.py migrate --noinput
  if [ "$fresh" = 1 ]; then step "seed the database"; "$VENV/bin/python" manage.py seed; fi
  step "start Django"
  # The log file never receives the admin password: it is read from the environment by the seed command only.
  nohup "$VENV/bin/python" manage.py runserver "$HOST:$PORT" --noreload > "$LOG_FILE" 2>&1 &
  echo $! > "$PID_FILE"

  step "wait for /api/v1/health/"
  for _ in $(seq 1 40); do
    if curl -fsS "http://$HOST:$PORT/api/v1/health/" >/dev/null 2>&1; then
      CURRENT=""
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
  printf 'Delete %s and %s (secrets, virtual environment, log and the local database)? [y/N] ' "$LOCAL" "$ROOT/backend/.local"
  answer=""
  read -r answer || true
  case "$answer" in
    y|Y|yes|YES) ;;
    *) echo; echo "run-local: nothing was deleted"; return 0 ;;
  esac
  stop_server
  # Only these two generated folders, only inside this repository.
  for dir in "$LOCAL" "$ROOT/backend/.local"; do
    if [ -e "$dir" ]; then rm -rf "$dir"; echo "removed $dir"; else echo "nothing to remove at $dir"; fi
  done
}

case "${1:-run}" in
  run) run ;;
  up) run ;;   # the earlier name, still used by e2e.yml (batch 8.3)
  down) stop_server ;;
  reset) reset ;;
  *) die "usage: scripts/run-local.sh [run|down|reset]" ;;
esac
