# Erste Schritte & iPhone-PWA

Dieses Kapitel begleitet dich von der ersten Anmeldung über die Installation als eigenständige App auf dem iPhone bis zur täglichen Navigation auf Desktop und Smartphone.

---

## 1. Ersteinrichtung & Anmeldung

Das Kopfschmerztagebuch ist bewusst **privat** aufgebaut: Es gibt keine offene Internet-Registrierung.

1. **Beim allerersten Start** auf einem neuen Server erscheint der Einrichtungs-Dialog für das **Admin-Konto**. Du wählst:
   - **Benutzername oder E-Mail** (erlaubt: Buchstaben, Zahlen sowie `@ . _ + -`),
   - **Anzeigename** (erscheint als Patientenname in der App, im Arzt-Portal und im PDF-Bericht),
   - **Passwort** (mindestens 8 Zeichen, sicher mit `scrypt` gehasht und gegen Brute-Force geschützt),
   - **Standard-Ort für Wetter** (optional, z. B. `Nürnberg` eintippen oder *„GPS nutzen“* anklicken).
2. **Bei jeder weiteren Anmeldung** loggst du dich mit Benutzername/E-Mail und Passwort ein. Die Sitzung bleibt über ein sicheres HTTP-only-Cookie aktiv.

:::{figure} ../_static/screenshots/01-login.png
:alt: Anmeldebildschirm des Kopfschmerztagebuchs
:class: doc-screenshot
:width: 100%

Der Anmeldebildschirm des Kopfschmerztagebuchs mit integrierter Hilfe-Schaltfläche (`?`) oben rechts.
:::

:::{tip}
**Standard-Ort unbedingt setzen:**
Auch wenn dein Smartphone bei einer Attacke GPS liefert, sorgt der hinterlegte **Standard-Ort** unter *Mehr → Standard-Ort* für einen lückenlosen stündlichen Meereshöhen-Luftdruckverlauf (MSLP) im Zeitstrahl — selbst an schmerzfreien Tagen oder wenn GPS gerade ausgeschaltet ist.
:::

---

## 2. Auf dem iPhone wie eine native App installieren (PWA)

Du benötigst weder den App Store noch ein kostenpflichtiges Apple Developer Account. Dank **Progressive Web App (PWA)** verhält sich das Kopfschmerztagebuch auf dem iPhone wie eine echte Vollbild-App mit eigenem App-Icon.

### Schritt-für-Schritt-Anleitung für iOS / Safari

1. Öffne deine HTTPS-Adresse (z. B. `https://kopf.nutria-hamlet.ts.net` im Produktivbetrieb oder `https://kopfschmerz.orb.local` lokal mit OrbStack) in **Safari** auf dem iPhone.
2. Melde dich einmalig mit deinem Konto an.
3. Tippe in der Safari-Leiste unten auf das **Teilen-Symbol** (Quadrat mit Pfeil nach oben).
4. Scrolle nach unten und tippe auf **„Zum Home-Bildschirm“**.
5. Bestätige oben rechts mit **„Hinzufügen“**.
6. Starte die App ab sofort direkt über das neue Icon auf deinem Home-Bildschirm.

:::{note}
**Warum HTTPS Pflicht ist:**
iOS erlaubt GPS-Standortabfragen (Geolocation) und PWA-Service-Worker aus Sicherheitsgründen nur über verschlüsselte HTTPS-Verbindungen. Sowohl Tailscale (`*.ts.net`) als auch OrbStack (`*.orb.local`) liefern gültiges HTTPS automatisch mit.
:::

Beim ersten Start einer Kopfschmerz-Episode fragt iOS einmalig nach der **Standortfreigabe**. Wähle **„Beim Verwenden der App erlauben“**, damit Standort, Höhe ü. NN und lokales Wetter künftig mit einem Tipp automatisch mitgespeichert werden.

:::{figure} ../_static/screenshots/11-mobile-now.png
:alt: Mobile PWA-Ansicht auf dem iPhone
:class: doc-screenshot-mobile

