# Projektprofil & Agenten-Setup (Kopfschmerztagebuch)

## 1. Projektkontext, Git & Stack
- **Typ / Komplexität:** Mittel–Komplex Full-Stack Webapp / PWA (Self-hosted, Multi-User, Client/Server)
- **Kurzbeschreibung:** Selbst gehostetes, neurologisch orientiertes Kopfschmerztagebuch (PWA für iPhone & Desktop) mit automatischem Wetter/MSLP/Höhe, interaktivem Schädel, Langzeit-Prophylaxe (z. B. Aimovig), Cannabis/CBD-2h-Wirkung, 2D-Korrelations-Heatmaps, KI-Neurologie-Agent, Arzt-Portal & A4-Vektor-PDF.
- **Git & Remote:** Lokal + GitHub (`https://github.com/ziganow/kopfschmerz-tagebuch.git`, Branch `main`; niemals ungefragt pushen)
- **Tech-Stack:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Drizzle ORM, PostgreSQL 16, Recharts, Leaflet, `@react-pdf/renderer`, Vitest, Docker / OrbStack, Tailscale
- **Wichtige Pfade:** `src/app/`, `src/components/`, `src/lib/`, `src/db/`, `src/__tests__/`, `scripts/`, `docs/`, `.github/workflows/`

## 2. Festgelegte Projekt-Agenten (intern über SPOC)
*(Der Nutzer kann diese Rollen vor jedem Auftrag übernehmen, abwählen, ergänzen oder stärker spezialisieren.)*

| Rolle | Verantwortlichkeit / Scope | Bevorzugtes Modell | Rechte |
| :--- | :--- | :--- | :--- |
| `browser` | Live-UI-Verifikation & echte Screenshots (`demo`-Account) | `inherit` | Read-only (Browser) |
| `sphinx-dokumenter` | Ausführliche zweisprachige Sphinx-Hilfe (`docs/de`, `docs/en`) | `inherit` | Write (`docs/`) |
| `security-auditor` | Schwachstellen-Analyse & exakte Lokalisierung (Web & API) | `inherit` | Read-only |
| `test-spezialist` | Unit-/Integrations-Tests & Testläufe (`src/__tests__/`) | `inherit` | Write (`src/__tests__/`) |
| `senior-neurologist` | Medizinisch-neurologische Prüfung (ICHD-3 / DMKG / DGN / SNOOP10) | `inherit` | Read-only |

## 3. Dokumentation, Tests & Handoffs
- **Basis-Doku:** `README.md` immer schlank aktuell halten (ohne eigenen Spezialisten).
- **Sphinx-Hilfe:** Format **MyST Markdown (`.md`)** | Theme **Furo** + **Mermaid (`sphinxcontrib-mermaid`)** | Pfad `docs/` | Sprachen **Deutsch & Englisch (`docs/de/`, `docs/en/`)** | GitHub Pages via `.github/workflows/docs.yml` | Queue: `docs/.sphinx-handoff.md`.
- **Testing:** Framework **Vitest** | Befehl `npx tsc --noEmit && npm test` | Queue: `tests/.test-handoff.md`.

## 4. Projekt-Konventionen & Qualitäts-Gates
- **Sprachen:** Code, Bezeichner, Kommentare und Tests auf **Englisch** (UI-Texte Deutsch); Sphinx-Hilfe zweisprachig **Deutsch & Englisch**.
- **Code-Qualität:** DRY, Clean Code, kein Dead Code, kleine fokussierte Dateien, geringe zyklomatische Komplexität, hohe Testabdeckung.
- **Datenschutz & Multi-Tenancy:** Strikte `user_id`-Isolation auf allen Tabellen (inkl. Wetterdaten); private Daten von Produktiv-Accounts niemals in Seeds, Logs oder Screenshots verwenden; keine Secrets committen.
- **Security-Gate:** Bei Auth-, Freigabe- oder API-Änderungen Schwachstellen über `security-auditor` lokalisieren.
