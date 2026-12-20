# Acute Logging (“Now”)

The **Now** (*Jetzt*) view is your cockpit during an active headache. It is engineered so that even when pain is severe, a few effortless taps capture complete clinical context — while timestamp, GPS, altitude, weather, and barometric pressure happen automatically.

:::{figure} ../_static/screenshots/02-now-quicklog.png
:alt: Quick logging in the Now view
:class: doc-screenshot
:width: 100%

The **Now** view: current weather & Mean Sea Level Pressure (MSLP), Aimovig reminder card, 1-tap headache type selector, start button, and interactive head diagram.
:::

:::{note}
**Three operating levels (Simple · Advanced · Pro):** The **Simple · Advanced · Pro** switcher at the top controls how much detail the capture shows — with no data loss: all levels use the same fields and endpoints.
- **Simple:** guided assistant (start order: type → location & intensity → type-adaptive details → well-being → note → influences) — ideal on mobile, where screen space is tight.
- **Advanced:** compact core fields in a single view.
- **Pro:** full detail view including the note field, the ICHD-3 symptom catalogue, and the option to save standalone context entries without a headache.
:::

---

## 1. Live Weather, Location & Pressure Bar (Top)

Across the top of the screen, the app displays real-time meteorological data from **Open-Meteo** based on your GPS location or Default Location:

- **Weather Condition & Temperature:** Sunny, partly cloudy, cloudy, fog, rain, snow, or thunderstorm (mapped from WMO weather codes) alongside current temperature.
- **Mean Sea Level Pressure (MSLP in hPa):** Reduced to sea level so readings remain comparable regardless of your hometown’s elevation:
  - **High Pressure:** `≥ 1020 hPa` (blue)
  - **Normal Pressure:** `1006–1019 hPa`
  - **Low Pressure:** `≤ 1005 hPa` (yellow/amber)
- **3-Hour Trend (`Δ hPa`):** Barometric change over the past 3 hours:
  - `≤ −3 hPa` = falling sharply · `≤ −1 hPa` = falling · `−1 to +1 hPa` = stable · `≥ +1 hPa` = rising · `≥ +3 hPa` = rising sharply.

The moment you tap **Start Headache** (*Kopfschmerz starten*), these values — together with humidity, precipitation, GPS coordinates, and **altitude above sea level** — are saved automatically for the episode’s onset.

---

## 2. 1-Tap Headache Type Selection (ICHD-3)

Before starting — or at any time during a running episode — choose the **headache type** with a single tap:

| Type | Color | Typical Clinical Features (ICHD-3) |
| :--- | :--- | :--- |
| **Headache** (*Kopfschmerz*) | Orange | Ordinary / tension-type headache (often bilateral, pressing/dull, mild to moderate) |
| **Migraine** (*Migräne*) | Fuchsia | Migraine without aura (often unilateral, pulsating, photo-/phonophobia, nausea, aggravated by routine activity) |
| **Migraine + Aura** (*Migräne + Aura*) | Purple | Migraine preceded or accompanied by visual, sensory, or speech aura |
| **Cluster** | Red | Strictly unilateral, excruciating orbital/periorbital pain often accompanied by tearing/red eye, nasal congestion, or restlessness |

:::{important}
**Why choosing the type matters:**
Separating headache types lets Analytics, AI, and the A4 PDF compute **Monthly Migraine Days (MMD)** separately from tension headache days — essential for neurology visits and evaluating preventive therapies like Aimovig.
:::

---

## 3. Interactive Head Diagram & Per-Region Sliders

The interactive head map lets you record **exactly where** it hurts and **how intensely** in each zone.

### Front & Back Mirror Orientation (R / L)
The head is always drawn **from an outside observer’s perspective** (as a doctor looking at you):
- **Front View (Face):** **R** (your right side) is on the **left** side of the graphic; **L** (your left side) is on the **right** side — just like looking at someone face-to-face.
- **Back View (Occiput):** **L** is on the left and **R** is on the right.

