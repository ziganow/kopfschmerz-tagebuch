# Akute Erfassung („Jetzt“)

Die Ansicht **Jetzt** ist dein Cockpit für den Akutfall. Sie ist so gestaltet, dass du selbst bei starken Schmerzen mit möglichst wenigen Tipps alle medizinisch relevanten Fakten festhältst — und alle technischen Details (Uhrzeit, GPS, Höhe, Wetter, Luftdruck) automatisch passieren.

:::{figure} ../_static/screenshots/02-now-quicklog.png
:alt: Schnell-Erfassung in der Jetzt-Ansicht
:class: doc-screenshot
:width: 100%

Die Ansicht **Jetzt**: Aktuelles Wetter & Meereshöhen-Luftdruck (MSLP), Aimovig-Erinnerungskarte, 1-Tipp-Kopfschmerzart, Start-Button und interaktiver Schädel.
:::

:::{note}
**Drei Bedien-Stufen (Einfach · Erweitert · Profi):** Über den Umschalter **Einfach · Erweitert · Profi** oben wählst du, wie viel Detailtiefe die Erfassung zeigt — ohne Datenverlust: alle Stufen nutzen dieselben Felder und Endpunkte.
- **Einfach:** geführter Assistent (Start-Reihenfolge: Typ → Ort & Stärke → typ-adaptive Zusatzangaben → Befinden → Notiz → Einflüsse) — ideal am Handy, wenig Platz auf dem Schirm.
- **Erweitert:** kompakte Kernfelder in einer einzigen Ansicht.
- **Profi:** volle Detailansicht inkl. Notizfeld, ICHD-3-Symptomkatalog und der Option, reine Begleitinfos ohne Kopfschmerz zu speichern.
:::

---

## 1. Wetter-, Standort- & Luftdruckleiste (oben)

Direkt am oberen Rand zeigt dir die App den aktuellen Wetterkontext von **Open-Meteo** (ermittelt über dein GPS oder deinen hinterlegten Standard-Ort):

- **Wetterlage & Temperatur:** Sonnig, leicht bewölkt, bewölkt, Nebel, Regen, Schnee oder Gewitter (WMO-Wettercodes) plus aktuelle Temperatur.
- **Meereshöhen-Luftdruck (MSLP in hPa):** Auf Meereshöhe reduzierter Luftdruck, damit Werte unabhängig von der Höhenlage deines Wohnorts vergleichbar bleiben:
  - **Hochdruck:** ab `1020 hPa` (blau markiert)
  - **Normaldruck:** `1006–1019 hPa`
  - **Tiefdruck:** bis `1005 hPa` (gelb/amber markiert)
- **3h-Tendenz (`Δ hPa`):** Veränderung des Luftdrucks in den letzten 3 Stunden:
  - `≤ −3 hPa` = stark fallend · `≤ −1 hPa` = fallend · `−1 bis +1 hPa` = stabil · `≥ +1 hPa` = steigend · `≥ +3 hPa` = stark steigend.

Sobald du auf **„Kopfschmerz starten“** tippst, werden diese Werte zusammen mit Luftfeuchtigkeit, Niederschlag, GPS-Koordinaten und **Höhe ü. NN** automatisch am Startzeitpunkt der Episode gesichert.

---

## 2. Kopfschmerzart mit 1 Tipp wählen (ICHD-3)

Vor dem Start — oder jederzeit während einer laufenden Attacke — kannst du die **Kopfschmerzart** per 1-Tipp-Button festlegen:

| Art | Farbe | Typische klinische Merkmale (ICHD-3) |
| :--- | :--- | :--- |
| **Kopfschmerz** | Orange | Normaler / Spannungskopfschmerz (oft beidseitig, drückend/dumpf, leicht bis mäßig) |
| **Migräne** | Fuchsia | Migräne ohne Aura (oft einseitig, pochend/pulsierend, Licht-/Lärmempfindlichkeit, Übelkeit, Verstärkung bei Bewegung) |
| **Migräne + Aura** | Violett | Migräne mit vorangehender oder begleitender Seh-, Sensibilitäts- oder Sprach-Aura |
| **Cluster** | Rot | Streng einseitige, sehr heftige Schmerzattacke um/hinter dem Auge, oft mit tränendem/rotem Auge, verstopfter Nase oder Bewegungsunruhe |

