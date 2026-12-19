# Quickstart & iPhone PWA

This chapter walks you through initial setup and sign-in, installing Headache Diary on your iPhone as a native-feeling Home Screen app, and navigating seamlessly on desktop and mobile.

---

## 1. First-Time Setup & Login

Headache Diary is **private by design**: there is no open public internet registration.

1. **On the very first launch** of a fresh server, the onboarding screen creates your **Admin account**:
   - **Username or Email** (letters, numbers, and `@ . _ + -`),
   - **Display Name** (shown as the patient name in the app, Doctor Portal, and PDF report),
   - **Password** (minimum 8 characters, securely hashed with `scrypt` and protected by rate limiting),
   - **Default Weather Location** (optional — type a city such as `Nürnberg` or click *“Use GPS”*).
2. **On subsequent visits**, simply sign in with your username/email and password. Sessions stay active via secure HTTP-only cookies.

:::{figure} ../_static/screenshots/01-login.png
:alt: Headache Diary login screen
:class: doc-screenshot
:width: 100%

The Headache Diary login screen with the built-in contextual help button (`?`) in the top-right corner.
:::

:::{tip}
**Always set a Default Location:**
Even though your phone captures GPS during an attack, setting a **Default Location** under *Settings → Default Location* ensures a continuous hourly Mean Sea Level Pressure (MSLP) curve on the timeline — including pain-free days and moments when GPS is turned off.
:::

---

## 2. Install on iPhone Like a Native App (PWA)

You do not need the App Store or a paid Apple Developer Account. As a **Progressive Web App (PWA)**, Headache Diary runs full-screen on iOS with its own Home Screen icon and GPS access.

### Step-by-Step for iOS / Safari

1. Open your HTTPS URL (for example `https://kopf.nutria-hamlet.ts.net` in production, or `https://kopfschmerz.orb.local` locally via OrbStack) in **Safari** on your iPhone.
2. Sign in once with your account.
3. Tap the **Share** icon in Safari’s bottom toolbar (square with an upward arrow).
4. Scroll down and tap **“Add to Home Screen”** (*Zum Home-Bildschirm*).
5. Confirm with **“Add”** in the top-right corner.
6. Launch the diary directly from your Home Screen icon from now on.

:::{note}
**Why HTTPS is mandatory:**
For privacy and security reasons, iOS only enables Geolocation (GPS) and PWA service workers over HTTPS. Both Tailscale (`*.ts.net`) and OrbStack (`*.orb.local`) provide valid HTTPS certificates automatically.
:::

The first time you start an attack, iOS asks once for **Location permission**. Choose **“Allow While Using App”** so your coordinates, elevation above sea level, and local weather are recorded automatically on every 1-tap start.

:::{figure} ../_static/screenshots/11-mobile-now.png
:alt: Mobile PWA view on iPhone
:class: doc-screenshot-mobile

The iPhone PWA view: fixed 4-tab top navigation (never hidden by Safari’s bottom bar), live weather, 1-tap start, and the floating Profile Switcher button at bottom-left.
:::

---

## 3. Desktop vs. Mobile Navigation

The app is organized into **four primary views** (German UI labels shown in brackets), automatically adapting to your screen size:

| Tab | Purpose | Special Behavior |
| :--- | :--- | :--- |
| **Now** (*Jetzt*) | Acute logging, live weather, prophylaxis reminder & head map | Displays a pulsing orange dot (mobile: `Aktiv (X/10)` pill) whenever an episode is running |
| **History / Diary** (*Verlauf / Tagebuch*) | Chronological log, calendar views & retroactive entry | Automatically switches label to *Tagebuch* when Diary Mode is enabled in Settings |
| **Analytics** (*Auswertung*) | Timeline, heatmaps, base rates, AI agent & A4 PDF | Remembers your preferred overlays, filters, and altitude chart mode |
| **More / Settings** (*Mehr*) | Prophylaxis plans, Doctor Portal, AI setup, tags & accounts | Central hub for all preferences and privacy controls |

### Desktop Layout
- **Left Sidebar:** Shows the app logo, your display name, the 4 main tabs, and the **Profile Menu** anchored at the bottom-left.
- **Contextual Help (`?`):** Every view has a `?` icon in the top-right corner that opens a concise, illustrated quick-reference dialog tailored to that screen.

### Mobile Layout (iPhone & Smartphones)
- **Fixed Top Navigation:** All 4 tabs sit intentionally at the **top** below the iOS status bar (safe-area aware) so they never collide with Safari’s bottom bar or the iPhone Home Indicator.
- **Live Active Badge:** When an attack is active, an orange `Aktiv (X/10)` button appears in the top-right header, letting you jump straight back to the ongoing attack from any tab.

---

## 4. Profile Switcher & Multi-User Support

Headache Diary supports multiple completely isolated user accounts (for instance, family members or a dedicated demo profile).

- **Where to find the Profile Switcher:**
  - **Desktop:** Bottom-left of the sidebar.
  - **Mobile:** Floating avatar button anchored at the **bottom-left corner** of the screen.
- **What you can do:**
  - Quickly switch between accounts (when enabled),
  - Sign out cleanly (clearing session cookies and cached UI state before another user logs in).

---

## 5. Dark & Light Mode (Eye Comfort for Photophobia)

Under **More → Appearance** (*Mehr → Erscheinungsbild*), switch anytime between:

- **System** — automatically mirrors your iPhone, Mac, or PC appearance.
- **Dark** (*Dunkel*) — low-glare dark surfaces specifically recommended during acute migraine and **photophobia** (light sensitivity).
- **Light** (*Hell*) — crisp bright surfaces for daylight viewing or preparing printed materials.

:::{tip}
**Acute Attack Tip:**
Keep the app on **Dark** or **System** so opening it in a darkened room during a migraine never blinds you with bright white glare.
:::
