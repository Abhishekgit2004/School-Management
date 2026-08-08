#!/usr/bin/env sh
set -eu
: "${MONGODB_URI:?MONGODB_URI is required}"
: "${1:?Usage: restore-mongodb.sh <backup.archive.gz>}"
BACKUP_FILE="$1"
[ -f "$BACKUP_FILE" ] || { echo "Backup file not found: $BACKUP_FILE" >&2; exit 1; }
mongorestore --uri="$MONGODB_URI" --archive="$BACKUP_FILE" --gzip --drop
printf '%s\n' 'Restore completed. Run index creation and application smoke tests before reopening traffic.'