Die iPhone-PWA-Ansicht: Feste 4-Tab-Navigation oben (nie von der Safari-Leiste verdeckt), Live-Wetter, 1-Tipp-Start und schwebendes Profil-Icon links unten.
:::

---

## 3. Navigation: Desktop vs. Smartphone

Die App besteht aus **vier klar getrennten Hauptbereichen**, deren Layout sich automatisch an deinen Bildschirm anpasst:

| Tab | Funktion | Besonderheit |
| :--- | :--- | :--- |
| **Jetzt** | Akuterfassung, Wetter, Prophylaxe-Erinnerung & Schädel | Zeigt einen pulsierenden orangen Punkt (mobil: Badge `Aktiv (X/10)`), sobald eine Episode läuft |
| **Verlauf** / **Tagebuch** | Chronologisches Protokoll, Kalender & Nachtragen | Label wechselt automatisch auf **Tagebuch**, wenn unter *Mehr* der Tagebuch-Modus aktiv ist |
| **Auswertung** | Zeitstrahl, Heatmaps, Basisraten, KI-Agent & PDF | Merkt sich deine gewählten Filter, Überlagerungen und das Höhenprofil-Format |
| **Mehr** | Prophylaxe-Pläne, Arzt-Freigaben, KI-Setup, Tags & Konten | Zentrale Verwaltung aller persönlichen Einstellungen |

### Desktop-Ansicht
- **Linke Seitenleiste (`Sidebar`):** Zeigt das App-Logo, deinen Anzeigenamen, die 4 Haupt-Tabs und ganz unten das **Profil-Menü**.
- **Kontexthilfe (`?`):** Oben rechts in jeder Ansicht findest du ein kleines Fragezeichen-Icon. Es öffnet eine kompakte, bebilderte Schnellhilfe genau für die aktuelle Ansicht.

### Mobile-Ansicht (iPhone & Smartphones)
- **Feste Kopf-Navigation:** Die 4 Haupt-Tabs sitzen bewusst **oben** unterhalb der Statusleiste (Safe-Area-optimiert). So kollidiert kein Bedienelement mit der unteren Safari-Leiste oder dem iPhone Home-Indicator.
- **Live-Status-Badge:** Läuft gerade eine Attacke, erscheint oben rechts ein oranger Button `Aktiv (X/10)`, der dich aus jedem Tab mit einem Tipp zurück zur laufenden Attacke bringt.

---

## 4. Profil-Wechsler & Multi-User-Betrieb

Das Kopfschmerztagebuch unterstützt mehrere vollständig voneinander isolierte Nutzerkonten (z. B. Familienmitglieder oder ein separates Demo-Konto).

- **Wo finde ich den Profil-Wechsler?**
  - **Desktop:** Ganz unten links in der Seitenleiste.
  - **Mobil:** Als schwebender Avatar-Button **links unten** am Bildschirmrand.
- **Funktionen im Profil-Menü:**
  - Schneller Kontowechsel (sofern weitere Konten freigeschaltet sind),
  - Sicheres **Abmelden** (leert Sitzung und lokalen Zustand sauber, bevor ein anderer Nutzer übernimmt).

---

## 5. Dunkel- & Hell-Modus (Augenschonung bei Lichtempfindlichkeit)

Unter **Mehr → Erscheinungsbild** wählst du jederzeit zwischen drei Modi:

- **System** — folgt automatisch den Einstellungen deines iPhones, Macs oder PCs.
- **Dunkel** — reduzierter Kontrast und dunkle Flächen, speziell empfohlen bei akuter Migräne und **Photophobie** (Lichtempfindlichkeit).
- **Hell** — klassische helle Oberfläche, z. B. bei Tageslicht oder zur Vorbereitung von Ausdrucken.

:::{tip}
**Empfehlung für den Akutfall:**
Lasse die App auf **Dunkel** oder **System** eingestellt. Bei einer Migräne mit Lichtempfindlichkeit vermeidest du so grelles weißes Bildschirmlicht beim Starten oder Anpassen einer Episode.
:::
