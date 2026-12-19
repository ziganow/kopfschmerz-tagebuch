# Betrieb, Docker, Mac mini & Tailscale

Das Kopfschmerztagebuch gehört vollständig dir: App und **PostgreSQL-16-Datenbank** laufen als leichtgewichtiger Container-Stack auf deinem eigenen MacBook, Mac mini oder Linux-Server — ohne Drittanbieter-Cloud, ohne Abogebühren und ohne ungeschützte Datenbank-Ports im Internet.

---

## 1. Architektur im Überblick

```mermaid
flowchart TB
    U1["iPhone PWA & Desktop Browser"] -->|HTTPS via Tailscale| TS["Tailscale Sidecar (kopf.nutria-hamlet.ts.net)"]
    U2["Ärztin / Arzt (Link + 6-stellige PIN)"] -->|HTTPS via Funnel oder Reverse Proxy| TS
    TS -->|"Localhost 127.0.0.1:3000"| APP["Next.js 15 App (kopfschmerz-app)"]
    APP -->|Internes Docker-Netz| DB["PostgreSQL 16 (kopfschmerz-db / ./pgdata)"]
    APP -->|Optional Lokal| OLL["Ollama auf Host (host.docker.internal:11434)"]
    APP -.->|Nur anonyme Koordinaten| EXT["Open-Meteo (Wetter/Höhe) & OpenStreetMap"]
```

- **PostgreSQL 16 (`kopfschmerz-db`):** Speichert alle Daten persistent unter `./pgdata` in einem isolierten Docker-Netz — von außen nicht erreichbar.
- **Next.js 15 App (`kopfschmerz-app`):** Teilt sich den Netzwerk-Namespace des Tailscale-Sidecars (`network_mode: service:tailscale`), nutzt `TZ=Europe/Berlin` und erzwingt `SECURE_COOKIES=true`.
- **Tailscale Sidecar (`kopfschmerz-tailscale`):** Bezieht automatisch gültige Let’s-Encrypt-HTTPS-Zertifikate für deine `*.ts.net`-Adresse (`TS_HOSTNAME=kopf` → `https://kopf.nutria-hamlet.ts.net`) und leitet Port 443 lokal an `http://127.0.0.1:3000` weiter.

---

## 2. Lokale Entwicklung & Test auf dem MacBook (OrbStack)

Voraussetzung: **OrbStack** (oder Docker) läuft auf dem MacBook.

```bash
# PostgreSQL 16 + App-Container bauen & starten
docker compose -f docker-compose.dev.yml up -d --build
```

Danach ist die App erreichbar unter:
- **`https://kopfschmerz.orb.local`** *(automatisches OrbStack-HTTPS — ideal zum Testen von GPS-Geolocation und iPhone-PWA)*
- **`http://localhost:3000`**

Tabellen werden beim ersten Start automatisch angelegt; beim ersten Browser-Aufruf erstellst du einmalig das Admin-Konto.

---

## 3. Produktivbetrieb auf dem Mac mini (Headless ohne Login)

### Schritt A: Tailscale einmalig vorbereiten
1. Aktiviere in der Tailscale Admin Console unter **DNS** die Optionen **MagicDNS** und **HTTPS Certificates**.
2. Erlaube in den Tailscale ACLs **Funnel** für das Tag `tag:container` (falls du den Arzt-Link extern ohne Tailscale auf Arzt-Seite nutzbar machen möchtest).
3. Erstelle einen wiederverwendbaren **Auth Key** mit dem Tag `tag:container`.

### Schritt B: Projekt auf den Mac mini übertragen
```bash
# Falls schon lokale Daten existieren, zuerst ein sauberes SQL-Backup erzeugen:
./deploy/backup-db.sh

# Zielordner auf dem Mac mini anlegen:
sudo mkdir -p /opt/kopfschmerz
sudo chown "$USER":staff /opt/kopfschmerz

# Projektdateien übertragen (pgdata niemals live blind kopieren — immer SQL-Dump nutzen!):
rsync -av --exclude node_modules --exclude .next --exclude pgdata --exclude tailscale-state \
  ./ <macmini-user>@<macmini-host>:/opt/kopfschmerz/
```

### Schritt C: `.env` konfigurieren & Stack starten
```bash
cd /opt/kopfschmerz
cp .env.example .env
```