### 13 Anatomical Regions & Floating Level Slider
Available zones include front **Crown/Top, Forehead, Left Temple, Right Temple, Behind Left Eye, Behind Right Eye, Midface/Sinus, Jaw** and back **Crown/Top, Left Occiput, Right Occiput, Suboccipital/Skull Base, Occiput, Neck**.

1. **Tap any region:** A floating **Level Slider (0–10)** pops up right next to that zone.
2. **Independent intensities:** Assign different pain levels to different areas (e.g., *Right Temple = 8*, *Neck = 4*). Each selected zone lights up live in its NRS color and displays its score directly on the head.
3. **Remove a region:** Drag its slider back to **0** (or tap remove) to clear that area.
4. **“Whole Head (diffuse)”** (*Ganzer Kopf (diffus)*): For bilateral, diffuse pain, one tap marks all 7 core cranial zones (crown, forehead, both temples, left/right occiput, and skull base) simultaneously.

:::{figure} ../_static/screenshots/03-now-head-slider.png
:alt: Interactive head diagram with floating per-region level slider
:class: doc-screenshot
:width: 100%

Clicking any head region opens a floating NRS slider (0–10). The overall pain slider automatically syncs to at least the highest selected region.
:::

---

## 4. Validated Pain Scale (NRS 0–10)

Headache Diary uses the **Numerical Rating Scale (NRS 0–10)** endorsed by **DGN** and **DMKG**:

| NRS | Meaning | Color | Clinical Interpretation |
| :---: | :--- | :--- | :--- |
| **0** | No pain | Green | Pain-free (saved automatically on Stop) |
| **1–2** | Very mild / Mild | Light green | Noticeable, minimal disruption |
| **3–4** | Mild–Moderate / Moderate | Yellow | Clearly present, daily routine usually still possible |
| **5–6** | Moderate–Strong | Amber–Orange | Clearly impairing focus and activity |
| **7–8** | Severe / Very severe | Orange-red–Red | Major impairment, rest often required |
| **9–10** | Extreme / Worst imaginable pain | Dark red | Maximum pain intensity |

Raising a region slider automatically lifts the **Overall Pain Slider** to at least that region’s score; when exactly one region is active, both sliders stay in sync.

---

## 5. Lifecycle of an Acute Attack (Start → Readings → Stop)

```mermaid
stateDiagram-v2
    [*] --> Ready: Pain-Free
    Ready --> Active: Start – Simple: guided assistant · Advanced/Pro: 1-tap (NRS >= 1)
    state Active {
        [*] --> Captured: Auto-GPS + Altitude + Weather/MSLP
        Captured --> Intermediate: Save New Reading (e.g., at 2h)
        Intermediate --> Intermediate: Pain shifts or eases
    }
    Active --> Finished: End – "End simply" or "End + details"
    Finished --> [*]: Final NRS 0 Reading + End Weather Saved
```

### Managing an Ongoing Attack
While an episode is running, an **orange live banner** appears at the top showing elapsed duration, your chronological reading chain (e.g., `10:15 (7) → 12:15 (2)`), and logged medications/reliefs:

- **Save New Reading** (*Neuen Messpunkt speichern*): Appends a timestamped intermediate reading without overwriting earlier points.
  - **Clinical Gold Standard (IHS 2-Hour Endpoint):** Save a new reading **1–2 hours** after taking an acute medication or Medical Cannabis/CBD! That single tap powers the automated 2-hour efficacy analysis in Analytics.
- **Two ways to end:** **“End simply”** only asks for the final intensity (NRS 0 = pain-free) – done in a single step. **“End + details”** additionally asks what helped or ended the attack (medication, distraction, rest, sleep, cold/warm …) and then confirms. Either way, a final **NRS 0 (pain-free)** reading is appended automatically and the weather at resolution is stored.

---

## 6. Acute Meds, Prophylaxis, Cannabis/CBD & Reliefs

Tag chips are **automatically sorted by frequency** (your most-used items always sit right at the front) and color-coded by clinical role:

