# Analytics, Heatmaps & Correlations

In the **Analytics** (*Auswertung*) tab, Headache Diary turns your daily logs into structured clinical insight — spanning DMKG KPIs, an interactive Zoom/Pan Timeline, 2D correlation heatmaps, weather base-rate risk ratios, altitude profiles, and an OpenStreetMap geo-heatmap.

```mermaid
flowchart LR
    D["Episodes + Readings + Weather/MSLP + GPS/Altitude + Prophylaxis"] --> F["Filters (Date Range & Headache Type)"]
    F --> K["DMKG KPIs & 10-/15-Day MOH"]
    F --> T["Zoom Timeline & Head Heatmap"]
    F --> M["2D Heatmap (Pain Regions x Influences)"]
    F --> W["7 Weather Base Rates (Risk Ratio x)"]
    F --> E["2h Efficacy & 24h Circadian Clock"]
    F --> G["Altitude Profile & Geo-Heatmap"]
    K --> P["A4 Vector PDF & AI Neurology Agent"]
    M --> P
    W --> P
    E --> P
```

---

## 1. Date Range, Headache-Type Filter & DMKG KPIs

The control bar at the top governs **every** chart, heatmap, table, and the A4 vector PDF export below:

- **Period Presets & Custom From–To:** Switch quickly between presets (*7 days*, *30 days*, *90 days*, *1 year*, *All*) or pick any custom start and end dates.
- **Headache-Type Filter Pills:** Toggle between **All**, **Migraine** *(including Migraine + Aura)*, **Headache** *(normal/tension)*, and **Cluster**. Instantly check whether barometric drops mainly affect your migraines rather than tension headaches.
- **Separated DMKG / ICHD-3 KPIs:**
  - **Total Headache Days** — explicitly separated into **Monthly Migraine Days (MMD)** and **normal headache days** (normalized to `avg / 30 days` for spans of 14+ days).
  - **Acute Medication Days & 10-/15-Day MOH Rule (ICHD-3 8.2):** Strictly counts MOH-relevant acute medications only:
    - **Triptans, combination analgesics (with caffeine), opioids, ergotamines:** target **< 10 days/month**.
    - **Simple analgesics / NSAIDs** (Ibuprofen, Paracetamol, Aspirin, Naproxen, Metamizol, Diclofenac): target **< 15 days/month**.
    - Prophylaxis (Aimovig, Magnesium, B2, CoQ10), antiemetics (MCP), gepants, and Cannabis/CBD are **excluded** from NSAID-MOH day counts.
  - **Mean & Median Intensity (NRS)** and **Mean & Median Duration** *(completed episodes only)*.
  - **Prophylaxis Banner:** Summarizes active preventives (such as Aimovig) with Before-vs.-During MMD comparison, 50% responder badge, and wearing-off status.

:::{figure} ../_static/screenshots/06-analytics-top.png
:alt: Top of Analytics view with filters, KPIs, prophylaxis banner, and interactive timeline
:class: doc-screenshot
:width: 100%

Analytics overview: period and headache-type filters, separated migraine/headache KPIs with MOH check, Aimovig summary, and interactive Zoom/Pan Timeline.
:::

---

## 2. Interactive Zoom/Pan Timeline & Head Heatmap

### Interactive Zoom & Pan Timeline
- **Left Axis (NRS 0–10):** Orange area curve across all episodes and intermediate readings.
- **Right Axis (MSLP in hPa):** Dashed blue hourly Mean Sea Level Pressure curve, framed by a **yellow low-pressure band** (`≤ 1005 hPa`) and a **blue high-pressure band** (`≥ 1020 hPa`).
- **Toggleable Event Markers:**
  - **Blue:** Acute medication
  - **Teal / Emerald:** Long-term prophylaxis (e.g., Aimovig injection) & supplements
  - **Green:** Reliefs & measures (including Cannabis/CBD)
  - **Purple:** Nutrition & triggers
- **Interaction:** Drag across the chart to **zoom in**, or use `+`, `−`, `◀`, `▶`, and `100%`. **Clicking any individual reading** immediately updates the Head Diagram below to that exact moment’s region intensities — without losing your zoom window!

### Head Heatmap, Mini-Head Pictograms & Pressure Lab Gauge
Right below the timeline:
- **Overall Frequency Heatmap:** Numbers in each circle (`N×`) indicate **how many episodes** involved that region (yellow → orange → red by relative frequency), paired with average intensity (`Ø NRS`) below.
- **Single-Episode / Reading Inspection:** Clicking an episode or timeline reading switches the head map to the exact per-region NRS scores (1–10) at that timestamp.
- **Pressure Lab Gauge:** Summarizes your attack distribution across low, normal, and high barometric pressure at a glance.

---

## 3. 2D Heatmap: “Pain Regions × Influences”

One of the standout clinical views in Headache Diary is the **2D Correlation Heatmap of Pain Regions × Influences**. Every row represents an affected head region — accompanied by a **mini-head pictogram** showing its anatomical location at a glance. Switch the columns across three tabs:

1. **Weather & Pressure:** *Pressure Drop (3h ≤ −1 hPa)* · *Low Pressure (≤ 1005 hPa)* · *Rain/Snow/Storm* · *High Humidity (≥ 80%)* · *Dry & Stable*.
2. **Headache Type & Altitude:** *Migraine (incl. Aura)* · *Headache (normal)* · *Cluster* · *Lowland (< 200 m)* · *Hills (200–500 m)* · *Higher (> 500 m)*.
3. **Triggers & Nutrition:** Up to your top 6 trigger/nutrition tags recorded within 0–24 hours prior to attack onset (or linked directly to the episode).

