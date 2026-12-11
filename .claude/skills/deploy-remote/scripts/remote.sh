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
require_remote TOOLS_REMOTE_HOST

HOST="$TOOLS_REMOTE_HOST"
DIR="$TOOLS_REMOTE_DIR"
NAME="$TOOLS_REMOTE_PM2_NAME"

case "${1:-}" in
  info)
    echo "host: $HOST"
    echo "dir:  $DIR"
    echo "pm2:  $NAME"
    echo "url:  ${TOOLS_REMOTE_URL:-(not set)}"
    ;;
  sha)
    ssh -o ConnectTimeout=10 "$HOST" "cd '$DIR' && git rev-parse --short HEAD"
    ;;
  deploy)
    # npm ci (not install): installs exactly the lockfile, so the server's
    # checkout never picks up a modified package-lock.json that blocks the next pull.
    #
    # The steps run in the background on the server, writing to a log that
    # `tail --pid` streams back. ssh waits until every process holding its
    # output has closed it, so a stray process left by a step used to keep
    # the deploy open for hours after pm2 had restarted. Strays now hold the
    # log file instead, and the session ends when the steps' shell exits.
    # `timeout` fails a hung step (exit 124) instead of waiting forever, and
    # the keepalives end the session if the connection drops.
    steps="git pull --ff-only && npm ci --no-audit --no-fund && npm run build && pm2 restart $(printf %q "$NAME")"
    script="cd $(printf %q "$DIR") || exit 1
log=\$(mktemp /tmp/tools-deploy.XXXXXX) || exit 1
timeout --kill-after=30s 20m bash -lc $(printf %q "$steps") </dev/null >\"\$log\" 2>&1 &
pid=\$!
tail -n +1 -f --pid=\"\$pid\" \"\$log\"
wait \"\$pid\"; rc=\$?
rm -f \"\$log\"
[ \"\$rc\" -eq 124 ] && echo 'deploy: timed out after 20 minutes' >&2
exit \"\$rc\""
    ssh -n -o ConnectTimeout=10 -o ServerAliveInterval=15 -o ServerAliveCountMax=4 \
      "$HOST" "bash -c $(printf %q "$script")"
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
