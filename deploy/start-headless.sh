#!/usr/bin/env bash
set -euo pipefail

# Headless-Startskript für den Mac mini (/Library/LaunchDaemons/com.kopfschmerz.docker.plist)
# Funktioniert ohne macOS GUI-Login (mit OrbStack oder Colima im Headless-Betrieb).

export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin:$HOME/.orbstack/bin"

PROJECT_DIR="${PROJECT_DIR:-/opt/kopfschmerz}"
cd "$PROJECT_DIR"

# Optional: OrbStack-Daemon starten, falls installiert und noch nicht aktiv
if command -v orbctl >/dev/null 2>&1; then
  orbctl start >/dev/null 2>&1 || true
fi

# Bis zu 90 Sekunden auf Docker-Socket warten
for i in $(seq 1 45); do
  if docker info >/dev/null 2>&1; then
    break
  fi
  sleep 2
done

if ! docker info >/dev/null 2>&1; then
  echo "[kopfschmerz] Fehler: Docker-Daemon nicht erreichbar." >&2
  exit 1
fi

docker compose up -d
