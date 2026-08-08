#!/usr/bin/env sh
set -eu
: "${MONGODB_URI:?MONGODB_URI is required}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$BACKUP_DIR"
mongodump --uri="$MONGODB_URI" --archive="$BACKUP_DIR/school-erp-$STAMP.archive.gz" --gzip
sha256sum "$BACKUP_DIR/school-erp-$STAMP.archive.gz" > "$BACKUP_DIR/school-erp-$STAMP.archive.gz.sha256"
echo "Backup created: $BACKUP_DIR/school-erp-$STAMP.archive.gz"
