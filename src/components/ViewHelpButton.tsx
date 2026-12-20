"use client";

import { useState } from "react";
import { BookOpen, ExternalLink, HelpCircle } from "lucide-react";
import { useI18n, type Locale } from "@/lib/i18n";
import { NativeDialog } from "./NativeDialog";
import { HelpVisual, type HelpVisualId } from "./HelpVisuals";

export type HelpViewId =
  | "now"
  | "history"
  | "analytics"
  | "doctor"
  | "settings"
  | "auth"
  | "doctor_pin";

interface HelpSection {
  id: string;
  shortLabel: string;
  heading: string;
  visual?: HelpVisualId;
  items: Array<{ term: string; desc: string }>;
}

interface HelpTopic {
  title: string;
  intro: string;
  sections: HelpSection[];
}

const HELP_CONTENT_DE: Record<HelpViewId, HelpTopic> = {
  now: {
    title: "Hilfe: Jetzt (Schnell-Erfassung)",
    intro:
      "„Jetzt“ gibt es in drei Stufen: Einfach (geführt), Erweitert und Profi. In allen drei Ansichten werden exakt dieselben Daten gespeichert – du kannst jederzeit wechseln. Im Einfachen Modus führt dich ein Assistent Schritt für Schritt durch Start, Verlauf und Ende einer Attacke.",
    sections: [
      {
        id: "now-modes",
        shortLabel: "Ansichten & Assistent",
        heading: "Drei Ansichten (Einfach · Erweitert · Profi) & der Assistent",
        visual: "view_mode_wizard",
        items: [
          {
            term: "Umschalter Einfach / Erweitert / Profi",
            desc: "Der Umschalter ist immer sichtbar: oben im Seitenmenü (Desktop) bzw. in der mobilen Kopfzeile sowie in den Einstellungen unter „Bedienung“. Die Auswahl wird pro Konto gespeichert (Standard: Einfach).",
          },
          {
            term: "Einfach = geführter Assistent",
            desc: "Start-Reihenfolge: Typ → Ort & Stärke (Kopfkarte + Regler) → Zusatzangaben (typ-adaptiv) → Befinden (körperlich/emotional) → Notiz → Gegessen/Medikamente/Einflüsse → Start. Alle Zusatzschritte sind optional und überspringbar. Während einer Attacke: „Stärke erfassen“ und „Medikament oder Hilfe eintragen“ (mit Zeitpunkt, auch rückwirkend).",
          },
          {
            term: "Beenden auf zwei Wegen",
            desc: "„Einfach beenden“ fragt nur die Endstärke ab (0 = schmerzfrei) und ist in einem Schritt fertig. „Beenden + Details“ fragt zusätzlich, was geholfen hat oder es beendet hat (Medikament, Ablenkung, Ruhe, Schlaf, Kälte/Wärme …) und bestätigt dann.",
          },
          {
            term: "Abbrechen & eigene Einträge anlegen",
            desc: "Das X oben rechts in jedem Assistenten-Schritt (Einfach wie Kalender) bricht den Vorgang ab, ohne zu speichern. Eigene Einträge lassen sich in jedem passenden Schritt anlegen: Unter den Tag-Kacheln legt „Neuen Eintrag hinzufügen“ pro Kategorie ein eigenes Medikament, eine Prophylaxe, Hilfe, Speise oder einen Auslöser an (mit optionaler Dosis); im Symptom- und Befinden-Schritt ergänzt „Eigenes Symptom/Befinden hinzufügen“ eigene Einträge. Alles erscheint sofort als ausgewählte Kachel.",
          },
          {
            term: "Erweitert & Profi",
            desc: "Erweitert zeigt kompakt nur die Kern-Felder (Kopfschmerzart, Stärke, Kopfbereiche, Medikamenten-/Hilfen-Chips, Start/Stop). Profi zeigt zusätzlich das Notizfeld, alle ICHD-3-Begleitsymptome, Charakter, Alltagsbeeinträchtigung und das eigenständige Speichern von Begleitinfos ohne Kopfschmerz.",
          },
          {
            term: "Daten bleiben über alle Ansichten gleich",
            desc: "Die Ansicht ist reine Darstellung: Egal welcher Modus, alle Einträge landen in denselben Tabellen (Episoden, Messpunkte, Ereignisse). Beim Wechseln der Ansicht geht nichts verloren.",
          },
        ],
      },
      {
        id: "now-weather",
        shortLabel: "Wetter & MSLP",
        heading: "Wetter- & Standort-Leiste (oben)",
        visual: "weather_bar",
        items: [
          {
            term: "Wetter & Temperatur",
            desc: "Aktuelle Wetterlage (Sonne, Regen, Schnee, Gewitter) und Temperatur über Open-Meteo anhand deines GPS-Standorts oder deines Standard-Orts.",
          },
          {
            term: "Meereshöhen-Luftdruck (hPa, MSLP)",
            desc: "Auf Meereshöhe reduzierter Luftdruck (unabhängig von der Höhenlage des Wohnorts): Hochdruck ab 1020 hPa (blau), Normaldruck 1006–1019 hPa, Tiefdruck bis 1005 hPa (gelb/amber).",
          },
          {
            term: "3h-Tendenz (Δ hPa)",
            desc: "Veränderung des Luftdrucks in den letzten 3 Stunden (z. B. −3,2 hPa = fallend). Einige Betroffene beobachten Zusammenhänge mit raschen Druckabfällen; statistisch ist dies individuell sehr unterschiedlich.",
          },
        ],
      },
      {
        id: "now-actions",
        shortLabel: "Start / Stop",
        heading: "Haupt-Buttons (Start, Verlauf, Stop)",
        items: [
          {
            term: "Kopfschmerzart (Kopfschmerz · Migräne · Migräne + Aura · Cluster)",
            desc: "Mit 1 Tipp unterscheidest du direkt beim Start (oder während einer laufenden Attacke) zwischen normalem Kopfschmerz, Migräne, Migräne mit Aura und Cluster – damit Auswertung, PDF und KI Migränetage (MMD) getrennt auswerten können.",
          },
          {
            term: "Langzeit-Prophylaxe / Anti-Migräne-Spritze (z. B. Aimovig)",
            desc: "Sobald du unter Mehr eine Langzeit-Prophylaxe (z. B. Aimovig 70 mg alle 28 Tage) hinterlegt hast, erscheint oben eine kompakte Erinnerungs-Karte mit Fälligkeits-Countdown und 1-Tipp-Button „Spritze eintragen“ (inkl. Injektionsstelle).",
          },
          {
            term: "Kopfschmerz starten",
            desc: "Startet sofort eine neue Episode (ab Stärke 1/10) und sichert automatisch Uhrzeit, GPS-Standort, Höhe ü. NN, aktuelles Wetter/Luftdruck sowie deine gewählten Bereiche, Symptome und Chips.",
          },
          {
            term: "Kopfschmerz beendet (Stop)",
            desc: "Beendet die laufende Episode, setzt einen abschließenden Messpunkt auf Level 0 (schmerzfrei) und sichert das Wetter zum Endzeitpunkt.",
          },
          {
            term: "Neuen Messpunkt speichern (bei aktiver Attacke)",
            desc: "Speichert einen zusätzlichen Zeitpunkt im Verlauf – ideal z. B. 1–2 Stunden nach Einnahme eines Akutmedikaments (klinischer IHS-Standard für die Wirkungsanalyse!) oder wenn der Schmerz wandert. Frühere Messpunkte bleiben unverändert erhalten.",
          },
          {
            term: "Bisheriger Verlauf & letzte Kopfbereiche (im orangen Banner)",
            desc: "Zeigt chronologisch alle bereits gespeicherten Messpunkte (Uhrzeit, Stärke, farbig markierte Kopfbereiche) und eingenommene Medikamente/Hilfen der laufenden Attacke.",
          },
        ],
      },
      {
        id: "now-head",
        shortLabel: "Schädel",
        heading: "Interaktiver Kopf & Schmerzorte",
        visual: "head_interactive",
        items: [
          {
            term: "Kopfbereich anklicken (Vorne / Hinten)",
            desc: "Öffnet direkt an der angeklickten Stelle einen schwebenden Level-Slider (0–10). Jeder Bereich kann eine eigene Stärke haben (z. B. Stirn 7 und Hinterkopf 3), färbt sich live ein und zeigt seine Ziffer direkt am Kopf. Level 0 entfernt den Bereich wieder.",
          },
          {
            term: "Blickrichtung (R / L) & Ganzer Kopf (diffus)",
            desc: "Das Diagramm zeigt den Blick von außen: In der Vorderansicht (Gegenüber-Sicht) ist R (deine rechte Seite) links im Bild; in der Rückansicht ist L links und R rechts. Mit „Ganzer Kopf (diffus)“ markierst du bei beidseitigen Schmerzen alle Hauptregionen mit einem Klick.",
          },
        ],
      },
      {
        id: "now-nrs",
        shortLabel: "NRS 0–10",
        heading: "Schmerzskala (NRS 0–10)",
        visual: "nrs_scale",
        items: [
          {
            term: "Validierte NRS-Stufen (0–10)",
            desc: "0 Keine Schmerzen (grün) · 1–3 Leicht · 4–6 Mäßig bis Mittelstark (gelb–orange) · 7–10 Stark bis Stärkste vorstellbare Schmerzen (orangerot–dunkelrot).",
          },
          {
            term: "Gesamt-Schmerzlevel-Slider & Schnell-Buttons",
            desc: "Stellt die Gesamtstärke ein (wird beim Anpassen eines Kopfbereichs automatisch auf den höchsten gewählten Bereich angehoben; bei genau einem Bereich synchronisieren beide Slider).",
          },
        ],
      },
      {
        id: "now-tags",
        shortLabel: "Medikamente & Symptome",
        heading: "Akutmedikation, Prophylaxe, Hilfen, Symptome & Warnzeichen",
        visual: "tag_chips",
        items: [
          {
            term: "Akutmedikation vs. Prophylaxe vs. Hilfen",
            desc: "Akutmedikamente (blau, z. B. Ibuprofen, Triptane) zählen zu den MOH-relevanten Akutmedikationstagen. Vorbeugende Mittel (Prophylaxe, türkis, z. B. Magnesium, Vitamin B2, Q10) und nicht-medikamentöse Hilfen (grün) werden streng getrennt gezählt.",
          },
          {
            term: "Sortierung, Dosierung & + Neu",
            desc: "Die am häufigsten genutzten Einträge stehen automatisch ganz vorne. Mit „+ Neu“ legst du direkt neue Medikamente (inkl. Standard-Dosis), Prophylaxen, Hilfen oder Auslöser an.",
          },
          {
            term: "Begleitsymptome (ICHD-3) & Prodromal-Hinweis",
            desc: "Optionale Angaben (pochend, Übelkeit, Licht-/Lärmempfindlichkeit, Aura, Tränenfluss, Alltagsbeeinträchtigung) helfen Neurolog:innen bei der Einordnung. Tipp: Heißhunger auf Schokolade oder Nackenverspannung sind häufig frühe Vorboten (Prodromi) einer laufenden Migräne, nicht unbedingt deren Ursache.",
          },
          {
            term: "Wichtige Warnzeichen (Red Flags – SNOOP10) & Haftungshinweis",
            desc: "Bei schlagartig einsetzendem Vernichtungskopfschmerz (Maximum in < 1 Min.), Fieber/Nackensteifigkeit, Lähmungen, Sprach-/Sehstörungen, Bewusstseinsstörungen, nach Kopftrauma, ab 50 Jahren neu auftretenden Kopfschmerzen oder Attacken > 72 Std. bitte umgehend ärztliche Hilfe bzw. Notruf 112 wählen. Dieses Tagebuch ist kein Medizinprodukt und ersetzt keine ärztliche Diagnose.",
          },
        ],
      },
    ],
  },

  history: {
    title: "Hilfe: Verlauf & Tagebuch",
    intro:
      "Hier findest du dein chronologisches Protokoll aller Kopfschmerz-Episoden und Begleitinfos – wahlweise als klassische Liste oder im Tagebuch-Modus (Tag · Woche · Monat · Jahr · Liste).",
    sections: [
      {
        id: "hist-day",
        shortLabel: "Tageskalender",
        heading: "2-Spalten-Tageskalender (30-Min.-Raster)",
        visual: "day_calendar_2col",
        items: [
          {
            term: "Aufbau des Tagesblatts",
            desc: "Links 6:00–14:30 Uhr, rechts 15:00–23:30 Uhr (über „24 Std“ erweiterbar auf 0:00–23:30). Kräftige Linien markieren volle Stunden, feine Linien halbe Stunden.",
          },
          {
            term: "Doppelklick auf jede 30-Min.-Zeile (geführter Assistent)",
            desc: "Ein Doppelklick auf z. B. 13:30 (oder Antippen → „+ Eintragen“ auf dem Handy) öffnet denselben geführten Ablauf wie im Einfach-Modus: 1. Kopfschmerzart, 2. Ort & Stärke (Kopfkarte + Regler), 3. typ-adaptive Zusatzangaben, 4. Befinden, 5. Notiz, 6. Gegessen/Medikamente/Einflüsse. Datum & Uhrzeit sind vorbelegt und jederzeit änderbar; „Direkt speichern“ geht schon ab Schritt 1. Für reine Begleitinfos ohne Kopfschmerz oben auf „Notiz / Prophylaxe“ umschalten.",
          },
          {
            term: "Doppelklick auf bestehenden Eintrag",
            desc: "Öffnet sofort die vollständige Bearbeitung (Zeiten, Kopfbereiche, Zwischen-Messpunkte, Medikamente & Notizen).",
          },
        ],
      },
      {
        id: "hist-week-year",
        shortLabel: "Woche / Monat / Jahr",
        heading: "Wochen-Buch, Monats- & Jahresansicht",
        visual: "week_book_year",
        items: [
          {
            term: "Woche (Buch-Doppelseite: Links Mo–Mi | Rechts Do–So)",
            desc: "Zeigt alle 7 Tage gleichberechtigt wie ein aufgeschlagenes Wochen-Tagebuch. Doppelklick auf einen Tag (oder „Neu“) trägt direkt an diesem Tag ein.",
          },
          {
            term: "Monat (DMKG-Kalender) & Jahr (12 Mini-Monate)",
            desc: "Monats- und Jahres-Bilanz (Kopfschmerztage, Akutmed.-Tage mit MOH-Prüfung, Ø/Max NRS). Klick auf einen Monat öffnet die Monatsansicht, Klick auf einen Tag den Tageskalender, Doppelklick trägt direkt ein.",
          },
        ],
      },
      {
        id: "hist-actions",
        shortLabel: "Nachtragen & Chips",
        heading: "Nachtragen, Bearbeiten & Farbcodierung",
        visual: "tag_chips",
        items: [
          {
            term: "+ Attacke nachtragen & historisches GPS schützen",
            desc: "Trägt vergangene Attacken inkl. historischem Wetter/MSLP nach. Beim Bearbeiten alter Episoden bleibt der ursprüngliche GPS-Standort/Höhe geschützt (Überschreiben nur über die ausdrückliche Checkbox).",
          },
          {
            term: "Verlaufskette & Bearbeiten (Stift-Symbol)",
            desc: "Zeigt z. B. 12:30 (7) → 14:15 (2) → 15:00 (0). Über Bearbeiten kannst du jederzeit Zwischen-Level (wichtig für die 2h-Wirkungsanalyse!) und Medikamente ergänzen.",
          },
          {
            term: "Eigenständige Begleitinfos",
            desc: "Einträge ohne Kopfschmerz (z. B. tägliche Prophylaxe, Vorabend-Auslöser, Schlaf) erscheinen im Tagebuch, Zeitstrahl, in der 24h-Trigger-Auswertung und im Arzt-PDF.",
          },
        ],
      },
    ],
  },

  analytics: {
    title: "Hilfe: Auswertung & Zeitstrahl",
    intro:
      "Die Auswertung zeigt deine Schmerzkurve überlagert mit Meereshöhen-Luftdruck, Medikamenten, Prophylaxe, Hilfen und Auslösern sowie alle klinischen Korrelationen – inkl. druckfertigem Arzt-PDF.",
    sections: [
      {
        id: "ana-kpi",
        shortLabel: "Kennzahlen & MOH",
        heading: "Zeitraum, Kennzahlen & 10-/15-Tage-MOH-Regel",
        items: [
          {
            term: "Zeitraum (Presets & Von – Bis) + PDF-Export",
            desc: "Alle Kennzahlen, Zeitstrahl, Kopf-Heatmap, Korrelationen, Geo-Heatmap, Episoden-Liste und der A4-Vektor-PDF-Bericht übernehmen exakt diesen Zeitraum und deine aktiven Überlagerungen.",
          },
          {
            term: "Kopfschmerzart-Filter & getrennte Auswertung (Migräne MMD vs. Normal vs. Cluster)",
            desc: "Filtere die gesamte Auswertung und den PDF-Export nach Alle Arten, Migräne (inkl. Aura), Normaler Kopfschmerz oder Cluster. In den Kennzahlen und der DMKG-Monatstabelle werden Migränetage (MMD) und normale Kopfschmerztage getrennt ausgewiesen.",
          },
          {
            term: "Langzeit-Prophylaxe (z. B. Aimovig) – Wirksamkeit & Wearing-Off",
            desc: "Zeigt den Vorher-/Unter-Therapie-Vergleich (DGN/DMKG 50-%-Responder-Prüfung anhand der MMD/30 Tage), prüft automatisch auf Wearing-Off in den letzten 7 Tagen vor der nächsten Spritze und markiert jede Gabe prominent im Zeitstrahl & PDF.",
          },
          {
            term: "Akutmed.-Tage & 10-/15-Tage-Regel (ICHD-3 8.2)",
            desc: "Zählt ausschließlich MOH-relevante Akutmedikation (ohne Prophylaxe wie Magnesium und ohne nicht-medikamentöse Hilfen). Richtwerte: Triptane/Kombi < 10 Tage/Monat, einfache Analgetika < 15 Tage/Monat. Ab 14 Tagen Zeitraum wird zusätzlich Ø / 30 Tage berechnet.",
          },
          {
            term: "Ø / Median Dauer & DMKG-Monatstabelle",
            desc: "Durchschnitt und Median berücksichtigen nur abgeschlossene Episoden. Bei Zeiträumen über mehrere Monate erscheint zusätzlich die kalendermonatliche DMKG-Übersicht.",
          },
        ],
      },
      {
        id: "ana-timeline",
        shortLabel: "Zeitstrahl",
        heading: "Interaktiver Zeitstrahl (Zoom & Klick)",
        visual: "timeline_chart",
        items: [
          {
            term: "Schmerzkurve (links, 0–10) & Luftdruck MSLP (rechts, hPa)",
            desc: "Orange Fläche = Schmerzverlauf. Blaue gestrichelte Linie = stündlicher Meereshöhen-Luftdruck (gelbes Band = Tiefdruck ≤ 1005 hPa, blaues Band = Hochdruck ≥ 1020 hPa).",
          },
          {
            term: "Farbige Ereignis-Marker",
            desc: "Blau = Akutmedikation · Türkis = Prophylaxe · Grün = Hilfe · Violett = Ernährung & Auslöser.",
          },
          {
            term: "Messpunkt anklicken & Bereich aufziehen",
            desc: "Klick auf einen Messpunkt im Diagramm aktualisiert sofort die Kopf-Ansicht darunter (ohne deinen Zoom zu verlieren). Ziehe einen Bereich auf oder nutze + / − / ◀ / ▶ / 100 % zum Zoomen.",
          },
        ],
      },
      {
        id: "ana-head",
        shortLabel: "Kopf-Heatmap",
        heading: "Kopf-Heatmap & Einzel-Episoden-Ansicht",
        visual: "head_heatmap",
        items: [
          {
            term: "Häufigkeits-Heatmap (Gesamtzeitraum)",
            desc: "Die Zahl im Kreis (N×) zeigt die Anzahl Episoden je Region (nicht die Schmerzstärke). Farbe = relative Häufigkeit (gelb selten → orange mittel → rot am häufigsten). Darunter steht zusätzlich die durchschnittliche Stärke (Ø NRS).",
          },
          {
            term: "Einzelne Episode / Messpunkt inspizieren",
            desc: "Klick auf eine Episode oder einen Messpunkt im Chart schaltet das Kopf-Diagramm auf die exakten Farben & Stärken (1–10) genau dieses Zeitpunkts um.",
          },
        ],
      },
      {
        id: "ana-corr",
        shortLabel: "Korrelationen & 2h-Wirkung",
        heading: "Wetter-Basisraten, 3-Spuren-Heatmap, 2h-Wirkung & Trigger",
        visual: "weather_3track_baserate",
        items: [
          {
            term: "2D-Heatmap: Schmerzbereiche × Einflüsse",
            desc: "Kreuzt deine betroffenen Kopfbereiche (mit Mini-Kopf-Piktogramm) gegen Wetter & Luftdruck, Kopfschmerzart & Höhe ü. NN sowie Auslöser & Ernährung. So siehst du sofort, ob z. B. rechte Schläfe/Auge besonders häufig bei Regenfront oder Migräne auftreten.",
          },
          {
            term: "7 Wetter-Faktoren vs. Basisrate (Risiko-Faktor ×)",
            desc: "Vergleicht deine Attacken mit dem tatsächlichen Gesamtwetter (3h-Druckabfall, 24h-Druckumschwung, Tief-/Hochdruck, 24h-Temperatur-Umschwung, Luftfeuchte ≥ 80 %, Niederschlag/Gewitter). Ab 1,8× (und mind. 5 Episoden) wird eine statistische Auffälligkeit hervorgehoben.",
          },
          {
            term: "Wetter-Vorlauf (1–3 Tage) & Trefferquote",
            desc: "Prüft, ob deine Attacken einem Wetterumschwung (Kombination aus Druck-, Temperatur- und Regenwechsel) 1–3 Tage vorausgehen: Anteil der Attacken mit folgendem Umschwung (Vorlauf-Risiko vs. Basisrate) samt Verteilung auf Tag 1/2/3 und wie oft die „Vorhersage“ stimmte (Trefferquote bei den Wetterumschwüngen).",
          },
          {
            term: "3-Spuren-Zeit-Heatmap & 2D-Matrix (Höhe × Luftdruck)",
            desc: "Zeigt Schmerz, Luftdruck/Abfall und Höhe synchron untereinander (oder als 2D-Kreuztabelle). Koinzidenzen aus Druckabfall + Kopfschmerz sind markiert.",
          },
          {
            term: "Medikamenten-Wirkung (IHS 2h-Endpunkt), Tageszeit & Trigger (0–24h)",
            desc: "Berechnet pro Mittel automatisch Ø Schmerzsenkung, Linderungsrate und 2h-Schmerzfreiheit (Vorher-Messpunkt vs. 20 Min.–2,5 Std. danach), zeigt die Tageszeit-Verteilung (Nacht/Morgen/Nachmittag/Abend) und die 24h-Folgequote je Auslöser.",
          },
        ],
      },
      {
        id: "ana-ai",
        shortLabel: "KI-Kausalität",
        heading: "KI-Neurologie-Agent (Kausalitäten nach Wahrscheinlichkeit)",
        visual: "ai_causality_panel",
        items: [
          {
            term: "Datenbasis: Aktiver Zeitraum vs. Alle Daten (gesamte DB)",
            desc: "Wähle vor dem Start, ob der Agent nur den aktuell im Chart gewählten Zeitraum oder alle deine jemals gespeicherten Einträge in der Datenbank (inkl. aller 7 Wetter-Basisraten, Höhe ü. NN, Trigger, Tageszeit, Kopfbereiche, Begleitsymptome & 2h-Wirkung) auswertet. Kein Hintergrund-Traffic.",
          },
          {
            term: "Sortierte Wahrscheinlichkeiten & Bias-Check",
            desc: "Ordnet mögliche Auslöser, Verstärker und Hilfsfaktoren absteigend nach kalibrierter Wahrscheinlichkeit (%), berücksichtigt Stichprobengröße sowie retrospektiven Erinnerungs-Bias und liefert konkrete Fragen für den Neurologen.",
          },
          {
            term: "Verlauf, Markdown & automatischer PDF-Anhang",
            desc: "Sobald eine KI-Kausalitätsanalyse ausgeführt wurde, wird sie automatisch als klar gekennzeichneter Anhang in den PDF-Bericht aufgenommen. Gespeicherte Berichte lassen sich zudem im Verlauf wieder aufrufen oder als Markdown kopieren.",
          },
        ],
      },
      {
        id: "ana-alt",
        shortLabel: "Höhenprofil",
        heading: "Höhenverteilung (Höhenprofil-Linie & Einzelpunkte)",
        visual: "altitude_profile",
        items: [
          {
            term: "Höhenprofil (Linie) vs. Einzelpunkte",
            desc: "Umschaltbar (wird gespeichert): Die Linien-Ansicht zeigt das ansteigende Höhenniveau von links nach rechts (grün) zusammen mit Ø- und Max-Schmerzstärke (orange/rot). Hinweis: Ohne 24/7-Aufenthaltsdaten kein Kausalnachweis; Höhenkopfschmerz nach ICHD-3 tritt typischerweise erst ab > 2.500 m auf.",
          },
        ],
      },
      {
        id: "ana-geo",
        shortLabel: "Geo-Karte",
        heading: "Geo-Heatmap & vollständige Episoden-Liste",
        visual: "geo_heatmap",
        items: [
          {
            term: "Geo-Heatmap (OpenStreetMap) & Datenschutz",
            desc: "Zeigt gespeicherte GPS-Orte als farbige Kreise (Größe = Häufigkeit, Farbe = Ø NRS). Für Wetter-, Höhen- und Kartenabrufe werden nur anonyme Koordinaten an Open-Meteo bzw. OpenStreetMap übermittelt (keine Patientendaten).",
          },
          {
            term: "Alle Episoden im Zeitraum",
            desc: "Vollständige Liste mit allen Messpunkten, Kopfbereichen, ICHD-3-Symptomen, Wetter/MSLP, GPS/Höhe, Medikamenten, Hilfen, Auslösern und Notizen.",
          },
        ],
      },
    ],
  },

  doctor: {
    title: "Hilfe: Arzt-Portal (Nur-Lesen)",
    intro:
      "Diese Ansicht ist eine geschützte, zeitlich begrenzte Nur-Lese-Freigabe der Patientendaten nach DMKG-/ICHD-3-Standard. Änderungen oder Löschungen sind nicht möglich.",
    sections: [
      {
        id: "doc-timeline",
        shortLabel: "Zeitstrahl & Export",
        heading: "Bedienung, Zeitstrahl & A4-Arzt-PDF",
        visual: "timeline_chart",
        items: [
          {
            term: "Zeitraum (Presets & Von – Bis) & Überlagerungen",
            desc: "Wählen Sie beliebige Zeiträume innerhalb der Freigabe und blenden Sie Luftdruck (MSLP), Akutmedikation/Prophylaxe/Hilfen sowie Ernährung/Auslöser gezielt ein oder aus.",
          },
          {
            term: "PDF-Bericht exportieren, Langzeit-Prophylaxe & KI-Anhang",
            desc: "Erzeugt ein druckfertiges A4-Vektor-PDF (Seite 1: Patientenkopf, prominenter Langzeit-Prophylaxe-Block inkl. Aimovig-Responder & Wearing-Off, getrennte Migräne-/Kopfschmerz-Kennzahlen, Vektor-Zeitstrahl mit Spritzen-Markern, Kopf-Heatmap; Seite 2+: Kopfbereiche×Einflüsse-Matrix, 7 Wetter-Basisraten, Höhenstufen, 2h-Wirkung, Tageszeit, 24h-Trigger, DMKG-Monatstabelle mit MMD/Norm., Episoden-Protokoll & optionaler KI-Anhang).",
          },
          {
            term: "Sitzung beenden (oben rechts)",
            desc: "Meldet die aktuelle Arzt-Sitzung sofort ab (empfohlen an geteilten Praxis-PCs).",
          },
        ],
      },
      {
        id: "doc-head",
        shortLabel: "Kopf-Heatmap",
        heading: "Schmerzlokalisation (Kopf-Heatmap)",
        visual: "head_heatmap",
        items: [
          {
            term: "Häufigkeit & Ø NRS je Region",
            desc: "Blick von außen (R = rechte, L = linke Patientenseite). Klick auf eine Episode oder einen Messpunkt zeigt die exakten Bereichs-Stärken (1–10) zu diesem Zeitpunkt.",
          },
        ],
      },
      {
        id: "doc-corr",
        shortLabel: "Korrelationen & MOH",
        heading: "Klinische Korrelationen, MOH & Hinweis",
        visual: "weather_3track_baserate",
        items: [
          {
            term: "MOH-Grenzen (ICHD-3 8.2) & 2h-Wirkungsanalyse",
            desc: "Akutmedikationstage streng getrennt nach Triptanen/Kombi (< 10 Tage/Monat) vs. einfachen Analgetika (< 15 Tage/Monat), ohne Prophylaxe. Die Wirkungsanalyse wertet den IHS-2h-Endpunkt (Ø NRS-Senkung, Linderung, 2h-Schmerzfreiheit) aus.",
          },
          {
            term: "Basisraten & Patienten-Selbstangaben",
            desc: "Wetter-Faktoren werden gegen das Gesamtwetter im Zeitraum normiert (Risiko-Faktor ×). Das Tagebuch ist kein Medizinprodukt und dient als strukturierte Gesprächsgrundlage in der ärztlichen Diagnostik.",
          },
        ],
      },
    ],
  },

  settings: {
    title: "Hilfe: Einstellungen & Arzt-Freigaben",
    intro:
      "Hier verwaltest du Arzt-Freigaben, das Aktivitätsprotokoll, Patientendaten fürs PDF, deinen Standard-Ort, die Tagebuch-Ansicht, das Farbschema, deine Tags sowie Passwort und Konten.",
    sections: [
      {
        id: "set-prophylaxis",
        shortLabel: "Prophylaxe / Spritzen",
        heading: "Langzeit-Prophylaxe & Anti-Migräne-Spritzen (z. B. Aimovig)",
        items: [
          {
            term: "Prophylaxe-Plan anlegen (Aimovig 70/140 mg, CGRP, Botox, Oral)",
            desc: "Hinterlege regelmäßige Langzeittherapien mit Intervall (z. B. alle 28 Tage) und Startdatum. Vorlagen wie Aimovig (Erenumab) 70 mg / 140 mg, Ajovy, Emgality oder Betablocker stehen mit einem Tipp bereit.",
          },
          {
            term: "Gaben & Injektionsstellen dokumentieren",
            desc: "Logge jede Spritze mit 1 Tipp (Datum & Injektionsstelle wie Oberschenkel links/rechts). Die App berechnet automatisch den nächsten Fälligkeitstermin, die Wirksamkeit (Vorher vs. Unter Therapie), den 50-%-Responder-Status und prüft auf Wearing-Off.",
          },
        ],
      },
      {
        id: "set-doctor",
        shortLabel: "Arzt-Freigabe",
        heading: "Arzt-Zugang (Nur-Lesen per Link & PIN) & Zugriffs-Log",
        visual: "doctor_share_card",
        items: [
          {
            term: "Neuen Arzt-Link + PIN erzeugen & persönliche Bereiche pro Arzt sperren",
            desc: "Normale klinische Einträge (Attacken, NRS, Kopfbereiche, Begleitsymptome, Medikation/Hilfen & Wetter/Luftdruck) sind immer enthalten. Persönliche Bereiche (KI-Agent, Ernährung & Auslöser, Standort/GPS/Geo-Heatmap, persönliche Notizen sowie Geburtsdatum im PDF) kannst du pro Arzt beim Erstellen oder jederzeit nachträglich per Klick auf die Freigabe-Pills verwehren – strikt serverseitig für Web, KI und PDF.",
          },
          {
            term: "Aktivitäts- & Arzt-Zugriffsprotokoll (inkl. CSV-Export)",
            desc: "Protokolliert alle Aktionen mit sekundengenauem Zeitstempel – Arzt-Zugriffe besonders detailliert (Link-Aufruf, PIN-Fehlversuche, Zeitraum, PDF-Exporte, IP & Gerät).",
          },
        ],
      },
      {
        id: "set-diary",
        shortLabel: "Tagebuch & Ansicht",
        heading: "Bedien-Ansicht, Verlauf/Tagebuch & Erscheinungsbild",
        visual: "diary_mode_switch",
        items: [
          {
            term: "Bedienung (Einfach / Erweitert / Profi)",
            desc: "Schaltet die Erfassung unter „Jetzt“ um: Einfach = geführter Assistent, Erweitert = kompakte Einzelseite, Profi = volle Detailansicht. Rein darstellend – die Auswahl wird pro Konto gespeichert und ändert keine Daten.",
          },
          {
            term: "Häufige & zuletzt genutzte Tags vorauswählen",
            desc: "Optionaler Schalter: Ist er aktiv, sind im Assistenten die häufigsten und zuletzt gewählten Medikamente/Hilfen/Ernährung/Auslöser bereits vorausgewählt (sortiert nach Nutzungshäufigkeit). Jede Vorauswahl lässt sich jederzeit wieder abwählen – praktisch für immer wiederkehrende Einträge auf dem iPhone.",
          },
          {
            term: "Klassisch (Liste) vs. Tagebuch (Kalender)",
            desc: "Schaltet den Tab „Verlauf“ wahlweise auf die gewohnte Liste (Standard) oder den Tagebuch-Modus (2-Spalten-Tageskalender · Wochen-Buch Mo–Mi/Do–So · Monat · Jahr · Liste) um.",
          },
          {
            term: "System / Dunkel / Hell",
            desc: "Der dunkle Modus ist besonders augenschonend bei akuten Kopfschmerzen oder Lichtempfindlichkeit.",
          },
        ],
      },
      {
        id: "set-ai",
        shortLabel: "KI-Agent",
        heading: "KI-Kausalitäts-Agent (Ollama · Gemini · Anthropic · ChatGPT)",
        visual: "ai_causality_panel",
        items: [
          {
            term: "Lokales Ollama (100 % privat)",
            desc: "Verbindet ein lokal auf deinem Mac / Mac mini laufendes Ollama-Modell (in Docker/OrbStack über http://host.docker.internal:11434). Mit „Verbindung testen & Modelle laden“ werden installierte Modelle automatisch erkannt – es verlassen keinerlei Daten dein Heimnetz.",
          },
          {
            term: "Cloud-API-Keys (Gemini, Anthropic Claude, OpenAI / ChatGPT)",
            desc: "API-Keys werden mit AES-256-GCM verschlüsselt in PostgreSQL gespeichert und niemals im Klartext zurückgesendet. Bei aktivierter Cloud-Anonymisierung (Standard) werden Name, Geburtsdatum und exakte GPS-Orte vor dem Versand automatisch entfernt.",
          },
        ],
      },
      {
        id: "set-profile",
        shortLabel: "Profil, Ort & Tags",
        heading: "Patientendaten, Standard-Ort, Tags & Konten",
        items: [
          {
            term: "Patientendaten (Name & optionales Geburtsdatum)",
            desc: "Erscheinen im Kopfbereich des exportierten Arzt-PDFs zur eindeutigen Zuordnung in der Patientenakte.",
          },
          {
            term: "Standard-Ort (Wetter-Fallback & Zeitstrahl)",
            desc: "Liefert den durchgehenden stündlichen Luftdruckverlauf im Zeitstrahl und dient als Fallback, wenn GPS aus ist.",
          },
          {
            term: "Gespeicherte Tags, Passwort & Patienten-Konten (Admin)",
            desc: "Klick auf einen Tag archiviert oder reaktiviert ihn. Als Admin kannst du weitere getrennte Konten (z. B. für Familienmitglieder) anlegen.",
          },
        ],
      },
    ],
  },

  auth: {
    title: "Hilfe: Anmeldung & Ersteinrichtung",
    intro:
      "Alle deine Gesundheitsdaten bleiben auf deinem eigenen Server in deiner PostgreSQL-Datenbank. Es gibt keine offene Internet-Registrierung.",
    sections: [
      {
        id: "auth-fields",
        shortLabel: "Zugangsdaten",
        heading: "Felder & Sicherheit",
        items: [
          {
            term: "Benutzername oder E-Mail",
            desc: "Dein frei gewählter Login-Name oder deine E-Mail-Adresse (erlaubt sind Buchstaben, Zahlen sowie @ . _ + -).",
          },
          {
            term: "Anzeigename (nur bei Ersteinrichtung)",
            desc: "Erscheint als Patientenname in der App, in der Arzt-Ansicht und im PDF-Bericht.",
          },
          {
            term: "Passwort & Rate-Limiting",
            desc: "Mindestens 8 Zeichen, sicher mit scrypt gehasht und gegen Fehlversuche geschützt.",
          },
          {
            term: "Standard-Ort für Wetter (optional)",
            desc: "Einfach eine Stadt eintippen (z. B. Nürnberg) oder „GPS nutzen“ klicken – die Koordinaten für automatisches Wetter und Luftdruck werden automatisch ermittelt.",
          },
        ],
      },
    ],
  },

  doctor_pin: {
    title: "Hilfe: Arzt-Freigabe öffnen",
    intro:
      "Dieser persönliche Freigabe-Link gewährt Ihnen zeitlich begrenzten Nur-Lese-Zugriff auf die Kopfschmerz-Auswertungen Ihrer Patientin / Ihres Patienten.",
    sections: [
      {
        id: "docpin-info",
        shortLabel: "Zugang",
        heading: "Hinweise zum Zugang",
        visual: "doctor_share_card",
        items: [
          {
            term: "6-stellige Zugangs-PIN",
            desc: "Die PIN erhalten Sie direkt von der Patientin / dem Patienten. Nach Eingabe öffnen sich Zeitstrahl, Kopf-Heatmap, Korrelationen, 2h-Wirkungsanalyse und der A4-PDF-Export.",
          },
          {
            term: "Datenschutz & Nur-Lesen",
            desc: "Einträge können nicht verändert oder gelöscht werden. Nach Ablauf der Gültigkeit oder Widerruf wird der Link sofort ungültig; alle Zugriffe werden im Patienten-Log protokolliert.",
          },
        ],
      },
    ],
  },
};

