# Long-Term Prophylaxis (Aimovig & Co.) & Cannabis/CBD

Effective migraine and headache care often goes far beyond acute rescue medication. This chapter explains how to track **long-term preventives** (especially monthly **CGRP monoclonal antibody injections** such as **Aimovig**) alongside **Medical Cannabis (THC/CBD)** and **CBD oil** — cleanly analyzed with zero false MOH alerts.

---

## 1. Setting Up a Long-Term Prophylaxis Plan

Open **More → Long-Term Prophylaxis & Anti-Migraine Injections** (*Mehr → Langzeit-Prophylaxe*) and click **“+ New Therapy”**. One-tap presets are ready out of the box:

| Preset | Category | Default Dosage | Interval |
| :--- | :--- | :--- | :--- |
| **Aimovig (Erenumab)** | CGRP Injection | `70 mg` or `140 mg` | every 28 days (monthly) |
| **Ajovy (Fremanezumab)** | CGRP Injection | `225 mg` | monthly (30 days) |
| **Emgality (Galcanezumab)** | CGRP Injection | `120 mg` | monthly (30 days) |
| **Vyepti (Eptinezumab)** | Infusion | `100 mg` | every 12 weeks (84 days) |
| **Botulinum Toxin A (Botox)** | Botox | `155–195 U` | every 12 weeks (84 days) |
| **Metoprolol / Propranolol** | Daily Oral | `50 mg` | daily |
| **Topiramate** | Daily Oral | `50 mg` | daily |
| **Amitriptyline** | Daily Oral | `25 mg` | daily (evening) |
| **Magnesium (Prophylaxis)** | Supplement | `400 mg` | daily |
| **Medical Cannabis (THC/CBD Extract)** | Daily Oral | `5 mg THC / 5 mg CBD` | daily / as prescribed |
| **CBD Oil (Prophylaxis)** | Supplement | `25 mg` | daily |

Customize the start date, dosage, interval, and notes freely, and choose whether to log the initial dose right away. When a therapy ends, mark it as **ended/paused** with an end date so its historical effectiveness stays intact.

:::{figure} ../_static/screenshots/10-settings-prophylaxis.png
:alt: Long-term prophylaxis management for Aimovig and other preventives in Settings
:class: doc-screenshot
:width: 100%

Managing long-term prophylaxis under **More**: active Aimovig therapy, one-tap presets for CGRP injections/Botox/oral/Cannabis, dose log, and due-date countdown.
:::

---

## 2. 1-Tap Injection Logging & Site Rotation

Once an active interval prophylaxis (such as **Aimovig every 28 days**) is configured, a compact **Prophylaxis Reminder Card** automatically appears at the top of the **Now** view:

- **Due-Date Countdown:** Shows how many days remain until your next scheduled injection (and highlights due/overdue doses clearly).
- **1-Tap “Log Injection”:** Opens a quick logger pre-filled with current date/time, standard dosage, and **automatic injection-site rotation**:
  - *Left Thigh* → *Right Thigh* → *Left Abdomen* → *Right Abdomen* → *Left Upper Arm* → *Right Upper Arm*.
  - Rotating sites helps protect skin tissue and reduce local injection reactions.

Every logged dose automatically appears as a prominent **teal/emerald syringe marker** on the Analytics Timeline, Month Calendar, and A4 Vector PDF.

---

## 3. 50% Responder Check & Wearing-Off Detection

In **Analytics** (and prominently on Page 1 of the A4 Doctor PDF), Headache Diary evaluates your prophylaxis against **DGN / DMKG clinical criteria**:

### Before-vs.-During Comparison (50% Responder Goal)
- Compares up to **90 days before therapy start** (minimum 21 observed days) against your course **during therapy** (minimum 21 observed days; responder badge unlocked from 28 days).
- Computes **Monthly Migraine Days per 30 days (MMD/30d)** and **total headache days per 30 days**, along with percentage reduction.
- **50% Responder Check:** If your MMD/30d drops by **at least 50%**, the app highlights **50% Responder** — the core benchmark used by neurologists and guidelines to confirm preventive efficacy.

### Automatic Wearing-Off Detection (Week 4)
Many patients on 28-day CGRP injections notice attacks clustering again in the final days before the next shot (**wearing-off effect**).

```mermaid
flowchart LR
    I1["Day 0: Aimovig Injection"] --> P1["Weeks 1–3: Early Cycle Phase (Days 1–21)"]
    P1 --> P2["Week 4: Late Phase (Last 7 Days Before Next Shot)"]
    P2 --> C{"Late / Early Ratio >= 1.45 and >= 3 Attacks?"}
    C -- "Yes (from 2 cycles)" --> W1["Wearing-Off Flag (Discuss 70 -> 140 mg Dose or Interval with Neurologist)"]
    C -- "No" --> W2["Stable Cycle Without Relevant End-of-Dose Drop"]
    W1 --> I2["Day 28: Next Injection"]
    W2 --> I2
```

- Starting from **2 evaluable injection cycles**, the app compares your weekly attack rate during the **early phase** (for 28-day intervals: days 1–21) against the **final 7 days** before the next dose (dynamically ~25% of the interval, clamped to 5–7 days).
- If attacks occur at least **1.45× more frequently** in the late phase (with at least 3 late-phase attacks), a clear **Wearing-Off Notice** is surfaced — giving you objective evidence to discuss a dose adjustment (e.g., Aimovig `70 mg → 140 mg`) or alternative schedule with your neurologist.

---

## 4. Medical Cannabis (THC/CBD) & CBD Oil

Cannabinoids are an important option for many chronic pain and migraine patients — either as physician-prescribed **daily prophylaxis** or as **acute relief**. Headache Diary handles both cleanly:

### Two Ways to Track
1. **Acute Relief (“Now” → Reliefs & Measures):**
   - **Medical Cannabis (THC/CBD)** *(default dosage: `5 mg / 2 puffs`, inline editable)*
   - **CBD Oil** *(default dosage: `20 mg`, inline editable)*
   - By logging an **intermediate reading 1–2 hours later**, every use automatically enters the **2-hour pain-reduction analysis** (IHS 2h endpoint: average NRS reduction, relief rate, and 2h pain freedom) — side by side with Ibuprofen or Sumatriptan!
2. **Scheduled Long-Term Prophylaxis (“More” → Long-Term Prophylaxis):**
   - Use the **Medical Cannabis (THC/CBD Extract)** or **CBD Oil (Prophylaxis)** presets to monitor long-term MMD/30d changes over months.

### No False NSAID-MOH Counting — Plus THC Rebound Awareness
Under **ICHD-3 8.2**, neither long-term preventives nor cannabinoids (THC, CBD, Dronabinol, Nabiximols/Sativex) are counted toward classic **NSAID/triptan acute medication days** (the 10-/15-day MOH rule). Your MOH gauge stays clinically clean.

:::{warning}
**Neurological Note on THC Tolerance & Rebound:**
Even though Cannabis/CBD is not counted as NSAID/triptan MOH, observational neurology studies suggest that very frequent or daily **THC-containing cannabis** use may itself contribute to tolerance or **rebound headaches** in some migraine patients. Review dosage, THC:CBD ratio, and frequency regularly with your prescribing physician — and observe local driving regulations regarding THC.
:::
