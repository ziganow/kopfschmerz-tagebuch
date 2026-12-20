# Kopfschmerztagebuch — Handbuch

**Weil niemand mit pochenden Kopfschmerzen lange Formulare ausfüllen möchte — und weil dein Bauchgefühl allein weder den Luftdruckabfall noch den Aimovig-Wirkungsabfall in Woche 4 sieht.**

Willkommen im offiziellen Benutzerhandbuch des **Kopfschmerztagebuchs** (Version 1.2). Diese selbst gehostete Progressive Web App (PWA) verbindet kompromisslose Einfachheit im akuten Schmerz mit klinisch fundierter Auswertung nach **ICHD-3**-, **DMKG**- und **DGN**-Standards — komplett unter deiner eigenen Datenhoheit.

---

## Warum dieses Tagebuch existiert

Fast alle klassischen Kopfschmerztagebücher — ob auf Papier oder in überladenen Cloud-Apps — scheitern an demselben Problem: **In dem Moment, in dem der Schmerz beginnt, fehlt dir die Kraft für Tipparbeit.** Also trägst du Attacken erst Tage später aus der Erinnerung nach. Dann fehlen die genaue Uhrzeit, der Luftdruck vor dem Wetterumschwung, die Höhe deines Aufenthaltsorts und der genaue Schmerzverlauf 2 Stunden nach deinem Medikament. Am Ende sitzen du und dein:e Neurolog:in vor einem unvollständigen Zettel.

Das **Kopfschmerztagebuch** dreht dieses Prinzip um:

- **1 Tipp im Akutfall:** Ein Knopfdruck genügt — Uhrzeit, GPS-Standort, Höhe ü. NN, Wetterlage, Meereshöhen-Luftdruck (MSLP) und die 3-Stunden-Drucktendenz werden vollautomatisch im Hintergrund gesichert.
- **Präzise statt geschätzt:** Über den interaktiven Schädel (Vorne & Hinten) gibst du jeder Schmerzregion eine eigene Stärke auf der validierten **NRS-Skala (0–10)** — auch dann, wenn der Schmerz während der Attacke wandert oder nach einem Medikament abflaut.
- **Vom Gefühl zur Evidenz:** Die App trennt Migränetage (**MMD**) streng von normalen Kopfschmerztagen, überwacht die **10-/15-Tage-MOH-Regel**, prüft den **50-%-Responder-Erfolg** und **Wearing-Off-Effekt** von Langzeit-Prophylaxen (wie **Aimovig**), misst die **2-Stunden-Wirkung** von Akutmedikation sowie **Medizinischem Cannabis / CBD-Öl** und normiert Wetterdaten gegen die echte **Basisrate**.
- **100 % deine Daten:** Alles läuft in deiner eigenen **PostgreSQL-16-Datenbank** (z. B. auf deinem Mac mini mit OrbStack & Tailscale). Cloud-Zwang gibt es nicht — selbst der **KI-Neurologie-Agent** arbeitet auf Wunsch komplett lokal mit **Ollama**.

:::{warning}
**Wichtiger medizinischer Hinweis (kein Medizinprodukt):**
Das Kopfschmerztagebuch ist ein privates Dokumentations- und Analysewerkzeug und **kein zertifiziertes Medizinprodukt**. Es ersetzt weder eine ärztliche Diagnose noch eine medizinische Behandlung. Bei plötzlich einsetzendem Vernichtungskopfschmerz, Fieber mit Nackensteifigkeit, Lähmungen, Sprach-/Sehstörungen, Bewusstseinsveränderungen, nach einem Kopftrauma oder bei neu auftretenden Kopfschmerzen ab dem 50. Lebensjahr (SNOOP10-Warnzeichen) wende dich bitte **umgehend an den Notruf 112 oder eine Notaufnahme**.
:::

---

## Was dir die App bietet

::::{grid} 1 1 2 2
:gutter: 3

:::{grid-item-card} ⚡ 1-Tipp-Akuterfassung („Jetzt“)
:link: tracking
:link-type: doc

Starte und beende Episoden mit einem Tipp. Wetter, Luftdruck (MSLP), GPS und Höhe laufen automatisch mit. Wähle die Kopfschmerzart, markiere Regionen mit eigenem Level-Slider am Schädel und logge Akutmedikamente, Cannabis/CBD und Begleitsymptome.
:::

:::{grid-item-card} 📖 Tagebuch & 2-Spalten-Kalender
:link: diary
:link-type: doc

