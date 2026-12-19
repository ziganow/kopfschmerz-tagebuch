# Kopfschmerztagebuch (PWA + PostgreSQL 16 + Docker + Tailscale)

**🌐 Sprache / Language:** **🇩🇪 Deutsch** · [🇬🇧 English](README.en.md)

> 📖 **Ausführliches Benutzerhandbuch (GitHub Pages – DE & EN mit Screenshots, Mermaid-Diagrammen & Glossar):**  
> **[https://ziganow.github.io/kopfschmerz-tagebuch/](https://ziganow.github.io/kopfschmerz-tagebuch/)** (direkt: [Deutsch](https://ziganow.github.io/kopfschmerz-tagebuch/de/) · [English](https://ziganow.github.io/kopfschmerz-tagebuch/en/))

Automatisiertes, neurologisch orientiertes Kopfschmerztagebuch (ICHD-3 / DMKG / DGN) als **Progressive Web App (PWA)** für **iPhone** (ohne Apple Developer Account) und **PC** mit **PostgreSQL 16** als Datenbank:

* **1-Knopfdruck Start / Stop & Kopfschmerzarten:** `Kopfschmerz`, `Migräne`, `Migräne + Aura`, `Cluster` mit automatischer Erfassung von Uhrzeit, **Geolocation / Höhe ü. NN** und **Wetter/Luftdruck (MSLP)** (Hoch-/Tiefdruck, 3h-/24h-Druckabfall, Regen/Schnee/Sonne über Open-Meteo).
* **Interaktiver Kopf (Vorne & Hinten):** 13 anklickbare Schmerzbereiche mit schwebendem **Level-Slider (0–10)** direkt am Bereich, Gesamt-Slider (NRS 0–10) und Zwischen-Messpunkten für die **IHS-2h-Wirkungsanalyse**.
* **Langzeit-Prophylaxe (z. B. Aimovig) & Medizinisches Cannabis / CBD:** 1-Tipp-Spritzen-Log (alle 28 Tage inkl. Injektionsstelle), **Vorher-/Unter-Therapie-MMD-Vergleich (50-%-Responder-Check)**, **Wearing-Off-Check**, sowie 2h-Schmerzreduktions-Auswertung für Akutmedikation, Hilfen, medizinisches Cannabis (THC/CBD) und CBD-Öl ohne falsche NSAR-MOH-Zählung.
* **Tagebuch & Verlauf:** Klassische Liste oder umschaltbarer **Tagebuch-Modus** (2-Spalten-Tageskalender im 30-Min.-Raster, Wochen-Buch Mo–Mi/Do–So, DMKG-Monatskalender, Jahresübersicht).
* **Auswertung, 2D-Heatmaps & KI-Neurologie-Agent:** Interaktiver Zoom-Zeitstrahl, getrennte Migräne-MMD-/Kopfschmerz-Kennzahlen, **2D-Heatmap „Schmerzbereiche × Einflüsse“**, 7 Wetter-Basisraten (Risiko-Faktor ×), Höhenprofil, Geo-Heatmap, optionaler **KI-Kausalitäts-Agent** (lokales Ollama oder Gemini/Anthropic/OpenAI mit AES-256-GCM) und druckfertiges **A4-Vektor-PDF**.
* **Arzt-Zugang (Nur-Lesen) & Multi-User:** Strikte `user_id`-Datenisolation, zeitlich begrenzte Arzt-Links mit 6-stelliger PIN, pro Arzt konfigurierbare Datenschutz-Freigaben und detailliertes Zugriffs-Log.

---

## 1. Entwicklung & Test auf dem MacBook (OrbStack)

Voraussetzung: **OrbStack** läuft.

```bash
# PostgreSQL 16 + App-Container bauen & starten
docker compose -f docker-compose.dev.yml up -d --build
```

Danach ist die App erreichbar unter:
* **`https://kopfschmerz.orb.local`** *(automatisches OrbStack-HTTPS – ideal zum Testen von Geolocation & PWA!)*
* **`http://localhost:3000`**

Die PostgreSQL-Daten liegen persistent unter `./pgdata` (Tabellen werden beim ersten Start automatisch angelegt). Beim ersten Aufruf legst du einmalig dein Admin-Konto an.

---

## 2. Auf dem iPhone wie eine native App nutzen

1. Öffne die HTTPS-Adresse (`https://kopf.nutria-hamlet.ts.net` im Produktivbetrieb) in **Safari** auf dem iPhone.
2. Tippe unten auf **Teilen** → **„Zum Home-Bildschirm“**.
3. Beim ersten Starten einer Kopfschmerz-Episode fragt iOS einmalig nach der **Standortfreigabe** (für automatisches GPS + Wetter).
4. Optional hinterlege unter *Mehr → Standard-Ort* deinen Wohnort als Fallback für den durchgehenden Wetter-Zeitstrahl.

---

## 3. Migration auf den Mac mini (Headless-Systemdienst ohne Login)

### Schritt A: Tailscale Funnel einmalig vorbereiten
1. In der [Tailscale Admin Console](https://login.tailscale.com/admin/dns): **MagicDNS** und **HTTPS Certificates** aktivieren.
2. In den Tailscale ACLs **Funnel** für das Tag `tag:container` erlauben.
3. Einen **Auth Key** (mit `tag:container`) generieren.

### Schritt B: Projekt & PostgreSQL-Dump auf den Mac mini übertragen
```bash
# Auf dem MacBook zuerst ein sauberes SQL-Backup ziehen (falls schon Daten existieren):
./deploy/backup-db.sh

# Auf dem Mac mini Zielordner anlegen:
sudo mkdir -p /opt/kopfschmerz
sudo chown "$USER":staff /opt/kopfschmerz

# Code + Backups übertragen (pgdata NICHT blind im laufenden Betrieb kopieren, lieber SQL-Dump einspielen!):
rsync -av --exclude node_modules --exclude .next --exclude pgdata --exclude tailscale-state \
  ./ <macmini-user>@<macmini-host>:/opt/kopfschmerz/
```

### Schritt C: `.env` auf dem Mac mini anlegen & Stack starten
```bash
cd /opt/kopfschmerz
cp .env.example .env
# SESSION_SECRET (`openssl rand -hex 32`), POSTGRES_PASSWORD und TS_AUTHKEY eintragen:
# TS_HOSTNAME=kopf
# APP_ORIGIN=https://kopf.nutria-hamlet.ts.net
# SECURE_COOKIES=true

docker compose up -d --build
```
Optional das Backup vom MacBook einspielen:
```bash
gunzip -c backups/kopfschmerz-YYYY-MM-DD_HH-MM-SS.sql.gz \
  | docker exec -i kopfschmerz-db psql -U kopfschmerz -d kopfschmerz
```
Die App ist nun unter **`https://kopf.nutria-hamlet.ts.net`** erreichbar. PostgreSQL läuft isoliert im internen Docker-Netz und ist von außen nicht erreichbar.

### Schritt D: Headless-Systemdienst ohne macOS-Login einrichten
> **Hinweis zur Docker-Runtime auf dem Mac mini:** Klassisches Docker Desktop startet erst nach einem GUI-Login. Für echten Headless-Betrieb ohne Login empfiehlt sich **OrbStack** (oder **Colima**) gestartet über einen `LaunchDaemon`.

```bash
chmod +x /opt/kopfschmerz/deploy/start-headless.sh /opt/kopfschmerz/deploy/backup-db.sh

sed "s/REPLACE_WITH_MACMINI_USER/$(whoami)/g" \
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
