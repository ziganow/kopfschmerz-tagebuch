# KI-Neurologie-Agent, Arzt-Portal & A4-PDF

Dieses Kapitel zeigt, wie du deine Daten mit dem optionalen **KI-Neurologie-Agenten** auf komplexe Muster prüfen lässt, sie sicher per **Arzt-Portal** mit deiner Neurologin oder deinem Neurologen teilst und ein druckfertiges **A4-Vektor-PDF** erzeugst.

---

## 1. KI-Neurologie-Agent (Lokal mit Ollama oder Cloud)

Der KI-Agent wertet deine aggregierten klinischen Daten aus und ordnet mögliche Auslöser, Verstärker, Schutzfaktoren und Prophylaxe-Effekte absteigend nach **kalibrierter Wahrscheinlichkeit (%)**. Es gibt **keinen Hintergrund-Traffic** — eine Analyse startet ausschließlich auf deinen ausdrücklichen Klick.

### Provider einrichten (unter „Mehr → KI-Kausalitäts-Agent“)

| Option | Datenschutz | Einrichtung & Besonderheiten |
| :--- | :--- | :--- |
| **Lokales Ollama** *(Empfohlen)* | **100 % lokal** — kein Byte verlässt dein Heimnetz | Läuft auf deinem Mac / Mac mini. Aus Docker/OrbStack erreichbar über `http://host.docker.internal:11434`. Mit *„Verbindung testen & Modelle laden“* werden installierte Modelle automatisch erkannt. |
| **Google Gemini / Anthropic Claude / OpenAI (ChatGPT)** | **AES-256-GCM-verschlüsselte Keys** + automatische **Cloud-Anonymisierung** | Dein API-Key wird verschlüsselt in PostgreSQL gespeichert und nie im Klartext an den Browser zurückgesendet. Bei aktivierter Cloud-Anonymisierung *(Standard)* werden Patientenname, Geburtsdatum und exakte GPS-Orte vor dem Versand automatisch entfernt. |

### Analyse ausführen & verstehen (unter „Auswertung“)
1. **Datenbasis wählen:** Entscheide vor dem Start zwischen **Aktiver Zeitraum** (nur der aktuell gewählte Chart-Zeitraum) oder **Alle Daten (gesamte DB)** — inklusive aller 7 Wetter-Basisraten (mitsamt Wetter-Vorlauf 1–3 Tage & Trefferquote), Höhe ü. NN, Trigger, 24h-Tageszeit, Kopfbereiche, Begleitsymptome, Langzeit-Prophylaxe und 2h-Wirkung.
2. **Optionale Fokus-Frage:** Stelle bei Bedarf eine konkrete Frage, z. B. *„Wirkt Aimovig in Woche 4 schwächer als in Woche 1–3?“* oder *„Wie schneidet medizinisches Cannabis im Vergleich zu Ibuprofen ab?“*.
3. **Ergebnisse mit Bias-Check:**
   - Absteigend sortierte Hypothesen mit **kalibrierter Wahrscheinlichkeit (%)** und Evidenzstärke,
   - Explizite Prüfung auf **Stichprobengröße** und **retrospektiven Erinnerungs-Bias** (z. B. wenn Trigger nur an Schmerztagen, aber nie an schmerzfreien Tagen notiert wurden),
   - Konkrete, strukturierte **Fragen für das nächste Arztgespräch**.
4. **Verlauf, Markdown & PDF-Anhang:** Gespeicherte Analysen bleiben im Verlauf abrufbar, lassen sich als Markdown kopieren und werden — sofern vorhanden — automatisch als klar gekennzeichneter Anhang ins A4-Arzt-PDF aufgenommen.

:::{important}
**KI ersetzt keinen Arzt:**
Jede KI-Ausgabe ist eine strukturierte Muster- und Hypothesenhilfe auf Basis deiner Selbstangaben — ausdrücklich **keine medizinische Diagnose** und keine Therapieanweisung.
:::

---

## 2. Arzt-Portal: Geschützte Nur-Lese-Freigabe & Datenschutz-Gate

Statt Passwörter weiterzugeben oder Screenshots zu versenden, erstellst du unter **Mehr → Arzt-Zugang** für jede Ärztin und jeden Arzt einen individuellen, zeitlich begrenzten **Nur-Lese-Link** mit **6-stelliger PIN**.

```mermaid
sequenceDiagram
    participant P as Patient (Einstellungen)
    participant S as Server & Privacy Gate
    participant D as Ärztin / Arzt (Browser)
    P->>S: Freigabe erstellen (Laufzeit + granulare Datenschutz-Pills)
    S-->>P: Persönlicher Link + 6-stellige PIN
    P->>D: Link & PIN übermitteln (z. B. im Termin)
    D->>S: Link öffnen & 6-stellige PIN eingeben
    S->>S: Rate-Limit + PIN-Prüfung + Audit-Log schreiben
    S-->>D: Nur-Lese-Portal (nur erlaubte Bereiche sichtbar)
    D->>S: A4-PDF anfordern oder Zeitraum wechseln
    S->>S: Serverseitiges Datenschutz-Gate (Web + KI + PDF)
    S-->>D: Gefiltertes A4-Vektor-PDF + Zugriffs-Log
```

