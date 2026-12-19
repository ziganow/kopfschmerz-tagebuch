# Langzeit-Prophylaxe (Aimovig & Co.) & Cannabis/CBD

Eine wirksame Migräne- oder Kopfschmerztherapie besteht oft nicht nur aus Akutmedikamenten. Dieses Kapitel zeigt dir, wie du **Langzeit-Prophylaxen** (insbesondere moderne **CGRP-Antikörper-Spritzen** wie **Aimovig**) und **medizinisches Cannabis / CBD-Öl** sauber dokumentierst und objektiv auswertest — ganz ohne verfälschte MOH-Warnungen.

---

## 1. Langzeit-Prophylaxe einrichten

Öffne **Mehr → Langzeit-Prophylaxe & Anti-Migräne-Spritzen** und tippe auf **„+ Neue Therapie“**. Mit einem Klick stehen bewährte **Vorlagen** bereit:

| Vorlage | Kategorie | Standard-Dosis | Intervall |
| :--- | :--- | :--- | :--- |
| **Aimovig (Erenumab)** | CGRP-Spritze | `70 mg` oder `140 mg` | alle 28 Tage (monatlich) |
| **Ajovy (Fremanezumab)** | CGRP-Spritze | `225 mg` | monatlich (30 Tage) |
| **Emgality (Galcanezumab)** | CGRP-Spritze | `120 mg` | monatlich (30 Tage) |
| **Vyepti (Eptinezumab)** | Infusion | `100 mg` | alle 12 Wochen (84 Tage) |
| **Botulinumtoxin A (Botox)** | Botox | `155–195 E` | alle 12 Wochen (84 Tage) |
| **Metoprolol / Propranolol** | Tägliche Tablette | `50 mg` | täglich |
| **Topiramat** | Tägliche Tablette | `50 mg` | täglich |
| **Amitriptylin** | Tägliche Tablette | `25 mg` | täglich (abends) |
| **Magnesium (Prophylaxe)** | Supplement | `400 mg` | täglich |
| **Medizinisches Cannabis (THC/CBD-Extrakt)** | Tägliche Prophylaxe | `5 mg THC / 5 mg CBD` | täglich / nach Plan |
| **CBD-Öl (Prophylaxe)** | Supplement | `25 mg` | täglich |

Du kannst Startdatum, Dosierung, Intervall und Notizen frei anpassen und direkt wählen, ob die erste Dosis gleich mitgeloggt werden soll. Beendete Therapien lassen sich sauber **pausieren / beenden** (mit Enddatum), sodass die historische Auswertung erhalten bleibt.

:::{figure} ../_static/screenshots/10-settings-prophylaxis.png
:alt: Verwaltung von Langzeit-Prophylaxen wie Aimovig in den Einstellungen
:class: doc-screenshot
:width: 100%

Verwaltung der Langzeit-Prophylaxe unter **Mehr**: Aktive Aimovig-Therapie, Vorlagen für CGRP-Spritzen/Botox/Tabletten/Cannabis, Injektionsverlauf und Fälligkeits-Countdown.
:::

---

## 2. 1-Tipp-Spritzen-Logging & Injektionsstellen-Rotation

Sobald eine aktive Intervall-Prophylaxe (wie **Aimovig alle 28 Tage**) angelegt ist, erscheint automatisch ganz oben in der Ansicht **Jetzt** eine kompakte **Prophylaxe-Erinnerungskarte**:

- **Fälligkeits-Countdown:** Zeigt dir an, in wie vielen Tagen die nächste Spritze fällig ist (oder hebt eine fällige/überfällige Gabe farblich hervor).
- **1-Tipp „Spritze eintragen“:** Öffnet den schnellen Dosis-Logger mit aktuellem Datum/Uhrzeit, Standard-Dosis und **automatischer Rotation der Injektionsstelle**:
  - *Oberschenkel links* → *Oberschenkel rechts* → *Bauch links* → *Bauch rechts* → *Oberarm links* → *Oberarm rechts*.
  - Das schont das Gewebe und hilft, lokale Hautreaktionen zu vermeiden.

Jede geloggte Gabe erscheint automatisch als markanter **türkiser/smaragdgrüner Spritzen-Marker** im Zeitstrahl, im Monatskalender und im A4-Vektor-PDF.

---

## 3. 50-%-Responder-Prüfung & Wearing-Off-Erkennung

In der **Auswertung** (und prominent auf Seite 1 des A4-Arzt-PDFs) analysiert das Kopfschmerztagebuch deine Prophylaxe nach **DGN-/DMKG-Kriterien**:

### Vorher-vs.-Unter-Therapie-Vergleich (50-%-Responder)
- Die App vergleicht bis zu **90 Tage vor Startdatum** (ab mind. 21 dokumentierten Tagen) mit dem Zeitraum **unter Therapie** (ab mind. 21 Tagen; Responder-Status ab 28 Tagen).
- Berechnet werden **Migränetage pro 30 Tage (MMD/30d)** und **gesamte Kopfschmerztage pro 30 Tage** sowie die prozentuale Reduktion.
- **50-%-Responder-Ziel:** Sinken deine MMD/30d um **mindestens 50 %**, wird dies klar als **50-%-Responder** hervorgehoben — das zentrale Kriterium deutscher Krankenkassen und Leitlinien zur Fortführung von CGRP-Antikörpern (z. B. nach 3 Monaten).

