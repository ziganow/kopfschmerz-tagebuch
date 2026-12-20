# Auswertung, Heatmaps & Korrelationen

Im Tab **Auswertung** verwandelt das Kopfschmerztagebuch deine täglichen Einträge in klinisch strukturierte Erkenntnisse — von DMKG-Kennzahlen über den interaktiven Zoom-Zeitstrahl bis hin zu 2D-Korrelations-Heatmaps, Wetter-Basisraten, Höhenprofil und Geo-Heatmap.

```mermaid
flowchart LR
    D["Episoden + Messpunkte + Wetter/MSLP + GPS/Höhe + Prophylaxe"] --> F["Filter (Zeitraum & Kopfschmerzart)"]
    F --> K["DMKG-KPIs & 10-/15-Tage-MOH"]
    F --> T["Zoom-Zeitstrahl & Kopf-Heatmap"]
    F --> M["2D-Heatmap (Schmerzbereiche x Einflüsse)"]
    F --> W["7 Wetter-Basisraten (Risiko-Faktor x)"]
    F --> E["2h-Wirkung & 24h-Zirkadianuhr"]
    F --> G["Höhenprofil & Geo-Heatmap"]
    K --> P["A4-Vektor-PDF & KI-Neurologie-Agent"]
    M --> P
    W --> P
    E --> P
```

---

## 1. Zeitraum, Kopfschmerzart-Filter & DMKG-Kennzahlen

Ganz oben in der Auswertung steuerst du den Analyse-Ausschnitt für **alle** darunterliegenden Diagramme, Tabellen und den A4-PDF-Export:

- **Zeitraum-Presets & Von–Bis:** Wähle schnelle Presets (z. B. *7 Tage*, *30 Tage*, *90 Tage*, *1 Jahr*, *Gesamt*) oder ein frei definiertes Datumsintervall.
- **Kopfschmerzart-Filter-Pills:** Schalte mit einem Klick zwischen **Alle**, **Migräne** *(inkl. Migräne + Aura)*, **Kopfschmerz** *(normal/Spannung)* und **Cluster** um. So erkennst du sofort, ob z. B. Luftdruckabfälle vor allem deine Migräne oder eher normale Kopfschmerzen betreffen.
- **Getrennte DMKG-/ICHD-3-KPIs:**
  - **Kopfschmerztage gesamt** — separat aufgeschlüsselt in **Migränetage (MMD)** und **normale Kopfschmerztage** (ab 14 Tagen Zeitraum zusätzlich hochgerechnet als `Ø / 30 Tage`).
  - **Akutmedikationstage & 10-/15-Tage-MOH-Regel (ICHD-3 8.2):** Zählt streng nur MOH-relevante Akutmedikation:
    - **Triptane, Kombi-Analgetika (mit Koffein), Opioide, Ergotamine:** Ziel **< 10 Tage/Monat**.
    - **Einfache Analgetika / NSAR** (Ibuprofen, Paracetamol, ASS, Naproxen, Metamizol, Diclofenac): Ziel **< 15 Tage/Monat**.
    - Prophylaxen (Aimovig, Magnesium, B2, Q10), Antiemetika (MCP), Gepante und Cannabis/CBD werden **nicht** als NSAR-MOH-Tage gezählt.
  - **Ø & Median Intensität (NRS)** sowie **Ø & Median Dauer** *(nur abgeschlossene Episoden)*.
  - **Prophylaxe-Banner:** Zeigt aktive Langzeit-Therapien (wie Aimovig) inklusive Vorher-/Unter-Therapie-MMD-Vergleich, 50-%-Responder-Badge und Wearing-Off-Status.

:::{figure} ../_static/screenshots/06-analytics-top.png
:alt: Auswertung oben mit Filtern, KPIs, Prophylaxe-Banner und interaktivem Zeitstrahl
:class: doc-screenshot
:width: 100%

Die Auswertung im Überblick: Zeitraum- und Kopfschmerzart-Filter, getrennte Migräne-/Kopfschmerz-KPIs mit MOH-Prüfung, Aimovig-Status und interaktiver Zoom-Zeitstrahl.
:::

---

## 2. Interaktiver Zoom-/Pan-Zeitstrahl & Kopf-Heatmap

### Zoom- & Pan-Zeitstrahl
- **Linke Achse (NRS 0–10):** Orange Schmerzfläche über alle Episoden und Zwischen-Messpunkte.
- **Rechte Achse (MSLP in hPa):** Gestrichelte blaue Kurve des stündlichen Meereshöhen-Luftdrucks. Ein **gelbes Band** markiert Tiefdruck (`≤ 1005 hPa`), ein **blaues Band** Hochdruck (`≥ 1020 hPa`).
- **Umschaltbare Ereignis-Marker:**
  - **Blau:** Akutmedikation
  - **Türkis / Smaragd:** Langzeit-Prophylaxe (z. B. Aimovig-Spritze) & Supplemente
  - **Grün:** Hilfen & Maßnahmen (inkl. Cannabis/CBD)
  - **Violett:** Ernährung & Auslöser