### Granulare Datenschutz-Steuerung pro Arzt
Die medizinischen Kerndaten (*Episoden, NRS, Kopfbereiche, Begleitsymptome, Akutmedikation/Prophylaxe/Hilfen sowie Wetter/Luftdruck*) sind für eine sinnvolle ärztliche Auswertung immer enthalten. Alle sensiblen Zusatzbereiche kannst du **pro Arzt-Link individuell sperren oder freigeben** — beim Anlegen und jederzeit nachträglich per Klick auf die Freigabe-Pills:

- **KI-Neurologie-Agent** *(KI-Berichte im Portal und im PDF-Anhang)*
- **Ernährung & Auslöser** *(persönliche Lebensstil-Tags)*
- **Standort / GPS / Geo-Heatmap** *(Aufenthaltsorte & Karte)*
- **Persönliche Notizen** *(Freitext-Notizen an Episoden)*
- **Geburtsdatum im PDF** *(Patienten-Kopfbereich)*

:::{note}
**Strikt serverseitig durchgesetzt:**
Gesperrte Bereiche werden bereits auf dem Server herausgefiltert — sie verlassen die Datenbank weder für die Web-Ansicht noch für KI-Anfragen noch für den PDF-Generator. Änderungen, Löschungen oder Konto-Zugriffe sind im Arzt-Portal grundsätzlich unmöglich. Mit **„Sitzung beenden“** oben rechts melden sich Ärzt:innen an geteilten Praxis-PCs sofort wieder ab.
:::

### Vollständiges Arzt-Zugriffs- & Aktivitätsprotokoll
Unter **Mehr → Aktivitäts- & Arzt-Zugriffsprotokoll** siehst du sekundengenau, was passiert ist:
- Link-Aufrufe, erfolgreiche Logins und **PIN-Fehlversuche**,
- Betrachtete Zeiträume und **PDF-Exporte**,
- IP-Adresse und Browser/Gerät des Zugriffs,
- **CSV-Export** für deine eigenen Unterlagen.

Abgelaufene oder von dir **widerrufene Links** werden augenblicklich gesperrt.

---

## 3. Anatomie des druckfertigen A4-Vektor-PDFs

Mit einem Klick auf **„PDF-Bericht exportieren“** (in deiner Auswertung oder im Arzt-Portal) rendert der Server ein gestochen scharfes **A4-Vektor-PDF** (`@react-pdf/renderer`), das exakt deinen gewählten Zeitraum, Kopfschmerzart-Filter und deine aktiven Überlagerungen abbildet:

### Seite 1 — Klinisches Executive Summary
- **Patientenkopf:** Patientenname, optionales Geburtsdatum, Berichtszeitraum, Kopfschmerzart-Filter und Erstellungsdatum.
- **Prominenter Langzeit-Prophylaxe-Block:** Aktive Therapien (z. B. Aimovig 70/140 mg) mit Vorher-vs.-Unter-Therapie-MMD, **50-%-Responder-Status** und **Wearing-Off-Bewertung**.
- **KPI-Karten:** Getrennte Migränetage (MMD) & normale Kopfschmerztage, Akutmedikationstage mit **10-/15-Tage-MOH-Warnstatus**, Ø/Max NRS und Ø/Median Dauer.
- **Vektor-Zeitstrahl:** Schmerzkurve, stündlicher MSLP-Luftdruck, Tief-/Hochdruck-Bänder und farbige Ereignis-Marker inkl. **Aimovig-Spritzen-Markern**.
- **Kopf-Heatmap (Vorne & Hinten):** Häufigkeit (`N×`) und Ø NRS je anatomischer Region.

### Seite 2+ — Tiefenanalyse, Tabellen & Protokoll
- **2D-Matrix „Schmerzbereiche × Einflüsse“** (Wetter, Kopfschmerzart/Höhe, Top-Auslöser),
- **7 Wetter-Basisraten** (Risiko-Faktor `×`), **Höhenstufen**, **2h-Wirkungsanalyse** (Akutmedikation & Cannabis/CBD), **Tageszeit-Verteilung** und **24h-Trigger-Folgequoten**,
- **DMKG-Monatstabelle** mit getrennten MMD- und normalen Kopfschmerztagen,
- **Vollständiges Episoden-Protokoll** (Uhrzeiten, Verlaufskette, Kopfbereiche, ICHD-3-Symptome, Wetter/MSLP, Medikation, Hilfen & freigegebene Notizen),
- **Optionaler KI-Anhang:** Klar als KI-gestützte Auswertung gekennzeichneter Bericht mit kalibrierten Wahrscheinlichkeiten, Bias-Hinweisen und Arzt-Fragen (nur wenn vorhanden und für den Arzt freigegeben).
