# Self-Hosting, Docker, Mac mini & Tailscale

Headache Diary belongs completely to you: the Next.js 15 app and **PostgreSQL 16** database run as a compact container stack on your own MacBook, Mac mini, or Linux server — with no third-party cloud storage, no subscription fees, and no exposed database ports.

---

## 1. Deployment Architecture

```mermaid
flowchart TB
    U1["iPhone PWA & Desktop Browser"] -->|HTTPS via Tailscale| TS["Tailscale Sidecar (kopf.nutria-hamlet.ts.net)"]
    U2["Physician (Share Link + 6-digit PIN)"] -->|HTTPS via Funnel or Reverse Proxy| TS
    TS -->|"Localhost 127.0.0.1:3000"| APP["Next.js 15 App (kopfschmerz-app)"]
    APP -->|Internal Docker Network| DB["PostgreSQL 16 (kopfschmerz-db / ./pgdata)"]
    APP -->|Optional Local AI| OLL["Ollama on Host (host.docker.internal:11434)"]
    APP -.->|Anonymous Coordinates Only| EXT["Open-Meteo (Weather/Altitude) & OpenStreetMap"]
```

- **PostgreSQL 16 (`kopfschmerz-db`):** Persists all tables in `./pgdata` inside an isolated Docker network unreachable from the internet.
- **Next.js 15 App (`kopfschmerz-app`):** Shares the Tailscale sidecar network namespace (`network_mode: service:tailscale`), runs with `TZ=Europe/Berlin`, and enforces `SECURE_COOKIES=true`.
- **Tailscale Sidecar (`kopfschmerz-tailscale`):** Automatically provisions valid Let’s Encrypt HTTPS certificates for your `*.ts.net` hostname (`TS_HOSTNAME=kopf` → `https://kopf.nutria-hamlet.ts.net`) and proxies port 443 locally to `http://127.0.0.1:3000`.

---

## 2. Local Development & Testing on MacBook (OrbStack)

Prerequisite: **OrbStack** (or Docker) running locally.

```bash
# Build & launch PostgreSQL 16 + App containers
docker compose -f docker-compose.dev.yml up -d --build
```

The app is then reachable at:
- **`https://kopfschmerz.orb.local`** *(automatic OrbStack HTTPS — ideal for testing GPS geolocation and iPhone PWA)*
- **`http://localhost:3000`**

Database tables initialize automatically on first boot; visit the URL once to create your Admin account.

---

## 3. Production on Mac mini (Headless Without Login)

### Step A: Prepare Tailscale Once
1. In the Tailscale Admin Console under **DNS**, enable **MagicDNS** and **HTTPS Certificates**.
2. In your Tailscale ACLs, allow **Funnel** for `tag:container` (if you want physicians to open Doctor Portal links from clinic browsers without installing Tailscale).
3. Generate a reusable **Auth Key** tagged with `tag:container`.

### Step B: Transfer Project to the Mac mini
```bash
# If local data already exists, take a clean SQL dump first:
./deploy/backup-db.sh

# Create target directory on the Mac mini:
sudo mkdir -p /opt/kopfschmerz
sudo chown "$USER":staff /opt/kopfschmerz

# Sync project files (never blind-copy live pgdata — always use SQL dumps!):
rsync -av --exclude node_modules --exclude .next --exclude pgdata --exclude tailscale-state \
  ./ <macmini-user>@<macmini-host>:/opt/kopfschmerz/
```

### Step C: Configure `.env` & Start the Stack
```bash
cd /opt/kopfschmerz
cp .env.example .env
```

Populate `.env` with strong secrets:
- `POSTGRES_PASSWORD` — strong database password
- `SESSION_SECRET` — random 64-character hex secret (`openssl rand -hex 32`)
- `TS_AUTHKEY` — your Tailscale Auth Key (`tag:container`)
- `TS_HOSTNAME=kopf`
- `APP_ORIGIN=https://kopf.nutria-hamlet.ts.net`
- `SECURE_COOKIES=true`

Build and start the stack:
```bash
docker compose up -d --build
```

### Step D: Headless Boot Service Without macOS GUI Login (`LaunchDaemon`)
Traditional Docker Desktop requires a macOS desktop GUI login before starting. For true **24/7 headless startup** on a Mac mini after power outages or reboots, run **OrbStack** (or Colima) via the included `LaunchDaemon`:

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

## 4. Private Tailnet vs. Sharing Externally with Your Doctor

You can choose whichever exposure model fits your security comfort level:

1. **Tailscale Funnel (`AllowFunnel: true` in `deploy/tailscale-serve.json`):**
   Makes `https://kopf.nutria-hamlet.ts.net` reachable over HTTPS from any clinic browser — gated by your `scrypt` password login (with rate limiting) and, for physicians, by a cryptographic share link + 6-digit PIN.
2. **Private Tailnet Only + A4 Vector PDF:**
   Disable Funnel so the app is reachable solely inside your private Tailscale network (iPhone, MacBook, Mac mini), and hand your neurologist the exported **A4 Vector PDF** digitally or printed.
3. **Custom Reverse Proxy (e.g., Caddy / Nginx):**
   Host behind your own reverse proxy and domain with TLS certificates, updating `APP_ORIGIN` accordingly.

---

## 5. Multi-User Isolation & Demo Account

- **Strict `user_id` Isolation:** Every database table — episodes, readings, tags, events, prophylaxis plans, AI analyses, doctor shares, and even cached weather series — is strictly scoped by `user_id`.
- **Additional Patient Accounts:** Admins can create separate accounts (e.g., for family members) under **More → Patient Accounts**.
- **Demo Account:** For walkthroughs, testing, and documentation screenshots, a separate demo account (e.g., username `demo`, password `demo_01`) can hold realistic synthetic data — completely isolated from real personal records.

---

## 6. Backup & Restore (PostgreSQL 16)

### Create a Compressed Backup
```bash
./deploy/backup-db.sh
```
Produces a consistent `pg_dump` archive at `./backups/kopfschmerz-YYYY-MM-DD_HH-MM-SS.sql.gz` and automatically retains the **30 most recent backups**. Mirror `./backups/` to external storage (Time Machine or NAS) on a regular schedule.

### Restore a Backup
```bash
gunzip -c backups/kopfschmerz-YYYY-MM-DD_HH-MM-SS.sql.gz \
  | docker exec -i kopfschmerz-db psql -U kopfschmerz -d kopfschmerz
```

:::{warning}
**Production Security Checklist:**
- Never commit `.env`, `./pgdata`, or `./tailscale-state` to Git.
- Safeguard `SESSION_SECRET` and `POSTGRES_PASSWORD` — rotating `SESSION_SECRET` invalidates active sessions and requires re-entering encrypted Cloud AI API keys.
:::