Each cell displays **episode count**, **percentage share**, and **average NRS**, shading deeper as the co-occurrence intensifies. Patterns like *“Right temple + behind right eye almost exclusively hit during migraine and pressure drops, whereas neck pain tracks tension headache after long screen time”* jump straight off the screen.

:::{figure} ../_static/screenshots/07-analytics-heatmaps.png
:alt: Head heatmap, pressure gauge, and 2D Pain Regions by Influences heatmap
:class: doc-screenshot
:width: 100%

Head heatmap with mini-head pictograms, barometric pressure distribution, and the 2D “Pain Regions × Influences” heatmap.
:::

---

## 4. Weather Base Rates, 3-Track Heatmap, 2h Efficacy & 24h Clock

### 7 Weather Factors vs. True Base Rate (Risk Ratio ×)
A classic pitfall in weather tracking is **base-rate neglect**: if 40% of your attacks happen during rain, yet it rained during 40% of all hours in November, your true risk ratio is `1.0×` (pure chance).

Headache Diary therefore normalizes **7 weather factors** against the actual hourly weather distribution across your selected range:
1. **3-Hour Pressure Drop** (`≤ −1 hPa`)
2. **24-Hour Pressure Swing**
3. **Low Pressure** (`≤ 1005 hPa`)
4. **High Pressure** (`≥ 1020 hPa`)
5. **24-Hour Temperature Swing**
6. **High Humidity** (`≥ 80%`)
7. **Precipitation / Thunderstorm**

Factors reaching a **Risk Ratio ≥ 1.8×** (with at least 5 episodes) are highlighted as statistically notable patterns.

### Weather Lead Time (1–3 days) & Hit Rate
Some people sense a weather change **1–3 days in advance** — the attack begins before the front arrives. This card checks that with two complementary figures:
- **Lead-time risk:** share of your attacks followed by a weather change within 1–3 days (a combination of **pressure, temperature, and rain** changes), compared with the base rate across the period (a `×` factor) — including a **day 1 / 2 / 3** breakdown.
- **Hit rate:** in how many weather changes an attack had started 1–3 days **beforehand** ("how often the forecast was correct").

### 3-Track Pattern Heatmap & 2D Matrix (Altitude × Pressure)
Aligns **pain intensity**, **barometric pressure / drops**, and **altitude** synchronously in three stacked tracks (or toggleable as a 2D cross-table), flagging coincidences where a pressure drop aligns with headache onset.

### 2-Hour Medication & Cannabis/CBD Efficacy (IHS Endpoint)
Evaluates every acute medication as well as **Medical Cannabis (THC/CBD)** and **CBD oil** by comparing pain at intake against a follow-up reading 20 minutes to 2.5 hours later:
- **Average NRS Reduction** (mean pain drop),
- **Relief Rate** (share achieving meaningful improvement),
- **2-Hour Pain Freedom** (share reaching NRS 0 within ~2 hours).

### 24-Hour Circadian Clock & 24h Trigger Follow-Up
- **Circadian Clock:** Breaks down attack onset across Night, Morning, Afternoon, and Evening (revealing early-morning migraine or circadian cluster clustering).
- **Trigger Follow-Up (0–24h):** Shows how often an attack followed within 24 hours of a logged trigger or dietary item.

:::{figure} ../_static/screenshots/08-analytics-correlations.png
:alt: Weather base-rate risk ratios, 3-track pattern heatmap, 2h efficacy, and 24h circadian clock
:class: doc-screenshot
:width: 100%

Weather base rates (Risk Ratio ×), 3-track pattern heatmap, 2-hour medication & cannabis efficacy, and 24-hour circadian distribution.
:::

---

## 5. Altitude Profile, Geo-Heatmap & DMKG Monthly Table

### Altitude Profile (Line vs. Scatter)
Switchable between **Altitude Profile Line** (ascending elevation in green overlaid with mean & max NRS in orange/red) and **Individual Points (Scatter)**. Your chosen mode persists in your profile.

:::{note}
**Correlation Is Not Causation:**
Without 24/7 location logs for every pain-free day, the altitude chart is descriptive rather than causal proof. True *High-Altitude Headache* under ICHD-3 typically occurs only above **2,500 m (8,200 ft)**; at lower elevations, confounding factors such as exertion, dehydration, cold air, foehn winds, or pressure shifts often play a role.
:::

### Geo-Heatmap (OpenStreetMap)
Plots saved GPS coordinates of episodes as color-coded circles on OpenStreetMap (**circle size = frequency**, **color = average NRS**). Only anonymous coordinates are sent for map tiles and weather lookups — never patient names or health records.

### DMKG Monthly Table & Complete Episode List
For multi-month ranges, a calendar-month **DMKG Summary Table** lists headache days, **Migraine Days (MMD)**, **normal days**, acute medication days with MOH status, and avg/max NRS — followed by the complete episode log for the selected period.

:::{figure} ../_static/screenshots/09-analytics-altitude-geo.png
:alt: Altitude profile, OpenStreetMap geo-heatmap, and DMKG monthly summary table
:class: doc-screenshot
:width: 100%

Altitude distribution (line profile / scatter), OpenStreetMap geo-heatmap, and calendar-month DMKG summary table.
:::