:::{important}
**Warum diese Auswahl so wertvoll ist:**
Durch die klare Trennung berechnet die Auswertung deine **Migränetage (MMD)** separat von normalen Kopfschmerztagen — unverzichtbar für den Neurologen und die Erfolgskontrolle von Prophylaxen wie Aimovig.
:::

---

## 3. Interaktiver Schädel & Schmerzregionen

Mit dem interaktiven Kopf-Diagramm markierst du exakt, **wo** und **wie stark** es schmerzt.

### Blickrichtung verstehen (R / L)
Das Diagramm zeigt den Kopf immer **von außen** (wie ein Arzt gegenüber):
- **Vorderansicht (Gesicht):** **R** (deine rechte Kopfseite) ist **links** im Bild, **L** (deine linke Kopfseite) ist **rechts** im Bild — genau wie im Spiegel gegenüber.
- **Rückansicht (Hinterkopf):** **L** ist links im Bild und **R** ist rechts im Bild.

### 13 anatomische Regionen & schwebender Level-Slider
Zur Verfügung stehen vorn **Scheitel/Oben, Stirn, Schläfe links, Schläfe rechts, Hinter linkem Auge, Hinter rechtem Auge, Mittelgesicht/Wange, Kiefer** sowie hinten **Scheitel/Oben, Hinterkopf links, Hinterkopf rechts, Subokzipital/Schädelbasis, Hinterkopf, Nacken**.

1. **Bereich anklicken:** Direkt neben der angeklickten Zone öffnet sich ein schwebender **Level-Slider (0–10)**.
2. **Stärke je Region festlegen:** Du kannst verschiedene Regionen unterschiedlich bewerten — z. B. *Schläfe rechts = 8* und *Nacken = 4*. Jede aktive Zone färbt sich live entsprechend ihrer NRS-Farbe ein und zeigt die Ziffer direkt am Kopf.
3. **Bereich entfernen:** Schiebe den Regler auf **0** (oder nutze den Entfernen-Button), um die Markierung wieder zu löschen.
4. **„Ganzer Kopf (diffus)“:** Bei beidseitigem, diffusem Schmerz markiert dieser Schnell-Button mit einem einzigen Klick alle 7 Haupt-Schädelregionen (Scheitel, Stirn, beide Schläfen, Hinterkopf links/rechts und Schädelbasis) gleichzeitig.

:::{figure} ../_static/screenshots/03-now-head-slider.png
:alt: Interaktiver Schädel mit schwebendem Level-Slider pro Region
:class: doc-screenshot
:width: 100%

Klick auf eine Kopfregion öffnet den schwebenden Level-Slider (0–10). Der Gesamt-Schmerzslider passt sich automatisch an den höchsten gewählten Bereich an.
:::

---

## 4. Validierte Schmerzskala (NRS 0–10)

Die App nutzt die von **DGN** und **DMKG** empfohlene **Numerische Rating-Skala (NRS 0–10)**:

| NRS | Bedeutung | Farbe | Einordnung |
| :---: | :--- | :--- | :--- |
| **0** | Keine Schmerzen | Grün | Schmerzfrei (Endpunkt beim Stoppen) |
| **1–2** | Sehr leicht / Leicht | Hellgrün | Wahrnehmbar, kaum störend |
| **3–4** | Leicht–Mäßig / Mäßig | Gelb | Spürbar, Alltag meist noch möglich |
| **5–6** | Mittelstark / Mittel–Stark | Amber–Orange | Deutlich beeinträchtigend |
| **7–8** | Stark / Sehr stark | Orangerot–Rot | Starke Einschränkung, oft Rückzug nötig |
| **9–10** | Extrem stark / Stärkste vorstellbare Schmerzen | Dunkelrot | Maximale Schmerzintensität |