const HELP_CONTENT_EN: Record<HelpViewId, HelpTopic> = {
  now: {
    title: "Help: Now (Quick Log)",
    intro:
      "“Now” comes in three tiers: Simple (guided), Advanced and Pro. All three views store exactly the same data — you can switch at any time. In Simple mode a wizard guides you step by step through starting, tracking and ending an attack.",
    sections: [
      {
        id: "now-modes",
        shortLabel: "Views & Wizard",
        heading: "Three Views (Simple · Advanced · Pro) & the Wizard",
        visual: "view_mode_wizard",
        items: [
          {
            term: "Simple / Advanced / Pro switcher",
            desc: "The switcher is always visible: at the top of the sidebar (desktop) or in the mobile header, and in Settings under “Usability”. Your choice is saved per account (default: Simple).",
          },
          {
            term: "Simple = guided wizard",
            desc: "Start order: type → location & intensity (head map + slider) → additional details (type-adaptive) → well-being (physical/emotional) → note → food/medication/influences → start. All additional steps are optional and skippable. During an attack: “Record intensity” and “Log medication or help” (with a timestamp, also retroactively).",
          },
          {
            term: "Ending two ways",
            desc: "“End simply” only asks for the final intensity (0 = pain-free) and is done in a single step. “End + details” additionally asks what helped or ended it (medication, distraction, rest, sleep, cold/warm …) and then confirms.",
          },
          {
            term: "Cancel & create your own entries",
            desc: "The X at the top right of every assistant step (Simple and calendar) cancels the flow without saving. You can create your own entries in every matching step: below the tag chips, “Add a new entry” creates your own medication, prophylaxis, relief, food, or trigger per category (with optional dosage); on the symptom and well-being step, “Add custom symptom/well-being” adds your own entries. Everything appears immediately as a selected chip.",
          },
          {
            term: "Advanced & Pro",
            desc: "Advanced compactly shows only the core fields (headache type, intensity, head regions, medication/relief chips, start/stop). Pro additionally shows the notes field, all ICHD-3 associated symptoms, character, daily impairment, and standalone context entries without a headache.",
          },
          {
            term: "Data stays identical across all views",
            desc: "The view is presentation only: whichever mode you use, all entries go into the same tables (episodes, readings, events). Nothing is lost when you switch views.",
          },
        ],
      },
      {
        id: "now-weather",
        shortLabel: "Weather & MSLP",
        heading: "Weather & Location Bar (top)",
        visual: "weather_bar",
        items: [
          {
            term: "Weather & Temperature",
            desc: "Current conditions (sun, rain, snow, thunderstorm) and temperature via Open-Meteo using your GPS coordinates or default location.",
          },
          {
            term: "Mean Sea-Level Pressure (hPa, MSLP)",
            desc: "Air pressure reduced to sea level (independent of local altitude): High pressure ≥ 1020 hPa (blue), normal 1006–1019 hPa, low pressure ≤ 1005 hPa (amber).",
          },
          {
            term: "3h Trend (Δ hPa)",
            desc: "Air-pressure change over the last 3 hours (e.g. −3.2 hPa = dropping). Some people notice links to rapid pressure drops, though individual sensitivity varies.",
          },
        ],
      },
      {
        id: "now-actions",
        shortLabel: "Start / Stop",
        heading: "Main Buttons (Start, Reading, Stop)",
        items: [
          {
            term: "Headache Type (Headache · Migraine · Migraine + Aura · Cluster)",
            desc: "Distinguish normal headache, migraine, migraine with aura, and cluster headache with 1 tap at start (or during an active attack) so Analytics, PDF, and AI can track Migraine Days (MMD) separately.",
          },
          {
            term: "Long-Term Prophylaxis / Anti-Migraine Injection (e.g. Aimovig)",
            desc: "Once you configure a prophylaxis plan under More (e.g. Aimovig 70 mg every 28 days), a compact reminder card with due countdown and a 1-tap 'Log injection' button (including injection site) appears here.",
          },
          {
            term: "Start headache",
            desc: "Immediately starts a new episode (intensity ≥ 1/10) and automatically saves time, GPS location, elevation, current weather/MSLP, and your selected regions, symptoms, and chips.",
          },
          {
            term: "Headache ended (Stop)",
            desc: "Ends the active episode, records a final level-0 (pain-free) reading, and captures weather at the end time.",
          },
          {
            term: "Save new reading (during an active attack)",
            desc: "Logs an additional timestamped reading — ideal 1–2 hours after taking acute medication (IHS clinical endpoint for efficacy analysis!) or when pain shifts. Earlier readings stay intact.",
          },
          {
            term: "Progress so far & latest head regions (orange banner)",
            desc: "Chronologically lists all saved readings (time, NRS, colour-coded head regions) and medications/reliefs taken during the active attack.",
          },
        ],
      },
      {
        id: "now-head",
        shortLabel: "Head Map",
        heading: "Interactive Head & Pain Locations",
        visual: "head_interactive",
        items: [
          {
            term: "Tap a head region (Front / Back)",
            desc: "Opens a floating level slider (0–10) right at the tapped region. Each region can have its own intensity (e.g. forehead 7, occiput 3), colours live, and displays its number directly on the head. Level 0 clears the region.",
          },
          {
            term: "Orientation (R / L) & Whole head (diffuse)",
            desc: "Shown from the outside looking at you: in the front view, R (your right side) is on the left of the image; in the back view, L is left and R is right. Use 'Whole head (diffuse)' to mark all main regions in one click.",
          },
        ],
      },
      {
        id: "now-nrs",
        shortLabel: "NRS 0–10",
        heading: "Pain Scale (NRS 0–10)",
        visual: "nrs_scale",
        items: [
          {
            term: "Validated NRS Levels (0–10)",
            desc: "0 No pain (green) · 1–3 Mild · 4–6 Moderate to moderately strong (yellow–orange) · 7–10 Severe to worst imaginable pain (orange-red–dark red).",
          },
          {
            term: "Overall Pain Slider & Quick Buttons",
            desc: "Sets overall intensity (automatically raised to the highest selected head region; synced with the single region if only one is selected).",
          },
        ],
      },
      {
        id: "now-tags",
        shortLabel: "Meds & Symptoms",
        heading: "Acute Medication, Prophylaxis, Reliefs, Symptoms & Red Flags",
        visual: "tag_chips",
        items: [
          {
            term: "Acute Medication vs. Prophylaxis vs. Reliefs",
            desc: "Acute medications (blue, e.g. ibuprofen, triptans) count towards MOH-relevant acute medication days. Preventive agents (prophylaxis, teal, e.g. magnesium, vitamin B2, CoQ10) and non-drug reliefs (green) are strictly separated.",
          },
          {
            term: "Sorting, Dosage & + New",
            desc: "Your most frequently used entries automatically appear first. Use '+ New' to add custom medications (with default dosage), prophylaxis, reliefs, or triggers.",
          },
          {
            term: "Associated Symptoms (ICHD-3) & Prodrome Note",
            desc: "Optional details (pulsating, nausea, light/sound sensitivity, aura, tearing, daily impairment) help neurologists classify attacks. Tip: chocolate cravings or neck tension are often early prodromes of an already starting migraine rather than triggers.",
          },
          {
            term: "Red Flags (SNOOP10) & Disclaimer",
            desc: "Seek immediate medical care / emergency services (112 / 911) for sudden thunderclap headache (peaking in < 1 min), fever/neck stiffness, weakness/numbness, speech/vision loss, confusion, head trauma, new headache onset after age 50, or attacks > 72 hours. This diary is not a medical device and does not replace medical advice.",
          },
        ],
      },
    ],
  },

  history: {
    title: "Help: History & Diary",
    intro:
      "Browse your chronological log of all headache episodes and standalone context entries — either as a classic list or in Diary mode (Day · Week · Month · Year · List).",
    sections: [
      {
        id: "hist-day",
        shortLabel: "Day Calendar",
        heading: "2-Column Day Calendar (30-min Grid)",
        visual: "day_calendar_2col",
        items: [
          {
            term: "Day Sheet Layout",
            desc: "Left column 06:00–14:30, right column 15:00–23:30 (expandable to 00:00–23:30 via '24h'). Bold lines mark full hours, fine lines half hours.",
          },
          {
            term: "Double-click any 30-min slot (guided assistant)",
            desc: "Double-clicking e.g. 13:30 (or tapping → '+ Log' on mobile) opens the same guided flow as Simple mode: 1. headache type, 2. location & intensity (head map + slider), 3. type-adaptive details, 4. well-being, 5. note, 6. food/medication/influences. Date & time are pre-filled and editable any time; 'Save now' works from step 1. For standalone context entries without a headache, switch to 'Note / Prophylaxis' at the top.",
          },
          {
            term: "Double-click an existing entry",
            desc: "Opens full editing immediately (times, head regions, intermediate readings, medications & notes).",
          },
        ],
      },
      {
        id: "hist-week-year",
        shortLabel: "Week / Month / Year",
        heading: "Week Book, Month & Year View",
        visual: "week_book_year",
        items: [
          {
            term: "Week (Book Spread: Left Mon–Wed | Right Thu–Sun)",
            desc: "Displays all 7 days side by side like an open weekly diary. Double-click any day (or click 'New') to add an entry on that day.",
          },
          {
            term: "Month (DMKG Calendar) & Year (12 Mini-Months)",
            desc: "Monthly and yearly summaries (headache days, acute med days with MOH check, avg/max NRS). Click a month to open Month view, click a day to open Day view, double-click to log directly.",
          },
        ],
      },
      {
        id: "hist-actions",
        shortLabel: "Backdating & Chips",
        heading: "Backdating, Editing & Colour Coding",
        visual: "tag_chips",
        items: [
          {
            term: "+ Log past attack & Protect historical GPS",
            desc: "Backdates past attacks including historical weather/MSLP. When editing older episodes, original GPS/altitude stays protected unless you explicitly check the overwrite box.",
          },
          {
            term: "Reading Chain & Edit (Pencil icon)",
            desc: "Shows e.g. 12:30 (7) → 14:15 (2) → 15:00 (0). Edit anytime to add intermediate readings (crucial for 2h medication efficacy!) or medications.",
          },
          {
            term: "Standalone Context Entries",
            desc: "Entries without headache (e.g. daily prophylaxis, evening triggers, sleep) appear in the diary, timeline, 24h trigger correlation, and doctor PDF.",
          },
        ],
      },
    ],
  },

  analytics: {
    title: "Help: Analytics & Timeline",
    intro:
      "Analytics overlays your pain curve with sea-level air pressure, medications, prophylaxis, reliefs, and triggers alongside clinical correlations and a print-ready doctor PDF.",
    sections: [
      {
        id: "ana-kpi",
        shortLabel: "KPIs & MOH",
        heading: "Date Range, KPIs & 10-/15-Day MOH Rule",
        items: [
          {
            term: "Date Range (Presets & From – To) + PDF Export",
            desc: "All metrics, timeline, head heatmap, correlations, geo heatmap, episode list, and the A4 vector PDF use this exact range and your active overlay toggles.",
          },
          {
            term: "Headache Type Filter & Split Metrics (Migraine MMD vs. Normal vs. Cluster)",
            desc: "Filter the entire view and PDF by All types, Migraine (incl. aura), Standard headache, or Cluster. KPIs and the DMKG monthly table separate Migraine Days (MMD) and standard headache days.",
          },
          {
            term: "Long-Term Prophylaxis (e.g. Aimovig) — Efficacy & Wearing-Off",
            desc: "Compares before vs. during therapy (DGN/DMKG 50% responder check via MMD/30 days), checks for wearing-off in the last 7 days before the next injection, and marks every dose on the timeline & PDF.",
          },
          {
            term: "Acute Med Days & 10-/15-Day Rule (ICHD-3 8.2)",
            desc: "Counts only MOH-relevant acute medications (excluding prophylaxis like magnesium and non-drug reliefs). Thresholds: triptans/combos < 10 days/month, simple analgesics < 15 days/month. Ranges ≥ 14 days also show avg / 30 days.",
          },
          {
            term: "Avg / Median Duration & DMKG Monthly Table",
            desc: "Average and median only include completed episodes. Multi-month ranges additionally show a calendar-month DMKG breakdown.",
          },
        ],
      },
      {
        id: "ana-timeline",
        shortLabel: "Timeline",
        heading: "Interactive Timeline (Zoom & Click)",
        visual: "timeline_chart",
        items: [
          {
            term: "Pain Curve (left, 0–10) & Air Pressure MSLP (right, hPa)",
            desc: "Orange area = pain trajectory. Dashed blue line = hourly sea-level pressure (amber band = low pressure ≤ 1005 hPa, blue band = high pressure ≥ 1020 hPa).",
          },
          {
            term: "Colour-Coded Event Markers",
            desc: "Blue = Acute medication · Teal = Prophylaxis · Green = Relief · Violet = Nutrition & Triggers.",
          },
          {
            term: "Click Reading & Drag to Zoom",
            desc: "Clicking a data point updates the head view below immediately without losing your zoom. Drag across the chart or use + / − / ◀ / ▶ / 100% to zoom.",
          },
        ],
      },
      {
        id: "ana-head",
        shortLabel: "Head Heatmap",
        heading: "Head Heatmap & Single-Episode View",
        visual: "head_heatmap",
        items: [
          {
            term: "Frequency Heatmap (full range)",
            desc: "The number in the circle (N×) shows episode count per region (not intensity). Colour = relative frequency (yellow rare → orange medium → red most frequent), with avg NRS shown below.",
          },
          {
            term: "Inspect Single Episode / Reading",
            desc: "Click any episode or chart point to switch the head map to the exact colours and intensities (1–10) at that specific moment.",
          },
        ],
      },
      {
        id: "ana-corr",
        shortLabel: "Correlations & 2h Efficacy",
        heading: "Weather Baselines, 3-Track Heatmap, 2h Efficacy & Triggers",
        visual: "weather_3track_baserate",
        items: [
          {
            term: "2D Heatmap: Pain Regions × Influences",
            desc: "Crosses affected head regions (with mini head pictogram) against weather & pressure, headache type & altitude, and triggers & nutrition.",
          },
          {
            term: "7 Weather Factors vs. Baseline (Risk Ratio ×)",
            desc: "Compares attack frequency against actual background weather (3h pressure drop, 24h pressure swing, low/high pressure, 24h temp swing, humidity ≥ 80%, rain/storm). Highlighted from ≥ 1.8× with ≥ 5 episodes.",
          },
          {
            term: "Weather Lead Time (1–3 days) & Hit Rate",
            desc: "Checks whether your attacks precede a weather change (combination of pressure, temperature, and rain) by 1–3 days: share of attacks with a following change (lead-time risk vs. baseline) with a day 1/2/3 breakdown, and how often the \u201cforecast\u201d was correct (hit rate across weather changes).",
          },
          {
            term: "3-Track Time Heatmap & 2D Matrix (Altitude × Pressure)",
            desc: "Shows pain, pressure/drops, and elevation aligned synchronously (or as a 2D matrix), flagging pressure-drop + headache coincidences.",
          },
          {
            term: "Medication Efficacy (IHS 2h Endpoint), Time of Day & Triggers (0–24h)",
            desc: "Computes avg NRS reduction, relief rate, and 2h pain-freedom per agent (pre-dose vs. 20 min–2.5 h post-dose), plus time-of-day distribution and 24h attack follow-up rate per trigger.",
          },
        ],
      },
      {
        id: "ana-ai",
        shortLabel: "AI Causality",
        heading: "AI Neurology Agent (Ranked Probabilities)",
        visual: "ai_causality_panel",
        items: [
          {
            term: "Dataset Scope: Active Range vs. All Data (Full DB)",
            desc: "Choose before running whether the agent analyses only the active chart range or all your stored records (incl. all 7 weather baselines, elevation, triggers, time of day, head regions, symptoms & 2h efficacy). No background traffic.",
          },
          {
            term: "Ranked Probabilities & Bias Check",
            desc: "Ranks potential triggers, amplifiers, and reliefs by calibrated probability (%), accounts for sample size and recall bias, and suggests targeted questions for your neurologist.",
          },
          {
            term: "History, Markdown & Automatic PDF Appendix",
            desc: "Once run, the AI causality report is automatically appended (clearly labelled) to the PDF export and saved in history for later review or Markdown copy.",
          },
        ],
      },
      {
        id: "ana-alt",
        shortLabel: "Altitude Profile",
        heading: "Elevation Distribution (Profile Line & Scatter)",
        visual: "altitude_profile",
        items: [
          {
            term: "Altitude Profile (Line) vs. Individual Points",
            desc: "Toggleable (saved automatically): line view shows rising elevation left to right (green) alongside avg and max pain (orange/red). Note: without 24/7 stay-time data this is not causal proof; ICHD-3 high-altitude headache typically begins above 2,500 m.",
          },
        ],
      },
      {
        id: "ana-geo",
        shortLabel: "Geo Map",
        heading: "Geo Heatmap & Full Episode List",
        visual: "geo_heatmap",
        items: [
          {
            term: "Geo Heatmap (OpenStreetMap) & Privacy",
            desc: "Shows stored GPS locations as coloured circles (size = frequency, colour = avg NRS). Only anonymous coordinates are sent to Open-Meteo / OpenStreetMap (never patient identifiers).",
          },
          {
            term: "All Episodes in Range",
            desc: "Complete list with readings, head regions, ICHD-3 symptoms, weather/MSLP, GPS/elevation, medications, reliefs, triggers, and notes.",
          },
        ],
      },
    ],
  },

  doctor: {
    title: "Help: Doctor Portal (Read-Only)",
    intro:
      "This view is a protected, time-limited read-only share of the patient's headache diary following DMKG / ICHD-3 standards. Editing or deleting data is disabled.",
    sections: [
      {
        id: "doc-timeline",
        shortLabel: "Timeline & Export",
        heading: "Controls, Timeline & A4 Doctor PDF",
        visual: "timeline_chart",
        items: [
          {
            term: "Date Range (Presets & From – To) & Overlays",
            desc: "Select any range within the share scope and toggle air pressure (MSLP), acute meds/prophylaxis/reliefs, and nutrition/triggers.",
          },
          {
            term: "Export PDF Report, Prophylaxis & AI Appendix",
            desc: "Generates a print-ready A4 vector PDF (Page 1: patient header, prophylaxis summary incl. Aimovig responder & wearing-off, split migraine/headache KPIs, vector timeline with injection markers, head heatmap; Page 2+: regions × influences matrix, 7 weather baselines, altitude bands, 2h efficacy, time of day, 24h triggers, DMKG monthly table, episode log & optional AI appendix).",
          },
          {
            term: "End Session (top right)",
            desc: "Immediately logs out the doctor session (recommended on shared clinic computers).",
          },
        ],
      },
      {
        id: "doc-head",
        shortLabel: "Head Heatmap",
        heading: "Pain Localisation (Head Heatmap)",
        visual: "head_heatmap",
        items: [
          {
            term: "Frequency & Avg NRS per Region",
            desc: "External view (R = patient's right side, L = patient's left side). Click any episode or reading to inspect exact region levels (1–10) at that time.",
          },
        ],
      },
      {
        id: "doc-corr",
        shortLabel: "Correlations & MOH",
        heading: "Clinical Correlations, MOH & Notice",
        visual: "weather_3track_baserate",
        items: [
          {
            term: "MOH Thresholds (ICHD-3 8.2) & 2h Efficacy Analysis",
            desc: "Acute medication days are strictly separated into triptans/combos (< 10 days/month) vs. simple analgesics (< 15 days/month), excluding prophylaxis. Efficacy evaluates the IHS 2h endpoint (avg NRS drop, relief, 2h pain-freedom).",
          },
          {
            term: "Baselines & Patient Self-Reporting",
            desc: "Weather factors are normalised against overall period weather (Risk Ratio ×). This diary is not a medical device and serves as structured decision support in clinical consultation.",
          },
        ],
      },
    ],
  },

  settings: {
    title: "Help: Settings & Doctor Shares",
    intro:
      "Manage language, long-term prophylaxis, doctor shares, activity log, patient details for the PDF, default location, diary view, colour theme, tags, password, and accounts.",
    sections: [
      {
        id: "set-prophylaxis",
        shortLabel: "Prophylaxis / Injections",
        heading: "Long-Term Prophylaxis & Anti-Migraine Injections (e.g. Aimovig)",
        items: [
          {
            term: "Create a Prophylaxis Plan (Aimovig 70/140 mg, CGRP, Botox, Oral)",
            desc: "Store recurring preventive therapies with interval (e.g. every 28 days) and start date. One-tap templates include Aimovig (Erenumab) 70 mg / 140 mg, Ajovy, Emgality, and beta blockers.",
          },
          {
            term: "Log Doses & Injection Sites",
            desc: "Record each injection in 1 tap (date & site like left/right thigh). The app automatically computes next due date, before vs. during efficacy, 50% responder status, and wearing-off.",
          },
        ],
      },
      {
        id: "set-doctor",
        shortLabel: "Doctor Share",
        heading: "Doctor Access (Read-Only Link & PIN) & Access Log",
        visual: "doctor_share_card",
        items: [
          {
            term: "Create Link + PIN & Restrict Personal Areas per Doctor",
            desc: "Core clinical data (attacks, NRS, head regions, symptoms, meds/reliefs & weather/pressure) is always included. Personal areas (AI agent, nutrition & triggers, GPS/geo heatmap, personal notes, birth date in PDF) can be toggled off per doctor at creation or anytime later — enforced strictly server-side for Web, AI, and PDF.",
          },
          {
            term: "Activity & Doctor Access Log (incl. CSV Export)",
            desc: "Logs every action with second-level timestamps — including detailed doctor access events (link opens, failed PINs, viewed date ranges, PDF exports, IP & device).",
          },
        ],
      },
      {
        id: "set-diary",
        shortLabel: "Diary & Theme",
        heading: "Usability, History / Diary View & Appearance",
        visual: "diary_mode_switch",
        items: [
          {
            term: "Usability (Simple / Advanced / Pro)",
            desc: "Switches logging under “Now”: Simple = guided wizard, Advanced = compact single page, Pro = full detail view. Presentation only — your choice is saved per account and never changes any data.",
          },
          {
            term: "Pre-select frequent & recent tags",
            desc: "Optional switch: when on, the wizard already pre-selects your most frequent and most recently chosen medications/aids/nutrition/triggers (sorted by usage count). Any pre-selection can be un-ticked at any time — handy for recurring entries on the iPhone.",
          },
          {
            term: "Classic (List) vs. Diary (Calendar)",
            desc: "Switches the History tab between the classic list (default) and Diary mode (2-column Day calendar · Week book Mon–Wed/Thu–Sun · Month · Year · List).",
          },
          {
            term: "System / Dark / Light",
            desc: "Dark mode is especially gentle on the eyes during acute headaches or light sensitivity.",
          },
        ],
      },
      {
        id: "set-ai",
        shortLabel: "AI Agent",
        heading: "AI Causality Agent (Ollama · Gemini · Anthropic · ChatGPT)",
        visual: "ai_causality_panel",
        items: [
          {
            term: "Local Ollama (100% Private)",
            desc: "Connects to a local Ollama model running on your Mac / server (in Docker/OrbStack via http://host.docker.internal:11434). Click 'Test connection & load models' to auto-detect installed models — no data leaves your home network.",
          },
          {
            term: "Cloud API Keys (Gemini, Anthropic Claude, OpenAI / ChatGPT)",
            desc: "API keys are encrypted with AES-256-GCM in PostgreSQL and never sent back in plaintext. With cloud anonymisation enabled (default), name, birth date, and exact GPS locations are stripped before sending.",
          },
        ],
      },
      {
        id: "set-profile",
        shortLabel: "Profile, Location & Tags",
        heading: "Patient Details, Default Location, Tags & Accounts",
        items: [
          {
            term: "Patient Details (Name & optional Date of Birth)",
            desc: "Shown in the header of the exported doctor PDF for unambiguous chart filing.",
          },
          {
            term: "Default Location (Weather Fallback & Timeline)",
            desc: "Provides continuous hourly air pressure in the timeline and serves as fallback when GPS is off.",
          },
          {
            term: "Saved Tags, Password & Patient Accounts (Admin)",
            desc: "Click a tag to archive or reactivate it. Admins can create additional isolated accounts (e.g. for family members).",
          },
        ],
      },
    ],
  },

  auth: {
    title: "Help: Sign-In & Initial Setup",
    intro:
      "All your health data stays on your own server in your PostgreSQL database. There is no open public internet registration.",
    sections: [
      {
        id: "auth-fields",
        shortLabel: "Credentials",
        heading: "Fields & Security",
        items: [
          {
            term: "Username or Email",
            desc: "Your chosen login name or email address (letters, numbers, and @ . _ + - are allowed).",
          },
          {
            term: "Display Name (initial setup only)",
            desc: "Appears as the patient name in the app, doctor portal, and exported PDF report.",
          },
          {
            term: "Password & Rate Limiting",
            desc: "At least 8 characters, securely hashed with scrypt and protected against brute-force attempts.",
          },
          {
            term: "Default Weather Location (optional)",
            desc: "Type a city (e.g. Munich or London) or click 'Use GPS' — coordinates for automatic weather and air pressure are resolved automatically.",
          },
        ],
      },
    ],
  },

  doctor_pin: {
    title: "Help: Open Doctor Share",
    intro:
      "This personal share link grants time-limited read-only access to your patient's headache analytics.",
    sections: [
      {
        id: "docpin-info",
        shortLabel: "Access",
        heading: "Access Notes",
        visual: "doctor_share_card",
        items: [
          {
            term: "6-Digit Access PIN",
            desc: "Obtained directly from the patient. Entering the PIN unlocks the timeline, head heatmap, correlations, 2h efficacy analysis, and A4 PDF export.",
          },
          {
            term: "Privacy & Read-Only",
            desc: "Entries cannot be edited or deleted. Once expired or revoked, the link immediately stops working; all accesses are recorded in the patient's audit log.",
          },
        ],
      },
    ],
  },
};

