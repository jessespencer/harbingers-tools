# Shared config for the remote self-hosting tooling — sourced, never run.
# Same shape as Zero's bin/remote-env.sh.
#
# Used by the deploy-remote skill. Nothing here has a personal default: a fresh
# clone that hasn't configured a server gets a clear error instead of SSHing to
# someone else's address.
#
# Values come from the real environment first, then .env.local — same rule as
# bin/backup.sh. .env.local is resolved relative to this file, not cwd.
#
#   PUNCH_REMOTE_HOST       ssh target, e.g. me@192.168.1.50 or an ~/.ssh/config alias
#   PUNCH_REMOTE_DIR        checkout on the server (default: punch-list, i.e. ~/punch-list)
#   PUNCH_REMOTE_PM2_NAME   pm2 process to restart on deploy (default: punch-list)
#   PUNCH_REMOTE_URL        app URL, only used in deploy reports (optional)

PUNCH_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
_punch_env_file="$PUNCH_ROOT/.env.local"
if [ -f "$_punch_env_file" ]; then
  while IFS= read -r _punch_line || [ -n "$_punch_line" ]; do
    case "$_punch_line" in ''|'#'*) continue ;; esac
    _punch_key="${_punch_line%%=*}"
    case "$_punch_key" in PUNCH_REMOTE_*) ;; *) continue ;; esac
    [ -n "${!_punch_key:-}" ] && continue
    _punch_value="${_punch_line#*=}"
    _punch_value="${_punch_value%\"}"; _punch_value="${_punch_value#\"}"
    _punch_value="${_punch_value%\'}"; _punch_value="${_punch_value#\'}"
    export "$_punch_key=$_punch_value"
  done < "$_punch_env_file"
fi
unset _punch_env_file _punch_line _punch_key _punch_value

export PUNCH_REMOTE_DIR="${PUNCH_REMOTE_DIR:-punch-list}"
export PUNCH_REMOTE_PM2_NAME="${PUNCH_REMOTE_PM2_NAME:-punch-list}"

# require_remote VAR... — exit with a setup hint if any named variable is empty.
require_remote() {
  local missing="" var
  for var in "$@"; do
    [ -z "${!var:-}" ] && missing="$missing $var"
  done
  [ -z "$missing" ] && return 0
  echo "ERROR: not configured for a remote server — missing$missing." >&2
  echo "  Add them to .env.local (see the self-hosting block in .env.example)." >&2
  exit 1
}