Der **Gesamt-Schmerzslider** unter dem Schädel wird beim Hochziehen eines Kopfbereichs automatisch mindestens auf den höchsten gewählten Bereich angehoben; wenn genau eine Region gewählt ist, laufen beide Slider synchron.

---

## 5. Ablauf einer akuten Attacke (Start → Verlauf → Stop)

```mermaid
stateDiagram-v2
    [*] --> Bereit: Schmerzfrei
    Bereit --> Aktiv: Start – Einfach: geführter Assistent · Erweitert/Profi: 1-Tipp (ab NRS 1/10)
    state Aktiv {
        [*] --> Erfasst: Auto-GPS + Höhe + Wetter/MSLP
        Erfasst --> Verlaufspunkt: Neuen Messpunkt speichern (z. B. nach 2h)
        Verlaufspunkt --> Verlaufspunkt: Schmerz wandert oder klingt ab
    }
    Aktiv --> Beendet: Ende – „Einfach beenden“ oder „Beenden + Details“
    Beendet --> [*]: Messpunkt NRS 0 + End-Wetter gesichert
```

### Während einer laufenden Attacke
Sobald eine Episode aktiv ist, erscheint oben ein **oranges Live-Banner** mit der laufenden Dauer, der chronologischen Verlaufskette (z. B. `10:15 (7) → 12:15 (2)`) und den bereits dokumentierten Medikamenten/Hilfen:

- **„Neuen Messpunkt speichern“:** Speichert einen zusätzlichen Zeitpunkt im Verlauf, ohne frühere Punkte zu überschreiben.
  - **Klinischer Goldstandard (IHS 2h-Endpunkt):** Speichere 1 bis 2 Stunden nach Einnahme eines Akutmedikaments oder von medizinischem Cannabis/CBD einen neuen Messpunkt! Nur so kann die Auswertung später exakt berechnen, wie stark jedes Mittel deinen Schmerz nach 2 Stunden senkt.
- **Beenden auf zwei Wegen:** Mit **„Einfach beenden“** gibst du nur die Endstärke an (NRS 0 = schmerzfrei) – erledigt in einem Schritt. **„Beenden + Details“** fragt zusätzlich, was geholfen hat oder die Attacke beendet hat (Medikament, Ablenkung, Ruhe, Schlaf, Kälte/Wärme …) und bestätigt danach. In beiden Fällen wird automatisch ein abschließender Messpunkt auf **NRS 0 (schmerzfrei)** gesetzt und das aktuelle Wetter zum Endzeitpunkt gesichert.

---

## 6. Akutmedikation, Prophylaxe, Cannabis/CBD & Hilfen

Die Tag-Chips sind nach **Häufigkeit sortiert** (deine meistgenutzten Mittel stehen immer ganz vorne) und farblich streng nach ihrer medizinischen Rolle getrennt:

| Kategorie | Farbe | Beispiele & Standard-Dosierungen | Zählt für MOH? |
| :--- | :--- | :--- | :---: |
| **Akutmedikation** | Blau | Ibuprofen (400 mg), Paracetamol (1000 mg), ASS (1000 mg), Naproxen (500 mg), Metamizol (500 mg), Sumatriptan (50 mg), Naratriptan (2,5 mg), Rizatriptan (10 mg), Kombi-Analgetika, MCP (10 mg) | **Ja** *(außer MCP / Rimegepant)* |
| **Prophylaxe & Supplemente** | Türkis | Magnesium (400 mg), Vitamin B2 (400 mg), Coenzym Q10 (300 mg) | **Nein** |
| **Weitere Hilfen & Maßnahmen** | Grün | **Medizinisches Cannabis (THC/CBD)** *(5 mg / 2 Züge)*, **CBD-Öl** *(20 mg)*, Hinlegen/Ruhe, Dunkler Raum, Kühlen/Kühlpad, Pfefferminzöl 10 %, Viel Wasser, Kaffee/Espresso, Frische Luft, Nacken dehnen | **Nein** *(fließt aber in 2h-Wirkung ein!)* |
| **Ernährung & Getränke** | Violett | Alkohol, Koffeinentzug, Wenig getrunken, Mahlzeit ausgelassen, Schokolade, Käse/Histamin | **Nein** |
| **Schlaf & mögliche Auslöser** | Violett | Schlecht geschlafen, Wenig Schlaf, Stress, Stressabfall, Menstruation/Zyklus, Lange Bildschirmzeit, Nackenverspannung, Wetterumschwung, Grelles Licht | **Nein** |

