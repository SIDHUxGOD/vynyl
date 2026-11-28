#!/bin/bash
# ── Vynyl PGlite Database Backup Script ──
# Run daily via cron: 0 3 * * * /var/www/vynyl/scripts/backup-db.sh
#
# Keeps the last 7 daily backups (rotates automatically).

set -euo pipefail

DB_DIR="${DATABASE_DIR:-/var/www/vynyl/.data/vynyl-db}"
BACKUP_DIR="${BACKUP_DIR:-/var/www/vynyl/.backups}"
MAX_BACKUPS=7
TIMESTAMP=$(date +%Y-%m-%d_%H%M%S)
BACKUP_FILE="$BACKUP_DIR/vynyl-db_$TIMESTAMP.tar.gz"

# Create backup directory if it doesn't exist
mkdir -p "$BACKUP_DIR"

# Check the DB directory exists
if [ ! -d "$DB_DIR" ]; then
  echo "[BACKUP] ERROR: Database directory not found: $DB_DIR"
  exit 1
fi

echo "[BACKUP] Starting backup of $DB_DIR → $BACKUP_FILE"

# Create compressed tarball of the database
tar -czf "$BACKUP_FILE" -C "$(dirname "$DB_DIR")" "$(basename "$DB_DIR")"

# Verify the backup is not empty
BACKUP_SIZE=$(stat --format=%s "$BACKUP_FILE" 2>/dev/null || stat -f%z "$BACKUP_FILE" 2>/dev/null)
if [ "$BACKUP_SIZE" -lt 1000 ]; then
  echo "[BACKUP] WARNING: Backup seems too small ($BACKUP_SIZE bytes), something may be wrong"
  exit 1
fi

echo "[BACKUP] Backup created successfully ($BACKUP_SIZE bytes)"

# Rotate: keep only the last N backups
BACKUP_COUNT=$(ls -1 "$BACKUP_DIR"/vynyl-db_*.tar.gz 2>/dev/null | wc -l)
if [ "$BACKUP_COUNT" -gt "$MAX_BACKUPS" ]; then
  REMOVE_COUNT=$((BACKUP_COUNT - MAX_BACKUPS))
  ls -1t "$BACKUP_DIR"/vynyl-db_*.tar.gz | tail -n "$REMOVE_COUNT" | while read -r old; do
    echo "[BACKUP] Removing old backup: $old"
    rm -f "$old"
  done
fi

echo "[BACKUP] Done. $BACKUP_COUNT backups in $BACKUP_DIR (max $MAX_BACKUPS)"