const HELP_BY_LOCALE: Record<Locale, Record<HelpViewId, HelpTopic>> = {
  de: HELP_CONTENT_DE,
  en: HELP_CONTENT_EN,
};

interface ViewHelpButtonProps {
  view: HelpViewId;
  className?: string;
}

export function ViewHelpButton({ view, className = "" }: ViewHelpButtonProps) {
  const { locale, tr } = useI18n();
  const [open, setOpen] = useState(false);
  const topic = HELP_BY_LOCALE[locale][view];
  const docsUrl = `https://ziganow.github.io/kopfschmerz-tagebuch/${locale}/`;

  function jumpToSection(secId: string) {
    const el = document.getElementById(`help-sec-${secId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`${tr("Hilfe zu dieser Ansicht öffnen:", "Open help for this view:")} ${topic.title}`}
        title={tr("Hilfe & Erklärung dieser Ansicht", "Help & guide for this view")}
        className={`inline-flex items-center justify-center w-8 h-8 rounded-full bg-[var(--surface-elevated)] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--brand)] hover:border-[var(--brand)] transition shrink-0 ${className}`}
      >
        <HelpCircle className="w-4 h-4" />
      </button>

      <NativeDialog open={open} onClose={() => setOpen(false)} title={topic.title}>
        <div className="flex flex-col gap-5 text-xs leading-relaxed">
          <p className="text-[var(--text-muted)] text-sm">{topic.intro}</p>

          {/* Quick section jump navigation (when >= 2 sections) */}
          {topic.sections.length > 1 && (
            <nav
              aria-label={tr("Inhalt dieser Hilfe", "Contents of this help guide")}
              className="flex flex-wrap gap-1.5 pb-2 border-b border-[var(--border)]"
            >
              {topic.sections.map((sec) => (
                <button
                  key={`nav-${sec.id}`}
                  type="button"
                  onClick={() => jumpToSection(sec.id)}
                  className="rounded-full px-2.5 py-1 text-[11px] font-semibold bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)] hover:text-[var(--brand)] transition"
                >
                  {sec.shortLabel}
                </button>
              ))}
            </nav>
          )}

          {topic.sections.map((sec) => (
            <section
              key={sec.id}
              id={`help-sec-${sec.id}`}
              className="flex flex-col gap-2.5 scroll-mt-4"
            >
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--brand)]">
                {sec.heading}
              </h2>

              {sec.visual && <HelpVisual id={sec.visual} />}

              <dl className="flex flex-col gap-2">
                {sec.items.map((item) => (
                  <div
                    key={item.term}
                    className="rounded-xl p-3 bg-[var(--surface-elevated)] border border-[var(--border)]"
                  >
                    <dt className="font-semibold text-[var(--text)] mb-0.5">
                      {item.term}
                    </dt>
                    <dd className="text-[var(--text-muted)]">{item.desc}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
            <a
              href={docsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)] hover:text-[var(--brand)] transition"
            >
              <BookOpen className="w-3.5 h-3.5 text-[var(--brand)] shrink-0" />
              <span>{tr("Ausführliches Online-Handbuch", "Full Online Manual")}</span>
              <ExternalLink className="w-3 h-3 opacity-75 shrink-0" />
            </a>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-xl px-4 py-2 text-xs font-semibold bg-[var(--brand)] text-slate-950"
            >
              {tr("Verstanden", "Got it")}
            </button>
          </div>
        </div>
      </NativeDialog>
    </>
  );
}
