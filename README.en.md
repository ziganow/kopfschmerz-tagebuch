# Headache Diary — Kopfschmerztagebuch (PWA + PostgreSQL 16 + Docker + Tailscale)

**🌐 Language / Sprache:** [🇩🇪 Deutsch](README.md) · **🇬🇧 English**

> 📖 **Full User Guide (GitHub Pages — EN & DE with screenshots, Mermaid diagrams & medical glossary):**  
> **[https://ziganow.github.io/kopfschmerz-tagebuch/en/](https://ziganow.github.io/kopfschmerz-tagebuch/en/)** (Landing: [https://ziganow.github.io/kopfschmerz-tagebuch/](https://ziganow.github.io/kopfschmerz-tagebuch/))

Self-hosted, neurology-oriented headache & migraine diary (**ICHD-3 / DMKG / DGN**) built as a multilingual (**DE / EN**) **Progressive Web App (PWA)** for **iPhone** (no Apple Developer Account required) and any device, backed by **PostgreSQL 16**. Runs on your own computer (Linux, macOS, Windows) or home server — full data ownership without cloud:

* **1-Tap Start / Stop & Headache Types:** Track `Headache`, `Migraine`, `Migraine + Aura`, and `Cluster` with automatic timestamp, **GPS / Elevation (m ASL)**, and **Weather / Sea-Level Pressure (MSLP)** capture (high/low pressure, 3h/24h pressure drop, rain/snow/sun via Open-Meteo).
* **Interactive Head Diagram (Front & Back):** 13 clickable anatomical regions with a floating **per-region level slider (0–10)**, overall NRS 0–10 slider, and intermediate readings for the **IHS 2-hour efficacy endpoint**.
* **Long-Term Prophylaxis (e.g. Aimovig) & Medical Cannabis / CBD:** 1-tap injection logging (every 28 days incl. injection site rotation), **Before vs. During MMD comparison (50% responder check)**, **Wearing-Off detection** in week 4, plus 2h pain-reduction tracking for acute meds, reliefs, medical Cannabis (THC/CBD), and CBD oil without false NSAID-MOH counting.
* **Diary & History Modes:** Classic list or switchable **Diary Calendar Mode** (2-column 30-min day sheet, book-style week Mo–Wed / Thu–Sun, DMKG monthly calendar, 12-month year overview).
* **Analytics, 2D Heatmaps & AI Neurologist Agent:** Interactive zoom/pan timeline, separated Migraine MMD vs. normal headache KPIs, **2D Heatmap "Pain Regions × Influences"**, 7 weather base-rate risk ratios, altitude profile, OpenStreetMap geo-heatmap, optional **AI Causality Agent** (100% private local Ollama or Gemini/Anthropic/OpenAI with AES-256-GCM encrypted keys), and print-ready **A4 Vector PDF**.
* **Read-Only Doctor Portal & Multi-User Isolation:** Strict `user_id` isolation across all tables (including weather), time-limited share links with 6-digit PIN, per-doctor granular privacy controls, and detailed access logs.

---

## 1. Local Development (Docker Desktop / OrbStack / Colima)

**Prerequisite:** Docker running on your machine (Linux, macOS, or Windows).

```bash
# Build & start PostgreSQL 16 + Next.js app container
docker compose -f docker-compose.dev.yml up -d --build
```

Then open:
* **`http://localhost:3000`** — Local access from this machine only
* **`https://kopfschmerz.orb.local`** — (OrbStack only) Automatic HTTPS for iOS PWA testing

PostgreSQL data is persisted in `./pgdata` (tables are created automatically on startup). On first launch, create your admin account. To populate an isolated 2-year demo account (`demo` / `demo_01`) with Aimovig, Cannabis/CBD, and weather patterns:

```bash
DATABASE_URL=postgres://kopfschmerz:kopfschmerz_dev_pw@kopfschmerz-db-dev.orb.local:5432/kopfschmerz \
  npx tsx scripts/seed-demo.ts
```

---

## 2. Install on iPhone like a Native App (PWA)

1. Open your HTTPS URL (e.g. `https://kopf.{your-tailnet}.ts.net` with Tailscale) in **Safari** on iPhone.
2. Tap **Share** → **Add to Home Screen**.
3. Allow **Location Access** once when starting your first episode for automatic GPS + elevation + weather capture.
4. Optionally configure your default city under *More → Default Location* for continuous hourly pressure timelines.

---

## 3. Production with Tailscale (Worldwide Access)

For worldwide access from anywhere, we use **Tailscale** — a secure, private mesh network without traditional VPN complexity.

**Complete deployment guide available:**
* **[Self-Hosting, Docker & Tailscale Guide](https://ziganow.github.io/kopfschmerz-tagebuch/en/self-hosting.html)** — Tailscale setup, Docker on Linux/macOS/Windows, automatic autostart, backups & restoration.

**Quick summary:**
1. Install [Tailscale](https://tailscale.com) on your devices (iPhone, laptop, server)
2. Enable MagicDNS + HTTPS Certificates in [Tailscale Admin Console](https://login.tailscale.com/admin/dns)
3. Create Auth Key with tag `tag:container`
4. Run `docker compose up -d --build` with `.env` configured
5. Access app at `https://kopf.{your-tailnet}.ts.net` from all Tailscale devices

---

## 4. Tests & Documentation Build

```bash
# TypeScript check + Vitest unit tests
npx tsc --noEmit && npm test

# Build bilingual Sphinx HTML docs locally
pip install -r docs/requirements.txt
DOC_LANG=de sphinx-build -b html -c docs docs/de docs/_build/site/de -W
DOC_LANG=en sphinx-build -b html -c docs docs/en docs/_build/site/en -W
```

> **Medical Disclaimer:** This diary is not a certified medical device and does not replace professional neurological examination or diagnosis.