Trage in `.env` sichere Werte ein:
- `POSTGRES_PASSWORD` — starkes Datenbankpasswort
- `SESSION_SECRET` — zufälliger 64-Zeichen-Hex-String (`openssl rand -hex 32`)
- `TS_AUTHKEY` — dein Tailscale Auth Key (`tag:container`)
- `TS_HOSTNAME=kopf`
- `APP_ORIGIN=https://kopf.nutria-hamlet.ts.net`
- `SECURE_COOKIES=true`

Stack bauen und starten:
```bash
docker compose up -d --build
```

### Schritt D: Headless-Systemdienst ohne macOS-GUI-Login (LaunchDaemon)
Klassisches Docker Desktop startet unter macOS erst nach einer grafischen Benutzeranmeldung. Für echten **24/7-Headless-Betrieb** auf dem Mac mini nach Stromausfall oder Neustart richtest du **OrbStack** (oder Colima) über den mitgelieferten `LaunchDaemon` ein:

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

## 4. Privat bleiben vs. sicher mit dem Arzt teilen

Du hast drei saubere Wege, den Arzt-Zugang bereitzustellen:

1. **Tailscale Funnel (`AllowFunnel: true` in `deploy/tailscale-serve.json`):**
   Deine Adresse `https://kopf.nutria-hamlet.ts.net` ist per HTTPS weltweit erreichbar — geschützt durch deinen Login (mit `scrypt` & Rate-Limiting) bzw. für Ärzt:innen durch den kryptografischen Freigabe-Link + 6-stellige PIN. So öffnet jede Arztpraxis den Link direkt im Praxis-Browser ohne Zusatzsoftware.
2. **Rein privates Tailnet + A4-Vektor-PDF:**
   Wenn du Funnel deaktivierst, ist die App ausschließlich in deinem privaten Tailscale-Netz (dein iPhone, MacBook, Mac mini) erreichbar. Deiner Ärztin oder deinem Arzt übergibst du das exportierte **A4-Vektor-PDF** digital oder ausgedruckt.
3. **Eigener Reverse Proxy (z. B. Caddy / Nginx):**
   Alternativ kannst du die App hinter deinem bestehenden Reverse Proxy mit eigener Domain und TLS-Zertifikat betreiben (`APP_ORIGIN` entsprechend setzen).

---

## 5. Multi-User-Isolation & Demo-Konto

- **Strikte Mandantentrennung (`user_id`):** Jede Datenbanktabelle — Episoden, Messpunkte, Tags, Ereignisse, Prophylaxe-Pläne, KI-Analysen, Arzt-Freigaben und sogar gecachte Wetterdaten — ist streng nach `user_id` isoliert.
- **Weitere Konten anlegen:** Als Admin legst du unter **Mehr → Patienten-Konten** separate Zugänge (z. B. für Familienmitglieder) an.
- **Demo-Konto zum Ausprobieren:** Für Schulungen, Tests und Screenshots kann ein separates Demo-Konto (z. B. Benutzername `demo`, Passwort `demo_01`) mit realistischen synthetischen Daten befüllt werden — vollständig getrennt von deinen privaten Produktivdaten.

---

## 6. Backup & Wiederherstellung (PostgreSQL 16)

### Komprimiertes Backup erstellen
```bash
./deploy/backup-db.sh
```
Das Skript erstellt einen konsistenten `pg_dump` unter `./backups/kopfschmerz-YYYY-MM-DD_HH-MM-SS.sql.gz` und behält automatisch die letzten **30 Backups**. Kopiere den Ordner `./backups/` zusätzlich regelmäßig in dein externes Backup (z. B. Time Machine oder NAS).

### Backup wiederherstellen
```bash
gunzip -c backups/kopfschmerz-YYYY-MM-DD_HH-MM-SS.sql.gz \
  | docker exec -i kopfschmerz-db psql -U kopfschmerz -d kopfschmerz
```

:::{warning}
**Sicherheits-Checkliste für den Produktivbetrieb:**
- Committe niemals deine `.env`, `./pgdata` oder `./tailscale-state` in Git.
- Halte dein `SESSION_SECRET` und `POSTGRES_PASSWORD` geheim — bei Änderung von `SESSION_SECRET` werden bestehende Sitzungen und verschlüsselte Cloud-KI-API-Keys neu angelegt bzw. müssen neu hinterlegt werden.
:::
