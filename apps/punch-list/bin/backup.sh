#!/usr/bin/env bash
# Point-in-time backup of the Punch List database (same approach as Zero).
# Writes backups/punch-list-YYYYMMDD-HHMMSS.db next to the database, or to
# PUNCH_BACKUP_DIR. Safe to run while the server is up.
# Optional: PUNCH_BACKUP_KEEP=N (a positive integer) keeps only the newest N
# punch-list-*.db files in the backup dir after a successful backup. Unset
# keeps everything.
set -euo pipefail

# Load PUNCH_DB_PATH / PUNCH_BACKUP_DIR from .env.local, resolved relative to
# this script (not cwd) so cron and hand-runs over SSH find the same file.
# A real environment variable wins over the file.
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$ROOT/.env.local"
if [ -f "$ENV_FILE" ]; then
  while IFS= read -r line || [ -n "$line" ]; do
    case "$line" in ''|'#'*) continue ;; esac
    key="${line%%=*}"
    case "$key" in PUNCH_DB_PATH|PUNCH_BACKUP_DIR|PUNCH_BACKUP_KEEP) ;; *) continue ;; esac
    [ -n "${!key:-}" ] && continue
    value="${line#*=}"
    value="${value%\"}"; value="${value#\"}"
    value="${value%\'}"; value="${value#\'}"
    export "$key=$value"
  done < "$ENV_FILE"
fi

DB_PATH="${PUNCH_DB_PATH:-$ROOT/data/punch-list.db}"
DB_PATH="${DB_PATH/#\~/$HOME}"

if [ ! -f "$DB_PATH" ]; then
  echo "Error: database not found at $DB_PATH" >&2
  echo "Set PUNCH_DB_PATH if your database is elsewhere." >&2
  exit 1
fi

if ! command -v sqlite3 &>/dev/null; then
  echo "Error: sqlite3 is not installed." >&2
  echo "Install it with: brew install sqlite (macOS) or apt install sqlite3 (Linux)" >&2
  exit 1
fi

BACKUP_DIR="${PUNCH_BACKUP_DIR:-$(dirname "$DB_PATH")/backups}"
BACKUP_DIR="${BACKUP_DIR/#\~/$HOME}"
mkdir -p "$BACKUP_DIR"

BACKUP_PATH="$BACKUP_DIR/punch-list-$(date +%Y%m%d-%H%M%S).db"
# Double any single quote so the path is a safe SQL string literal.
SQ="'"
SQL_PATH="${BACKUP_PATH//$SQ/$SQ$SQ}"
sqlite3 "$DB_PATH" "VACUUM INTO '$SQL_PATH'"
echo "Backup created: $BACKUP_PATH"

KEEP="${PUNCH_BACKUP_KEEP:-}"
if [[ "$KEEP" =~ ^[1-9][0-9]*$ ]]; then
  # Names sort by timestamp; skip the newest $KEEP, delete the rest.
  # Only our own timestamped names match, so parsing ls is safe here.
  (cd "$BACKUP_DIR" && ls -1 punch-list-*.db 2>/dev/null | sort -r | tail -n +"$((KEEP + 1))" | while IFS= read -r old; do rm -f -- "$old"; done)
elif [ -n "$KEEP" ]; then
  echo "Ignoring PUNCH_BACKUP_KEEP=$KEEP (not a positive integer); keeping all backups." >&2
fi