### Automatische Wearing-Off-Erkennung (Woche 4)
Viele Patient:innen berichten bei 28-Tage-Spritzen über ein Nachlassen der Wirkung in den letzten Tagen vor der nächsten Injektion (**Wearing-Off-Effekt**).

```mermaid
flowchart LR
    I1["Tag 0: Aimovig-Injektion"] --> P1["Woche 1–3: Frühe Zyklusphase (Tage 1–21)"]
    P1 --> P2["Woche 4: Späte Phase (letzte 7 Tage vor nächster Spritze)"]
    P2 --> C{"Ratio Spät / Früh >= 1,45 und >= 3 Attacken?"}
    C -- "Ja (ab 2 Zyklen)" --> W1["Hinweis auf Wearing-Off (mit Ärzt:in Dosis 70 -> 140 mg oder Intervall besprechen)"]
    C -- "Nein" --> W2["Stabiler Zyklus ohne relevanten Wirkungsabfall"]
    W1 --> I2["Tag 28: Nächste Injektion"]
    W2 --> I2
```

- Ab **2 auswertbaren Injektionszyklen** vergleicht die App automatisch deine Attackenrate pro Woche in der **frühen Zyklusphase** (bei 28 Tagen: Tage 1–21) mit den **letzten 7 Tagen** vor der nächsten Gabe (bei kürzeren/längeren Intervallen dynamisch ~25 %, zwischen 5 und 7 Tagen).
- Treten in der späten Phase mindestens **1,45× mehr Attacken pro Woche** auf (bei mindestens 3 Spätphasen-Attacken), erscheint ein deutlicher **Wearing-Off-Hinweis** — eine objektive Gesprächsgrundlage, z. B. für die Frage nach einer Dosisanpassung (Aimovig `70 mg → 140 mg`) oder einem Präparatewechsel.

---

## 4. Medizinisches Cannabis (THC/CBD) & CBD-Öl

Cannabinoide spielen für viele chronische Schmerz- und Migränepatient:innen eine wichtige Rolle — entweder als ärztlich verordnete **Dauertherapie** oder als **Bedarfs-Hilfe** im akuten Anfall. Das Kopfschmerztagebuch behandelt beides klinisch sauber:

### Zwei Wege der Dokumentation
1. **Im Akutfall (Tab „Jetzt“ → Weitere Hilfen & Maßnahmen):**
   - **Medizinisches Cannabis (THC/CBD)** *(Standard-Dosis: `5 mg / 2 Züge`, frei anpassbar)*
   - **CBD-Öl** *(Standard-Dosis: `20 mg`, frei anpassbar)*
   - Durch einen **Zwischen-Messpunkt 1–2 Stunden später** fließt jede Anwendung automatisch in die **2h-Schmerzreduktions-Analyse** (IHS-2h-Endpunkt: Ø NRS-Senkung, Linderungsrate und 2h-Schmerzfreiheit) ein — direkt vergleichbar mit Ibuprofen oder Sumatriptan!
2. **Als regelmäßige Langzeit-Prophylaxe (Tab „Mehr“ → Langzeit-Prophylaxe):**
   - Nutze die Vorlagen **Medizinisches Cannabis (THC/CBD-Extrakt)** oder **CBD-Öl (Prophylaxe)**, um Startdatum, Dosierung und den langfristigen Effekt auf deine MMD/30 Tage zu verfolgen.

### Keine falsche NSAR-MOH-Zählung — aber achtsam bei THC
Nach **ICHD-3 8.2** werden weder Langzeit-Prophylaxen noch Cannabinoide (THC, CBD, Dronabinol, Nabiximols/Sativex) zu den klassischen **NSAR-/Triptan-Akutmedikationstagen** (10-/15-Tage-MOH-Regel) addiert. Deine MOH-Warnung bleibt also unverfälscht.

:::{warning}
**Neurologischer Hinweis zu THC-Gewöhnung & Rebound:**
Auch wenn Cannabis/CBD technisch nicht als NSAR-/Triptan-MOH gezählt wird, weisen neurologische Beobachtungsstudien darauf hin, dass sehr häufiger oder täglicher Konsum von **THC-haltigem Cannabis** bei manchen Migränepatient:innen selbst zu Toleranzentwicklung oder einem **Rebound-Kopfschmerz** (erhöhte Kopfschmerzhäufigkeit) beitragen kann. Besprich Dosis, THC/CBD-Verhältnis und Einnahmehäufigkeit regelmäßig mit deiner behandelnden Ärztin oder deinem Arzt — und beachte gesetzliche Vorgaben zur Fahrtüchtigkeit unter THC.
:::