- **Interaktivität:** Ziehe mit der Maus einen Bereich zum **Hineinzoomen** auf oder nutze die Buttons `+`, `−`, `◀`, `▶` und `100 %`. Ein **Klick auf einen einzelnen Messpunkt** aktualisiert direkt die Kopf-Ansicht darunter auf die exakten Schmerzstärken dieses Zeitpunkts — ohne deinen Zoom zu verlieren!

### Kopf-Heatmap, Mini-Kopf-Piktogramme & Luftdruck-Labor (Pressure Gauge)
Direkt unter dem Zeitstrahl zeigt die **Kopf-Heatmap** (Vorne & Hinten):
- **Im Gesamtzeitraum:** Die Zahl im Kreis (`N×`) nennt die **Anzahl Episoden** in dieser Region (Farbe = relative Häufigkeit von Gelb bis Rot); darunter steht zusätzlich die durchschnittliche Stärke (`Ø NRS`).
- **Bei Klick auf Episode / Messpunkt:** Das Diagramm schaltet auf die exakten NRS-Stärken (1–10) jenes einzelnen Zeitpunkts um.
- **Luftdruck-Labor (Gauge):** Visualisiert die Verteilung deiner Attacken auf Tiefdruck, Normaldruck und Hochdruck im kompakten Messinstrument.

---

## 3. 2D-Heatmap: „Schmerzbereiche × Einflüsse“

Eines der mächtigsten Werkzeuge der App ist die **2D-Korrelations-Matrix Schmerzbereiche × Einflüsse**. Jede Zeile repräsentiert eine deiner betroffenen Kopfregionen — visuell unterstützt durch ein **Mini-Kopf-Piktogramm**, das sofort zeigt, wo der Bereich liegt. Die Spalten lassen sich über drei Registerkarten umschalten:

1. **Wetter & Luftdruck:** *Druckabfall (3h ≤ −1 hPa)* · *Tiefdruck (≤ 1005 hPa)* · *Regen/Schnee/Sturm* · *Hohe Feuchte (≥ 80 %)* · *Trocken & stabil*.
2. **Kopfschmerzart & Höhe ü. NN:** *Migräne (inkl. Aura)* · *Kopfschmerz (normal)* · *Cluster* · *Tiefland (< 200 m)* · *Hügelland (200–500 m)* · *Höher (> 500 m)*.
3. **Auslöser & Ernährung:** Deine bis zu 6 häufigsten Trigger/Ernährungs-Tags innerhalb von 0–24 Stunden vor Attackenbeginn (oder direkt verknüpft).

Jede Zelle zeigt **Anzahl Episoden**, **prozentualen Anteil** und **Ø NRS** und färbt sich intensiver, je stärker der Zusammenhang ausfällt. So erkennst du auf einen Blick Muster wie: *„Rechte Schläfe + rechtes Auge treten bei mir fast ausschließlich bei Migräne und Druckabfall auf, während der Nacken eher bei Spannungskopfschmerz nach Bildschirmzeit betroffen ist.“*

:::{figure} ../_static/screenshots/07-analytics-heatmaps.png
:alt: Kopf-Heatmap, Luftdruck-Gauge und 2D-Heatmap Schmerzbereiche mal Einflüsse
:class: doc-screenshot
:width: 100%

Kopf-Heatmap mit Mini-Kopf-Piktogrammen, Luftdruck-Verteilung und die 2D-Heatmap „Schmerzbereiche × Einflüsse“.
:::

---

## 4. Wetter-Basisraten, 3-Spuren-Heatmap, 2h-Wirkung & 24h-Uhr

### 7 Wetter-Faktoren vs. echte Basisrate (Risiko-Faktor ×)
Ein häufiger Denkfehler bei Wetter-Tagebüchern ist die **Basisraten-Verzerrung**: Wenn 40 % deiner Attacken bei Regen auftreten, aber es im November ohnehin an 40 % aller Stunden geregnet hat, liegt kein erhöhtes Risiko vor (`1,0×`).

Deshalb normiert das Kopfschmerztagebuch **7 Wetter-Faktoren** gegen die tatsächliche stündliche Wetterverteilung im gewählten Zeitraum:
1. **3h-Luftdruckabfall** (`≤ −1 hPa`)
2. **24h-Druckumschwung**
3. **Tiefdruck** (`≤ 1005 hPa`)
4. **Hochdruck** (`≥ 1020 hPa`)
5. **24h-Temperatur-Umschwung**
6. **Hohe Luftfeuchtigkeit** (`≥ 80 %`)
7. **Niederschlag / Gewitter**

Ab einem **Risiko-Faktor von ≥ 1,8×** (und mindestens 5 Episoden) wird ein statistisch auffälliger Zusammenhang hervorgehoben.

