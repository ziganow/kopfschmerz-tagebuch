# Diary & History

The second tab holds your complete chronological record of episodes and standalone context logs. You can work either in the **Classic List** or in the structured **Diary Mode**.

---

## 1. Switching Between Classic List and Diary Mode

Go to **More → History / Diary View** (*Mehr → Ansicht für Verlauf / Tagebuch*) and pick:

- **Classic (List)** *(default)*: Compact chronological cards displaying each episode’s reading chain, affected head regions, weather/MSLP, medications, and standalone logs.
- **Diary (Calendar)**: Transforms the tab into a calm digital headache diary with **five switchable views**: **Day · Week · Month · Year · List**. Your last active sub-view is saved automatically in your profile.

---

## 2. The Four Calendar Views

### Month View (DMKG Calendar)
Modeled after clinical neurology calendars (DMKG):

- Each day tile color-codes its episodes (type, peak NRS, duration), logged prophylaxis injections, and standalone notes/triggers.
- The **Monthly Summary Bar** shows total headache days (split into Migraine vs. Normal), acute medication days with MOH threshold check, and average/max NRS.
- **Single-click a day** to open its Day Calendar; **double-click** to log an entry directly on that date.

:::{figure} ../_static/screenshots/04-diary-month.png
:alt: DMKG Month Calendar in Diary Mode
:class: doc-screenshot
:width: 100%

Month view in Diary Mode showing color-coded episodes, prophylaxis markers, and a compact monthly summary.
:::

### 2-Column 30-Minute Day Calendar
Designed to show your entire day at a glance without excessive scrolling:

- **Left Column:** `06:00 – 14:30`
- **Right Column:** `15:00 – 23:30`
- **“24h” Toggle:** Expands the schedule to `00:00 – 23:30` whenever needed (ideal for nocturnal migraine or cluster attacks).
- **Visual Grid:** Bold rules mark full hours; subtle lines mark 30-minute slots. Episodes appear as color-coded blocks spanning their actual duration with all intermediate readings.

:::{figure} ../_static/screenshots/05-diary-day.png
:alt: 2-Column 30-Minute Day Calendar
:class: doc-screenshot
:width: 100%

The 2-Column Day Calendar (06:00–14:30 left, 15:00–23:30 right) with 30-minute intervals and instant double-click entry.
:::

### Book-Style Week View (Double-Page Spread)
Just like an open paper planner, **Monday through Wednesday** sit on the left page while **Thursday through Sunday** sit equally sized on the right. Double-click any day (or tap *New*) to add an entry directly on that date.

### 12-Month Year Overview
Displays all 12 calendar months side by side with color-coded pain dots plus a full-year summary (headache days, migraine days, acute medication days, avg/max NRS) — making seasonal trends immediately visible:
- **Click a month title** to jump into that Month Calendar.
- **Click any day** to open its 2-Column Day Calendar.

---

## 3. Smart 3-Step Progressive Entry Dialog (Double-Click)

Double-clicking any free 30-minute slot in Day, Week, or Month view (on iPhone: single tap → **“+ Log”**) opens the calm **3-Step Progressive Assistant**:

1. **Step 1 — Type, Time & Intensity:**
   Pick the headache type (Headache, Migraine, Migraine + Aura, Cluster), start/end time (pre-filled from the 30-minute slot you clicked), and overall NRS score.
2. **Step 2 — Where on the Head?**
   Tap the affected zones on the interactive head diagram and fine-tune per-region intensities if desired.
3. **Step 3 — Context-Aware Symptoms, Meds & Triggers:**
   Presents the most relevant symptoms for your chosen type alongside your most frequent acute meds, reliefs (including Cannabis/CBD), and triggers.

:::{tip}
**Save at Any Step:**
You never have to click through all three screens — you can save immediately after **Step 1** or **Step 2** whenever you want to keep things quick.
:::

**Double-clicking an existing entry** (or clicking the pencil icon in List view) opens the full editor where you can adjust times, add intermediate readings (crucial for 2-hour drug efficacy!), edit head regions, or add notes.

---

## 4. Retroactive Entries, Historical Weather Backfill & GPS Protection

Forgot to log an attack? Use **“+ Log Past Attack”** (*+ Attacke nachtragen*) or double-click any past date:

- **Historical Weather Backfill:** The server automatically queries the Open-Meteo historical archive for the episode’s start and end times, filling in temperature, weather condition, and MSLP barometric pressure.
- **Historical GPS Protection on Edit:** When you later edit an episode from home that originally occurred elsewhere (e.g., during a mountain hike or trip), its original **GPS location and altitude remain protected**. Your current location only overwrites it if you explicitly check the opt-in checkbox.

---

## 5. Standalone Prospective Trigger & Prophylaxis Logs

You can also log events **without any headache present** — for example poor sleep, alcohol, heavy stress, or daily Magnesium intake:

- Standalone logs appear in the Diary, on the Analytics Timeline, and in the A4 Doctor PDF.
- **Fighting Recall Bias:** Logging potential triggers *prospectively* — including on days that stay **pain-free** — gives the 24-hour trigger follow-up analysis realistic rates instead of distorted hindsight!