| Category | Color | Examples & Default Dosages | Counts for MOH? |
| :--- | :--- | :--- | :---: |
| **Acute Medication** | Blue | Ibuprofen (400 mg), Paracetamol (1000 mg), Aspirin/ASS (1000 mg), Naproxen (500 mg), Metamizol (500 mg), Sumatriptan (50 mg), Naratriptan (2.5 mg), Rizatriptan (10 mg), Combo Analgesics, MCP (10 mg) | **Yes** *(except MCP / Rimegepant)* |
| **Prophylaxis & Supplements** | Teal | Magnesium (400 mg), Vitamin B2 / Riboflavin (400 mg), Coenzyme Q10 (300 mg) | **No** |
| **Reliefs & Measures** | Green | **Medical Cannabis (THC/CBD)** *(5 mg / 2 puffs)*, **CBD Oil** *(20 mg)*, Lying down/Rest, Dark room, Cold pack, Peppermint oil 10%, Hydration, Coffee/Espresso, Fresh air, Neck stretch | **No** *(included in 2h efficacy!)* |
| **Nutrition & Drinks** | Purple | Alcohol, Caffeine withdrawal, Low fluid intake, Skipped meal, Chocolate/Sweets, Cheese/Histamine | **No** |
| **Sleep & Potential Triggers** | Purple | Poor sleep, Short sleep, Stress, Let-down after stress, Menstruation/Cycle, Long screen time, Neck tension, Weather change, Bright/flickering light | **No** |

- **Inline Dosage:** Selecting any medication, supplement, or dosable relief (including *Medical Cannabis (THC/CBD)* and *CBD Oil*) reveals an inline dosage input right on the chip (e.g., `600 mg` or `3 puffs / 10 mg`).
- **“+ New” (`+ Neu`):** Need a custom drug, specific cannabis strain, or personal trigger? Tap **+ Neu** inside the category to create and select it immediately.

---

## 7. Associated Symptoms (ICHD-3) & Red Flags (SNOOP10)

Optional 1-tap symptom chips and **Daily Impairment** (*Normal routine* · *Impaired* · *Bed rest / Unable to work*) enrich your record for clinical review:

- **Pain Quality:** Pulsating/throbbing, pressing/dull, stabbing/boring, electric-shock-like.
- **Migraine Associated Symptoms:** Nausea, vomiting, photophobia (light sensitivity), phonophobia (sound sensitivity), osmophobia (smell sensitivity), worse with physical activity, neck stiffness, fatigue.
- **Aura:** Visual aura (scintillating scotoma/flickering), sensory, speech, motor, brainstem, and retinal aura.
- **Autonomic / Cluster Symptoms:** Tearing/red eye, nasal congestion/runny nose, restlessness, eyelid swelling, facial sweating/flushing, ear fullness, miosis/ptosis.
- **Well-being (physical & emotional):** Stress, exhaustion, poor sleep, well rested, relaxed, hunger, dehydration, low mood, long screen time, physical exertion.

The symptom groups typical for the selected **headache type** are shown and highlighted first (ICHD-3) — all groups nevertheless remain selectable at all times.

:::{tip}
**Prodrome vs. Trigger:**
Food cravings (such as chocolate), yawning, fatigue, or neck stiffness often begin hours *before* head pain starts. Neurologically, these are frequently early **prodromal symptoms** of an attack already underway — not necessarily the trigger that caused it!
:::

:::{warning}
**Emergency Red Flags (SNOOP10):**
Seek immediate emergency medical care (call **112 / 911**) if you experience:
- **Sudden thunderclap headache** reaching peak intensity in under 1 minute,
- **Fever, neck stiffness**, or rash,
- **Neurological deficits** (weakness/paralysis, numbness, slurred speech, double vision, persistent vision loss, confusion, or altered consciousness),
- **Headache following head trauma or a fall**,
- **New-onset or dramatically changed headache after age 50**,
- **Attacks lasting > 72 hours** (*status migrainosus*) or rapidly worsening over days/weeks.
:::