### Wetter-Vorlauf (1–3 Tage) & Trefferquote
Manche Menschen spüren einen Wetterumschwung **1–3 Tage im Voraus** — die Attacke beginnt, bevor die Front eintrifft. Diese Karte prüft das mit zwei komplementären Kennzahlen:
- **Vorlauf-Risiko:** Anteil deiner Attacken, auf die innerhalb von 1–3 Tagen ein Wetterumschwung folgt (Kombination aus **Druck-, Temperatur- und Regenwechsel**), verglichen mit der Basisrate im Zeitraum (`×`-Faktor) — inklusive Verteilung auf **Tag 1 / 2 / 3**.
- **Trefferquote:** Bei wie vielen Wetterumschwüngen begann 1–3 Tage **vorher** eine Attacke („wie oft die Vorhersage stimmte“).

### 3-Spuren-Muster-Heatmap & 2D-Matrix (Höhe × Luftdruck)
Zeigt **Schmerzstärke**, **Luftdruck/Druckabfall** und **Höhe ü. NN** zeitlich synchron in drei parallelen Spuren untereinander (oder umschaltbar als 2D-Kreuztabelle). Koinzidenzen aus Druckabfall und Attackenstart sind visuell markiert.

### 2h-Wirkungsanalyse (Medikation & Cannabis/CBD)
Nach dem klinischen **IHS-2h-Endpunkt** wertet die App jedes dokumentierte Akutmedikament sowie Hilfen wie **Medizinisches Cannabis (THC/CBD)** und **CBD-Öl** automatisch aus (Vergleich des Messpunkts bei Einnahme vs. 20 Minuten bis 2,5 Stunden danach):
- **Ø NRS-Senkung** (durchschnittlicher Schmerzrückgang in Punkten),
- **Linderungsrate** (Anteil mit spürbarem Rückgang),
- **2h-Schmerzfreiheit** (Anteil, der nach 2 Stunden NRS 0 erreicht).

### 24h-Zirkadianuhr & Trigger-Folgequote (0–24h)
- **Zirkadianuhr (Tageszeit-Verteilung):** Zeigt, ob deine Attacken gehäuft nachts, frühmorgens (typisch für Schlafmangel/Cluster/Frühmigräne), nachmittags oder abends beginnen.
- **Trigger-Auswertung (0–24h):** Zeigt, wie oft nach einem geloggten Auslöser innerhalb von 24 Stunden eine Episode folgte.

:::{figure} ../_static/screenshots/08-analytics-correlations.png
:alt: Wetter-Basisraten, 3-Spuren-Heatmap, 2h-Wirkungsanalyse und 24h-Zirkadianuhr
:class: doc-screenshot
:width: 100%

Wetter-Basisraten (Risiko-Faktor ×), 3-Spuren-Muster-Heatmap, 2h-Medikamenten- & Cannabis-Wirkung sowie 24h-Zirkadianuhr.
:::

---

## 5. Höhenprofil, Geo-Heatmap & DMKG-Monatstabelle

### Höhenprofil (Linie vs. Einzelpunkte)
Umschaltbar zwischen **Höhenprofil-Linie** (ansteigendes Höhenniveau in Grün kombiniert mit Ø- und Max-Schmerzstärke in Orange/Rot) und **Einzelpunkten (Scatter)**. Deine bevorzugte Ansicht wird im Profil gespeichert.

:::{note}
**Korrelation ist nicht automatisch Kausalität:**
Ohne 24/7-Aufenthaltsdaten über jeden einzelnen schmerzfreien Tag ist das Höhenprofil beschreibend und kein Kausalbeweis. Echter *Höhenkopfschmerz* nach ICHD-3 tritt typischerweise erst oberhalb von **2.500 m ü. NN** auf; in niedrigeren Lagen spielen oft gleichzeitige Faktoren wie Anstrengung, Flüssigkeitsmangel, Kälte, Föhn oder Druckwechsel mit hinein.
:::

### Geo-Heatmap (OpenStreetMap)
Stellt alle gespeicherten GPS-Standorte deiner Attacken als farbige Kreise auf einer OpenStreetMap-Karte dar (**Kreisgröße = Häufigkeit**, **Farbe = Ø NRS**). Für Kartenkacheln und Wetterabrufe werden ausschließlich anonyme Koordinaten übertragen — niemals Name oder Gesundheitsdaten.

### DMKG-Monatstabelle & vollständige Episodenliste
Bei Zeiträumen über mehrere Monate erscheint eine kalendermonatliche **DMKG-Tabelle** mit Kopfschmerztagen, **Migränetagen (MMD)**, **normalen Tagen**, Akutmedikationstagen inkl. MOH-Status und Ø/Max NRS — gefolgt von der vollständigen Episodenliste des gewählten Zeitraums.

:::{figure} ../_static/screenshots/09-analytics-altitude-geo.png
:alt: Höhenprofil, OpenStreetMap-Geo-Heatmap und DMKG-Monatstabelle
:class: doc-screenshot
:width: 100%

Höhenverteilung (Linienprofil / Einzelpunkte), OpenStreetMap-Geo-Heatmap und kalendermonatliche DMKG-Übersicht.
:::
