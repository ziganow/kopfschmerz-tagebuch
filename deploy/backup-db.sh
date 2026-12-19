#!/usr/bin/env bash
set -euo pipefail

# Sicheres Online-Backup der PostgreSQL-Datenbank (pg_dump + gzip)
PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
BACKUP_DIR="$PROJECT_DIR/backups"
STAMP="$(date +%Y-%m-%d_%H-%M-%S)"

if [ -f "$PROJECT_DIR/.env" ]; then
  set -a
  source "$PROJECT_DIR/.env"
  set +a
fi

PG_USER="${POSTGRES_USER:-kopfschmerz}"
PG_DB="${POSTGRES_DB:-kopfschmerz}"
CONTAINER="${PG_CONTAINER:-kopfschmerz-db}"

if ! docker ps --format '{{.Names}}' | grep -q "^${CONTAINER}$"; then
  if docker ps --format '{{.Names}}' | grep -q "^kopfschmerz-db-dev$"; then
    CONTAINER="kopfschmerz-db-dev"
  else
    echo "Kein laufender PostgreSQL-Container (${CONTAINER} oder kopfschmerz-db-dev) gefunden." >&2
    exit 1
  fi
fi

mkdir -p "$BACKUP_DIR"
OUT_FILE="$BACKUP_DIR/kopfschmerz-$STAMP.sql.gz"
docker exec "$CONTAINER" pg_dump -U "$PG_USER" -d "$PG_DB" --clean --if-exists | gzip > "$OUT_FILE"
echo "PostgreSQL-Backup erstellt: $OUT_FILE"

# Nur die letzten 30 Backups behalten
ls -1t "$BACKUP_DIR"/kopfschmerz-*.sql.gz | tail -n +31 | xargs -r rm -f