- **Inline-Dosierung:** Sobald du ein Medikament, eine Prophylaxe oder eine dosierbare Hilfe (wie *Medizinisches Cannabis (THC/CBD)* oder *CBD-Öl*) aktivierst, kannst du die konkrete Dosis direkt am Chip anpassen (z. B. `600 mg` oder `3 Züge / 10 mg`).
- **„+ Neu“:** Fehlt dir ein Medikament, eine eigene Cannabis-Sorte oder ein persönlicher Auslöser? Tippe in der jeweiligen Kategorie auf **„+ Neu“** — der Eintrag steht sofort bereit und wird künftig automatisch mitsortiert.

---

## 7. Begleitsymptome (ICHD-3) & Warnzeichen (SNOOP10)

Optional kannst du per 1-Tipp klinische Begleitsymptome und die **Alltagsbeeinträchtigung** (*Alltag möglich* · *Eingeschränkt* · *Bettruhe / AU*) markieren:

- **Schmerzcharakter:** Pulsierend/pochend, drückend/dumpf, stechend/bohrend, elektrisierend.
- **Migräne-Begleitsymptome:** Übelkeit, Erbrechen, Lichtempfindlichkeit, Lärmempfindlichkeit, Geruchsempfindlichkeit, stärker bei Bewegung, Nackenverspannung, Erschöpfung/Müdigkeit.
- **Aura:** Seh-Aura (Flimmern/Gesichtsfeldausfall), sensible, Sprach-, motorische, Hirnstamm- und retinale Aura.
- **Autonome / Cluster-Symptome:** Tränendes/rotes Auge, verstopfte/laufende Nase, Bewegungsunruhe, Lidschwellung, Gesichtsschwitzen/-röte, Ohren-Völlegefühl, Miosis/Ptosis.
- **Befinden (körperlich & emotional):** Stress, Erschöpfung, schlechter Schlaf, gut erholt, entspannt, Hunger, Flüssigkeitsmangel, gedrückte Stimmung, lange Bildschirmzeit, körperliche Anstrengung.

Die für die gewählte **Kopfschmerzart typischen** Symptomgruppen werden oben angezeigt und hervorgehoben (ICHD-3) — alle Gruppen bleiben jedoch immer auswählbar.

:::{tip}
**Prodromalphase vs. Auslöser:**
Heißhunger auf Schokolade, Müdigkeit, Gähnen oder Nackenverspannung treten oft bereits Stunden *vor* dem eigentlichen Kopfschmerz auf. Neurologisch sind dies häufig frühe **Vorboten (Prodromi)** einer bereits angelaufenen Migräne — nicht zwingend deren Auslöser!
:::

:::{warning}
**Notfall-Warnzeichen (Red Flags nach SNOOP10):**
Bitte wähle umgehend **112** oder suche ärztliche Notfallhilfe bei:
- **Schlagartigem Vernichtungskopfschmerz** (maximale Stärke in unter 1 Minute, „Donnerschlagkopfschmerz“),
- **Fieber, Nackensteifigkeit** oder Hautausschlag,
- **Neurologischen Ausfällen** (Lähmungen, Taubheitsgefühle, Sprachstörungen, Doppelbilder, anhaltende Sehstörungen, Wesensveränderung, Bewusstseinsstörung),
- **Kopfschmerzen nach einem Kopftrauma / Sturz**,
- **Neu auftretenden oder stark veränderten Kopfschmerzen ab dem 50. Lebensjahr**,
- **Attacken über 72 Stunden** (*Status migränosus*) oder rasch zunehmender Verschlechterung über Tage/Wochen.
:::