Wechsle zwischen klassischer Liste und dem ruhigen Tagebuch-Modus: 30-Minuten-Tageskalender, Wochen-Buch (Mo–Mi | Do–So), DMKG-Monatskalender und Jahresüberblick — inklusive geführtem Eintrag-Assistenten per Doppelklick.
:::

:::{grid-item-card} 💉 Langzeit-Prophylaxe & Cannabis/CBD
:link: prophylaxis
:link-type: doc

Verwalte Anti-Migräne-Spritzen (Aimovig 70/140 mg, Ajovy, Emgality), Botox oder orale Prophylaxen mit Fälligkeits-Countdown, Injektionsstellen-Rotation, 50-%-Responder-Check, Wearing-Off-Erkennung und 2h-Wirkungsanalyse für Cannabis/CBD.
:::

:::{grid-item-card} 📊 Heatmaps, Basisraten & Korrelationen
:link: analytics
:link-type: doc

Interaktiver Zoom-Zeitstrahl, Kopf-Heatmap, **2D-Matrix Schmerzbereiche × Einflüsse**, 7 Wetter-Basisraten (Risiko-Faktor ×) inkl. Wetter-Vorlauf (1–3 Tage) & Trefferquote, 3-Spuren-Muster-Heatmap, 24h-Zirkadianuhr, Höhenprofil und OpenStreetMap-Geo-Heatmap.
:::

:::{grid-item-card} 🧠 KI-Neurologie-Agent, Arzt-Portal & A4-PDF
:link: ai-and-doctor
:link-type: doc

Erstelle kalibrierte Kausalitätsanalysen (lokal mit Ollama oder anonymisiert via Cloud-KI), teile geschützte Nur-Lese-Links mit 6-stelliger PIN & granularem Datenschutz und exportiere druckfertige A4-Vektor-PDF-Berichte.
:::

:::{grid-item-card} 🖥️ Self-Hosting, iPhone-PWA & Tailscale
:link: self-hosting
:link-type: doc

Läuft als Docker/OrbStack-Stack auf MacBook oder Mac mini (Headless-LaunchDaemon ohne Login), erreichbar per privatem Tailscale-HTTPS — und auf dem iPhone wie eine native App ganz ohne Apple Developer Account.
:::
::::

---

## Vom Schmerzimpuls zur neurologischen Einsicht

Das folgende Diagramm zeigt, wie alle Bausteine des Kopfschmerztagebuchs nahtlos ineinandergreifen:

```mermaid
flowchart LR
    A["Akuter Schmerz"] --> B["1-Tipp Start (Jetzt)"]
    B --> C["Auto-Erfassung (GPS / Höhe / Wetter / MSLP)"]
    B --> D["Interaktiver Schädel & NRS 0–10"]
    B --> E["Medikation / Prophylaxe / Cannabis & CBD"]
    C --> F["PostgreSQL 16 (Multi-User isoliert)"]
    D --> F
    E --> F
    F --> G["Tagebuch (Tag / Woche / Monat / Jahr)"]
    F --> H["Auswertung (Heatmaps / Basisraten / 2h-Wirkung)"]
    H --> I["KI-Neurologie-Agent (Ollama lokal oder Cloud)"]
    H --> J["Arzt-Portal (Link + PIN + Datenschutz-Gate)"]
    I --> K["Druckfertiger A4-Vektor-PDF-Bericht"]
    J --> K
```

---

## Wie du dieses Handbuch am besten nutzt

- **Neu dabei?** Starte mit {doc}`quickstart`, um dein Konto einzurichten und die App auf dem iPhone als Home-Screen-App zu installieren.
- **Gerade Kopfschmerzen?** Springe direkt zu {doc}`tracking` — dort findest du den schnellsten Ablauf für eine akute Attacke.
- **Du nutzt Aimovig, eine andere Prophylaxe oder medizinisches Cannabis?** Lies {doc}`prophylaxis` für optimale Auswertung ohne falsche MOH-Warnungen.
- **Nächster Termin beim Neurologen?** In {doc}`analytics` und {doc}`ai-and-doctor` erfährst du, wie du den Arzt-Link sicher freigibst und das A4-Vektor-PDF erstellst.

```{toctree}
:maxdepth: 2
:caption: Inhaltsverzeichnis

quickstart
tracking
diary
prophylaxis
analytics
ai-and-doctor
self-hosting
glossary
```
