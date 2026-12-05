# Shared config for the remote self-hosting tooling — sourced, never run.
# Same shape as Zero's bin/remote-env.sh; one server runs every tool.
#
# Used by the deploy-remote skill. Nothing here has a personal default: a fresh
# clone that hasn't configured a server gets a clear error instead of SSHing to
# someone else's address.
#
# Values come from the real environment first, then .env.local — same rule as
# bin/backup.sh. .env.local is resolved relative to this file, not cwd.
#
#   TOOLS_REMOTE_HOST       ssh target, e.g. me@192.168.1.50 or an ~/.ssh/config alias
#   TOOLS_REMOTE_DIR        checkout on the server (default: harbingers-tools, i.e. ~/harbingers-tools)
#   TOOLS_REMOTE_PM2_NAME   pm2 process to restart on deploy (default: harbingers-tools)
#   TOOLS_REMOTE_URL        app URL, only used in deploy reports (optional)

TOOLS_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
_tools_env_file="$TOOLS_ROOT/.env.local"
if [ -f "$_tools_env_file" ]; then
  while IFS= read -r _tools_line || [ -n "$_tools_line" ]; do
    case "$_tools_line" in ''|'#'*) continue ;; esac
    _tools_key="${_tools_line%%=*}"
    case "$_tools_key" in TOOLS_REMOTE_*) ;; *) continue ;; esac
    [ -n "${!_tools_key:-}" ] && continue
    _tools_value="${_tools_line#*=}"
    _tools_value="${_tools_value%\"}"; _tools_value="${_tools_value#\"}"
    _tools_value="${_tools_value%\'}"; _tools_value="${_tools_value#\'}"
    export "$_tools_key=$_tools_value"
  done < "$_tools_env_file"
fi
unset _tools_env_file _tools_line _tools_key _tools_value

export TOOLS_REMOTE_DIR="${TOOLS_REMOTE_DIR:-harbingers-tools}"
export TOOLS_REMOTE_PM2_NAME="${TOOLS_REMOTE_PM2_NAME:-harbingers-tools}"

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
