# Kopfschmerztagebuch (PWA + PostgreSQL 16 + Docker + Tailscale)

**🌐 Sprache / Language:** **🇩🇪 Deutsch** · [🇬🇧 English](README.en.md)

> 📖 **Ausführliches Benutzerhandbuch (GitHub Pages – DE & EN mit Screenshots, Mermaid-Diagrammen & Glossar):**  
> **[https://ziganow.github.io/kopfschmerz-tagebuch/](https://ziganow.github.io/kopfschmerz-tagebuch/)** (direkt: [Deutsch](https://ziganow.github.io/kopfschmerz-tagebuch/de/) · [English](https://ziganow.github.io/kopfschmerz-tagebuch/en/))

Automatisiertes, neurologisch orientiertes Kopfschmerztagebuch (ICHD-3 / DMKG / DGN) als **Progressive Web App (PWA)** für **iPhone** (ohne Apple Developer Account) und beliebige Geräte mit **PostgreSQL 16** als Datenbank. Läuft auf deinem eigenem Computer (Linux, macOS, Windows) oder Heimserver — vollständige Datenkontrolle ohne Cloud:

* **1-Knopfdruck Start / Stop & Kopfschmerzarten:** `Kopfschmerz`, `Migräne`, `Migräne + Aura`, `Cluster` mit automatischer Erfassung von Uhrzeit, **Geolocation / Höhe ü. NN** und **Wetter/Luftdruck (MSLP)** (Hoch-/Tiefdruck, 3h-/24h-Druckabfall, Regen/Schnee/Sonne über Open-Meteo).
* **Interaktiver Kopf (Vorne & Hinten):** 13 anklickbare Schmerzbereiche mit schwebendem **Level-Slider (0–10)** direkt am Bereich, Gesamt-Slider (NRS 0–10) und Zwischen-Messpunkten für die **IHS-2h-Wirkungsanalyse**.
* **Langzeit-Prophylaxe (z. B. Aimovig) & Medizinisches Cannabis / CBD:** 1-Tipp-Spritzen-Log (alle 28 Tage inkl. Injektionsstelle), **Vorher-/Unter-Therapie-MMD-Vergleich (50-%-Responder-Check)**, **Wearing-Off-Check**, sowie 2h-Schmerzreduktions-Auswertung für Akutmedikation, Hilfen, medizinisches Cannabis (THC/CBD) und CBD-Öl ohne falsche NSAR-MOH-Zählung.
* **Tagebuch & Verlauf:** Klassische Liste oder umschaltbarer **Tagebuch-Modus** (2-Spalten-Tageskalender im 30-Min.-Raster, Wochen-Buch Mo–Mi/Do–So, DMKG-Monatskalender, Jahresübersicht).
* **Auswertung, 2D-Heatmaps & KI-Neurologie-Agent:** Interaktiver Zoom-Zeitstrahl, getrennte Migräne-MMD-/Kopfschmerz-Kennzahlen, **2D-Heatmap „Schmerzbereiche × Einflüsse”**, 7 Wetter-Basisraten (Risiko-Faktor ×), Höhenprofil, Geo-Heatmap, optionaler **KI-Kausalitäts-Agent** (lokales Ollama oder Gemini/Anthropic/OpenAI mit AES-256-GCM) und druckfertiges **A4-Vektor-PDF**.
* **Arzt-Zugang (Nur-Lesen) & Multi-User:** Strikte `user_id`-Datenisolation, zeitlich begrenzte Arzt-Links mit 6-stelliger PIN, pro Arzt konfigurierbare Datenschutz-Freigaben und detailliertes Zugriffs-Log.

---

## 1. Lokale Entwicklung & Test (Docker Desktop / OrbStack / Colima)

**Voraussetzung:** Docker läuft auf deinem Rechner (egal ob Linux, macOS oder Windows).

```bash
# PostgreSQL 16 + App-Container bauen & starten
docker compose -f docker-compose.dev.yml up -d --build
```

Danach ist die App erreichbar unter:
* **`http://localhost:3000`** — Lokaler Zugriff von diesem Rechner
* **`https://kopfschmerz.orb.local`** — (nur OrbStack) Automatisches HTTPS für iOS-PWA-Tests

Die PostgreSQL-Daten liegen persistent unter `./pgdata` (Tabellen werden beim ersten Start automatisch angelegt). Beim ersten Aufruf legst du einmalig dein Admin-Konto an.

---

## 2. Auf dem iPhone wie eine native App nutzen (PWA)

1. Öffne die HTTPS-Adresse (z. B. `https://kopf.{your-tailnet}.ts.net` in Produktion mit Tailscale) in **Safari** auf dem iPhone.
2. Tippe unten auf **Teilen** → **„Zum Home-Bildschirm”**.
3. Beim ersten Starten einer Kopfschmerz-Episode fragt iOS einmalig nach der **Standortfreigabe** (für automatisches GPS + Wetter).
4. Optional hinterlege unter *Mehr → Standard-Ort* deinen Wohnort als Fallback für den durchgehenden Wetter-Zeitstrahl.

---

## 3. Produktivbetrieb mit Tailscale (Weltweiter Zugriff)

Für weltweiten Zugriff von überall (iPhone, Tablet, andere Geräte) nutzen wir **Tailscale** — ein sicheres, privates Mesh-Netzwerk ohne Router-Komplexität.

### Schritt A: Tailscale Mesh-Netzwerk vorbereiten
1. Registriere dich kostenlos auf https://tailscale.com und installiere Tailscale auf deinen Geräten.
2. In der [Tailscale Admin Console](https://login.tailscale.com/admin/dns): **MagicDNS** und **HTTPS Certificates** aktivieren.
3. In den Tailscale ACLs **Funnel** für das Tag `tag:container` erlauben (falls Ärzte extern auf Freigabe-Links zugreifen sollen).
4. Einen wiederverwendbaren **Auth Key** (mit `tag:container`) generieren.

### Schritt B: Projekt auf deinen Server übertragen
```bash
# Falls schon lokale Daten existieren, zuerst ein sauberes SQL-Backup erzeugen:
./deploy/backup-db.sh

# Zielordner auf deinem Server anlegen (Linux/macOS):
sudo mkdir -p /opt/kopfschmerz
sudo chown “$USER” /opt/kopfschmerz

# Code + Backups übertragen (pgdata NICHT blind im laufenden Betrieb kopieren, lieber SQL-Dump einspielen!):
rsync -av --exclude node_modules --exclude .next --exclude pgdata --exclude tailscale-state \
  ./ <user>@<server>:/opt/kopfschmerz/
```

### Schritt C: `.env` konfigurieren & Stack starten
```bash
cd /opt/kopfschmerz
cp .env.example .env
# Wichtige Werte eintragen:
# SESSION_SECRET (`openssl rand -hex 32`)
# POSTGRES_PASSWORD (starkes Passwort)
# TS_AUTHKEY (von Tailscale Admin Console)
# TS_HOSTNAME=kopf
# APP_ORIGIN=https://kopf.{your-tailnet}.ts.net
# SECURE_COOKIES=true

docker compose up -d --build
```

Optional das Backup einspielen:
```bash
gunzip -c backups/kopfschmerz-YYYY-MM-DD_HH-MM-SS.sql.gz \
  | docker exec -i kopfschmerz-db psql -U kopfschmerz -d kopfschmerz
```

Die App ist nun unter **`https://kopf.{your-tailnet}.ts.net`** von all deinen Tailscale-verbundenen Geräten erreichbar. PostgreSQL läuft isoliert im internen Docker-Netz und ist von außen nicht erreichbar.

### Schritt D: Automatisches Starten nach Neustart

**Linux (systemd):**
```bash
sudo cat > /etc/systemd/system/kopfschmerz.service << 'EOF'
[Unit]
Description=Kopfschmerztagebuch (Docker Compose)
After=docker.service
Requires=docker.service

[Service]
Type=simple
WorkingDirectory=/opt/kopfschmerz
ExecStart=/usr/bin/docker compose up
ExecStop=/usr/bin/docker compose down
Restart=always

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload && sudo systemctl enable kopfschmerz && sudo systemctl start kopfschmerz
```

**macOS (LaunchDaemon):**
```bash
chmod +x /opt/kopfschmerz/deploy/start-headless.sh /opt/kopfschmerz/deploy/backup-db.sh

sed “s/REPLACE_WITH_USER/$(whoami)/g” \
  /opt/kopfschmerz/deploy/com.kopfschmerz.docker.plist \
  | sudo tee /Library/LaunchDaemons/com.kopfschmerz.docker.plist > /dev/null

sudo chown root:wheel /Library/LaunchDaemons/com.kopfschmerz.docker.plist
sudo chmod 644 /Library/LaunchDaemons/com.kopfschmerz.docker.plist
sudo launchctl bootstrap system /Library/LaunchDaemons/com.kopfschmerz.docker.plist
```

---

## 4. PostgreSQL-Backup

```bash
./deploy/backup-db.sh
```
Erstellt ein komprimiertes `pg_dump`-Backup unter `./backups/kopfschmerz-YYYY-MM-DD_HH-MM-SS.sql.gz` und behält automatisch die letzten 30 Backups.
