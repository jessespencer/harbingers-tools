#!/usr/bin/env bash
# Server-side steps for the deploy-remote skill (same as Zero's).
#
# Usage: remote.sh <sha|deploy|status|logs|backup|info|health>
#   info     print the resolved host / dir / pm2 process / URL
#   sha      short SHA the server's checkout is on
#   deploy   git pull --ff-only, npm ci, build, pm2 restart (stops at the first failure)
#   status   "<status> restarts: N" for the pm2 process
#   logs     last 30 pm2 log lines
#   backup   run `npm run backup` on the server
#   health   the server's /api/health response
set -euo pipefail

. "$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)/bin/remote-env.sh"
require_remote PUNCH_REMOTE_HOST

HOST="$PUNCH_REMOTE_HOST"
DIR="$PUNCH_REMOTE_DIR"
NAME="$PUNCH_REMOTE_PM2_NAME"

case "${1:-}" in
  info)
    echo "host: $HOST"
    echo "dir:  $DIR"
    echo "pm2:  $NAME"
    echo "url:  ${PUNCH_REMOTE_URL:-(not set)}"
    ;;
  sha)
    ssh -o ConnectTimeout=10 "$HOST" "cd '$DIR' && git rev-parse --short HEAD"
    ;;
  deploy)
    # npm ci (not install): installs exactly the lockfile, so the server's
    # checkout never picks up a modified package-lock.json that blocks the next pull.
    ssh -o ConnectTimeout=10 "$HOST" "bash -lc \"cd '$DIR' && git pull --ff-only && npm ci --no-audit --no-fund && npm run build && pm2 restart '$NAME'\""
    ;;
  status)
    ssh -o ConnectTimeout=10 "$HOST" "bash -lc 'pm2 jlist'" | NAME="$NAME" python3 -c "
import json, os, sys
procs = [p for p in json.load(sys.stdin) if p['name'] == os.environ['NAME']]
if not procs:
    sys.exit('no pm2 process named ' + os.environ['NAME'])
env = procs[0]['pm2_env']
print(env['status'], 'restarts:', env['restart_time'])
"
    ;;
  logs)
    ssh -o ConnectTimeout=10 "$HOST" "bash -lc \"pm2 logs '$NAME' --lines 30 --nostream\""
    ;;
  backup)
    ssh -o ConnectTimeout=10 "$HOST" "bash -lc \"cd '$DIR' && npm run backup\""
    ;;
  health)
    ssh -o ConnectTimeout=10 "$HOST" "curl -s -m 5 localhost:\${PUNCH_PORT:-4050}/api/health"
    ;;
  *)
    echo "Usage: remote.sh {info|sha|deploy|status|logs|backup|health}" >&2
    exit 2
    ;;
esac
