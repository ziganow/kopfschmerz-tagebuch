# Headache Diary (Kopfschmerztagebuch) — User Guide

**Because nobody with a throbbing headache wants to fill out long forms — and gut feeling alone cannot spot a 3-hour barometric drop or Aimovig wearing off in week 4.**

Welcome to the official user guide for **Headache Diary (Kopfschmerztagebuch)** (Version 1.2). This self-hosted Progressive Web App (PWA) pairs effortless 1-tap logging during an acute attack with clinically grounded analytics aligned to **ICHD-3**, **DMKG**, and **DGN** standards — entirely under your own data sovereignty.

---

## Why This Diary Exists

Most traditional headache diaries — whether paper logs or cluttered cloud apps — fail for the exact same reason: **the moment pain strikes, you do not have the energy to type.** So you end up reconstructing attacks days later from memory. By then, the exact onset time, the pre-front barometric pressure drop, your altitude, and your pain score 2 hours after medication are gone. At your neurology appointment, you are left with incomplete notes.

**Headache Diary** flips that experience around:

- **1 Tap When It Hurts:** One press starts an attack — timestamp, GPS coordinates, altitude above sea level, weather condition, Mean Sea Level Pressure (**MSLP**), and the 3-hour pressure trend are captured automatically in the background.
- **Precise, Not Guessed:** On the interactive head diagram (front & back), assign each painful region its own score on the validated **NRS 0–10 scale** — and update it if pain migrates or eases after medication.
- **From Gut Feeling to Evidence:** Separates **Monthly Migraine Days (MMD)** from ordinary tension headaches, monitors the **10-/15-day MOH rule**, evaluates the **50% responder goal** and **wearing-off effect** of long-term preventives (such as **Aimovig**), measures **2-hour pain relief** for acute drugs as well as **Medical Cannabis / CBD oil**, and normalizes weather events against the real **base rate**.
- **100% Your Data:** Everything lives in your own **PostgreSQL 16** database (e.g., on your Mac mini with OrbStack & Tailscale). There is zero cloud lock-in — even the **AI Neurology Agent** runs 100% locally via **Ollama** if you choose.

:::{warning}
**Important Medical Disclaimer (Not a Medical Device):**
Headache Diary is a personal tracking and analytics tool and is **not a certified medical device**. It does not replace medical diagnosis or professional care. If you experience sudden thunderclap headache (peaking in under 1 minute), fever with neck stiffness, paralysis, speech/vision impairment, altered consciousness, headache after head trauma, or new-onset headache after age 50 (SNOOP10 red flags), **seek emergency medical care immediately** (call 112 / 911).
:::

---

## Key Capabilities

::::{grid} 1 1 2 2
:gutter: 3

:::{grid-item-card} ⚡ 1-Tap Acute Logging (“Now”)
:link: tracking
:link-type: doc

Start and stop attacks with a single tap while weather, MSLP pressure, GPS, and altitude record automatically. Pick the headache type, set per-region NRS sliders on the interactive head, and log acute meds, Cannabis/CBD, and symptoms.
:::

:::{grid-item-card} 📖 Diary & 2-Column Calendar
:link: diary
:link-type: doc

Switch between Classic List and Diary Mode: 30-minute 2-column Day Calendar, Book-Style Week View (Mon–Wed | Thu–Sun), DMKG Month Calendar, and 12-Month Year Overview — with a guided entry assistant on double-click.
:::

:::{grid-item-card} 💉 Long-Term Prophylaxis & Cannabis/CBD
:link: prophylaxis
:link-type: doc

Track monthly CGRP injections (Aimovig 70/140 mg, Ajovy, Emgality), Botox, or oral preventives with due-date countdowns, injection-site rotation, 50% responder check, wearing-off detection, and 2h efficacy analysis for Cannabis/CBD.
:::

:::{grid-item-card} 📊 Heatmaps, Base Rates & Correlations
:link: analytics
:link-type: doc

Interactive Zoom/Pan Timeline, Head Heatmap, **2D Matrix of Pain Regions × Influences**, 7 Weather Base-Rate Risk Ratios incl. weather lead time (1–3 days) & hit rate, 3-Track Pattern Heatmap, 24h Circadian Clock, Altitude Profile, and OpenStreetMap Geo-Heatmap.
:::

:::{grid-item-card} 🧠 AI Neurology Agent, Doctor Portal & A4 PDF
:link: ai-and-doctor
:link-type: doc

Run calibrated causality analyses (100% local Ollama or anonymized Cloud AI), share protected read-only Doctor Links with a 6-digit PIN & granular privacy gates, and export print-ready A4 vector PDF reports.
:::

:::{grid-item-card} 🖥️ Self-Hosting, iPhone PWA & Tailscale
:link: self-hosting
:link-type: doc

Runs as a lightweight Docker/OrbStack stack on MacBook or Mac mini (headless LaunchDaemon without GUI login), privately reachable via Tailscale HTTPS — and installable on iPhone like a native app with no Apple Developer Account.
:::
::::

---

## From Pain Onset to Clinical Insight

The diagram below illustrates how every module of Headache Diary connects end-to-end:

```mermaid
flowchart LR
    A["Acute Headache"] --> B["1-Tap Start (Now View)"]
    B --> C["Auto-Capture (GPS / Altitude / Weather / MSLP)"]
    B --> D["Interactive Head & NRS 0–10"]
    B --> E["Meds / Prophylaxis / Cannabis & CBD"]
    C --> F["PostgreSQL 16 (Multi-User Isolated)"]
    D --> F
    E --> F
    F --> G["Diary (Day / Week / Month / Year)"]
    F --> H["Analytics (Heatmaps / Base Rates / 2h Efficacy)"]
    H --> I["AI Neurology Agent (Local Ollama or Cloud)"]
    H --> J["Doctor Portal (Link + PIN + Privacy Gate)"]
    I --> K["Print-Ready A4 Vector PDF Report"]
    J --> K
```

---

## How to Use This Guide

- **Just getting started?** Head to {doc}`quickstart` to set up your account and install the PWA on your iPhone Home Screen.
- **Currently having a headache?** Jump straight to {doc}`tracking` for the fastest acute workflow.
- **Using Aimovig, another preventive, or medical cannabis?** Read {doc}`prophylaxis` to track effectiveness accurately without false MOH alerts.
- **Preparing for a neurology visit?** See {doc}`analytics` and {doc}`ai-and-doctor` to share a read-only Doctor Portal link and export an A4 vector PDF.

```{toctree}
:maxdepth: 2
:caption: Table of Contents

quickstart
tracking
diary
prophylaxis
analytics
ai-and-doctor
self-hosting
glossary
```
