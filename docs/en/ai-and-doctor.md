# AI Neurology Agent, Doctor Portal & A4 PDF

This chapter covers configuring the optional **AI Neurology Agent**, sharing a strictly isolated read-only **Doctor Portal** with your neurologist, and generating print-ready **A4 Vector PDF** clinical reports.

---

## 1. AI Neurology Agent (Local Ollama or Anonymized Cloud)

The AI Agent evaluates your structured clinical summary and ranks candidate triggers, amplifiers, protective factors, and preventive effects in descending order of **calibrated probability (%)**. There is **zero background traffic** — analyses run exclusively when you click start.

### Provider Setup (under “More → AI Causality Agent”)

| Option | Privacy Profile | Setup & Details |
| :--- | :--- | :--- |
| **Local Ollama** *(Recommended)* | **100% private** — not a single byte leaves your home network | Runs on your Mac / Mac mini. Reachable from Docker/OrbStack via `http://host.docker.internal:11434`. Click *“Test Connection & Load Models”* to auto-discover installed models. |
| **Google Gemini / Anthropic Claude / OpenAI (ChatGPT)** | **AES-256-GCM encrypted keys** + automatic **Cloud Anonymization** | API keys are encrypted in PostgreSQL and never returned to the browser in plaintext. With Cloud Anonymization enabled *(default)*, patient name, birth date, and exact GPS locations are stripped before transmission. |

### Running & Interpreting an Analysis (under “Analytics”)
1. **Choose Scope:** Select either **Active Range** (just the currently viewed chart window) or **Full Database** (all historical logs — including all 7 weather base rates along with the weather lead time (1–3 days) & hit rate, altitude, triggers, 24h circadian patterns, head regions, associated symptoms, long-term prophylaxis, and 2h efficacy).
2. **Optional Focus Question:** Ask a targeted question such as *“Is Aimovig losing efficacy in week 4 compared to weeks 1–3?”* or *“How does Medical Cannabis compare to Ibuprofen at 2 hours?”*.
3. **Calibrated Output & Bias Check:**
   - Ranked hypotheses with **calibrated probabilities (%)** and strength of evidence,
   - Explicit audit of **sample size** and **retrospective recall bias** (e.g., flagging when triggers were only recorded on headache days and never on pain-free days),
   - Concrete **discussion questions** for your next neurology consultation.
4. **History, Markdown & Automatic PDF Appendix:** Past analyses stay accessible in the history list, copy cleanly as Markdown, and automatically append as a clearly labeled AI section inside your A4 PDF report.

:::{important}
**AI Does Not Replace a Physician:**
All AI output is a structured pattern-recognition aid built on self-reported logs — strictly **not a medical diagnosis** or treatment order.
:::

---

## 2. Doctor Portal: Read-Only Sharing & Server-Side Privacy Gate

Instead of sharing account passwords or emailing screenshots, create an individual time-limited **read-only link** paired with a **6-digit PIN** for each physician under **More → Doctor Access** (*Mehr → Arzt-Zugang*).

```mermaid
sequenceDiagram
    participant P as Patient (Settings)
    participant S as Server & Privacy Gate
    participant D as Physician (Browser)
    P->>S: Create share (expiry + granular privacy pills)
    S-->>P: Unique Share Link + 6-digit PIN
    P->>D: Provide Link & PIN (e.g., at appointment)
    D->>S: Open link & enter 6-digit PIN
    S->>S: Rate-limit + PIN verification + Audit Log
    S-->>D: Read-Only Portal (allowed sections only)
    D->>S: Switch range or download A4 PDF
    S->>S: Server-Side Privacy Gate (Web + AI + PDF)
    S-->>D: Filtered A4 Vector PDF + Access Log Entry
```

### Granular Per-Doctor Privacy Controls
Core clinical metrics (*episodes, NRS, head regions, associated symptoms, acute meds/prophylaxis/reliefs, and weather/barometric pressure*) are always included so your doctor has a complete medical overview. All sensitive personal extras can be **blocked or allowed per doctor** — at creation or toggled anytime later via the privacy pills:

- **AI Neurology Agent** *(AI reports in Portal and PDF appendix)*
- **Nutrition & Triggers** *(personal lifestyle tags)*
- **Location / GPS / Geo-Heatmap** *(coordinates & map)*
- **Personal Notes** *(free-text episode notes)*
- **Birth Date in PDF** *(patient header block)*

:::{note}
**Strictly Enforced Server-Side:**
Blocked categories are stripped on the server before any response is generated — across the Web Portal, AI data, and PDF export alike. Doctors cannot edit, delete, or view other accounts. Clicking **“End Session”** (*Sitzung beenden*) at top-right signs out immediately on shared clinic workstations.
:::

### Detailed Doctor Access & Activity Log
Under **More → Activity & Doctor Access Log**, inspect every event down to the second:
- Share link opens, successful authentications, and **failed PIN attempts**,
- Viewed date ranges and **PDF exports**,
- Client IP address and browser/device user-agent,
- **CSV Export** for your personal audit archive.

Expired or **revoked links** stop working immediately.

---

## 3. Anatomy of the Print-Ready A4 Vector PDF

Clicking **“Export PDF Report”** (in Analytics or the Doctor Portal) renders a crisp **A4 vector PDF** (`@react-pdf/renderer`) matching your active date range, headache-type filter, and overlays:

### Page 1 — Clinical Executive Summary
- **Patient Header:** Patient display name, optional birth date, reporting period, headache-type filter, and generation date.
- **Prominent Long-Term Prophylaxis Banner:** Active preventives (e.g., Aimovig 70/140 mg) with Before-vs.-During MMD comparison, **50% responder badge**, and **wearing-off assessment**.
- **KPI Cards:** Separated Migraine Days (MMD) & normal headache days, acute medication days with **10-/15-day MOH alert status**, avg/max NRS, and avg/median duration.
- **Vector Timeline:** Pain curve, hourly MSLP barometric curve, low-/high-pressure bands, and color-coded event markers including **Aimovig injection markers**.
- **Head Heatmap (Front & Back):** Frequency (`N×`) and mean NRS per anatomical region.

### Page 2+ — Deep Analytics, Tables & Episode Log
- **2D Matrix “Pain Regions × Influences”** (weather, headache type/altitude, top triggers),
- **7 Weather Base Rates** (Risk Ratio `×`), **altitude tiers**, **2-hour efficacy** (acute meds & Cannabis/CBD), **circadian distribution**, and **24h trigger follow-up**,
- **DMKG Monthly Summary Table** separating MMD and normal headache days,
- **Complete Episode Log** (timestamps, reading chain, head regions, ICHD-3 symptoms, weather/MSLP, medications, reliefs & permitted notes),
- **Optional AI Appendix:** Clearly labeled AI-assisted summary with calibrated probabilities, bias notes, and suggested physician questions (included only when available and permitted for that doctor).
