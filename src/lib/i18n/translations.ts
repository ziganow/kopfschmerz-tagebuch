/**
 * Multilingual UI strings for DE / EN.
 * Access via useI18n().tr() or pickLocale() + translations object.
 */

import { type Locale } from "./types";

export type TranslationKey = keyof typeof TRANSLATIONS.de;

export const TRANSLATIONS = {
  de: {
    // Common UI
    "ui.close": "Schließen",
    "ui.cancel": "Abbrechen",
    "ui.save": "Speichern",
    "ui.delete": "Löschen",
    "ui.edit": "Bearbeiten",
    "ui.add": "Hinzufügen",
    "ui.back": "Zurück",
    "ui.loading": "Lädt...",
    "ui.error": "Fehler",
    "ui.success": "Erfolg",

    // Auth & Account
    "auth.username": "Nutzername",
    "auth.password": "Passwort",
    "auth.login": "Anmelden",
    "auth.logout": "Abmelden",
    "auth.register": "Registrieren",
    "auth.enterPassword": "Passwort eingeben",
    "auth.invalidCredentials": "Ungültige Anmeldedaten",

    // Profile Menu
    "profile.myAccount": "Mein Konto",
    "profile.switchAccount": "Konto wechseln",
    "profile.settings": "Einstellungen",
    "profile.defaultLocation": "Standard-Ort",
    "profile.language": "Sprache",
    "profile.logout": "Abmelden",

    // Pain Tracking
    "pain.title": "Kopfschmerz",
    "pain.startEpisode": "Episode starten",
    "pain.stopEpisode": "Episode beenden",
    "pain.levels.none": "Keine",
    "pain.levels.light": "Leicht",
    "pain.levels.mild": "Mäßig",
    "pain.levels.moderate": "Mittel–Stark",
    "pain.levels.severe": "Sehr stark",
    "pain.levels.maximum": "Stärkste",
    "pain.intensity": "Schmerzstärke",
    "pain.location": "Schmerzort",
    "pain.type": "Kopfschmerztyp",
    "pain.headache": "Kopfschmerz",
    "pain.migraine": "Migräne",
    "pain.migraineAura": "Migräne + Aura",
    "pain.cluster": "Cluster",

    // Prophylaxis
    "prophylaxis.title": "Langzeit-Prophylaxe",
    "prophylaxis.medication": "Medikament",
    "prophylaxis.dose": "Dosis",
    "prophylaxis.injectionSite": "Injektionsstelle",
    "prophylaxis.nextDue": "Nächste Fällig",
    "prophylaxis.addInjection": "Injektion hinzufügen",
    "prophylaxis.example": "z. B. Aimovig (Erenumab)",
    "prophylaxis.exampleDose": "z. B. 70 mg oder 140 mg",

    // Cannabis & Acute Treatment
    "cannabis.title": "Cannabis / CBD",
    "cannabis.thc": "THC-Gehalt",
    "cannabis.cbd": "CBD-Gehalt",
    "cannabis.administration": "Verabreichung",
    "cannabis.startTime": "Startzeit",
    "cannabis.relief": "Schmerzlinderung (2h)",

    // Analytics & Reports
    "analytics.title": "Auswertung",
    "analytics.heatmap": "2D-Heatmap",
    "analytics.timeline": "Zeitstrahl",
    "analytics.statistics": "Statistiken",
    "analytics.weatherImpact": "Wetter-Einfluss",
    "analytics.pdf": "PDF-Bericht",

    // Doctor Portal
    "doctor.title": "Arzt-Portal",
    "doctor.accessLog": "Zugriffs-Log",
    "doctor.shareLink": "Freigabe-Link",
    "doctor.pin": "6-stellige PIN",
    "doctor.allAccess": "Alle Zugriffe",
    "doctor.doctorAccess": "Arzt-Zugriffe",
    "doctor.diaryAccess": "Tagebuch",

    // Diary & History
    "diary.title": "Tagebuch",
    "diary.today": "Heute",
    "diary.thisWeek": "Diese Woche",
    "diary.thisMonth": "Dieser Monat",
    "diary.list": "Liste",
    "diary.calendar": "Kalender",
    "diary.year": "Jahr",

    // Settings
    "settings.title": "Einstellungen",
    "settings.theme": "Design",
    "settings.light": "Hell",
    "settings.dark": "Dunkel",
    "settings.system": "System",
    "settings.language": "Sprache",
    "settings.notifications": "Benachrichtigungen",
    "settings.privacy": "Datenschutz",

    // Activity Log
    "log.allActivities": "Alle Aktivitäten",
    "log.total": "Insgesamt",
    "log.type": "Typ",

    // Errors & Messages
    "error.loadingFailed": "Laden fehlgeschlagen",
    "error.saveFailed": "Speichern fehlgeschlagen",
    "error.unauthorized": "Nicht berechtigt",
    "error.notFound": "Nicht gefunden",
    "error.tryAgain": "Erneut versuchen",

    // Help & Documentation
    "help.view": "Hilfe anzeigen",
    "help.documentation": "Dokumentation",
    "help.guide": "Benutzerhandbuch",
  },
  en: {
    // Common UI
    "ui.close": "Close",
    "ui.cancel": "Cancel",
    "ui.save": "Save",
    "ui.delete": "Delete",
    "ui.edit": "Edit",
    "ui.add": "Add",
    "ui.back": "Back",
    "ui.loading": "Loading...",
    "ui.error": "Error",
    "ui.success": "Success",

    // Auth & Account
    "auth.username": "Username",
    "auth.password": "Password",
    "auth.login": "Login",
    "auth.logout": "Logout",
    "auth.register": "Register",
    "auth.enterPassword": "Enter password",
    "auth.invalidCredentials": "Invalid credentials",

    // Profile Menu
    "profile.myAccount": "My Account",
    "profile.switchAccount": "Switch Account",
    "profile.settings": "Settings",
    "profile.defaultLocation": "Default Location",
    "profile.language": "Language",
    "profile.logout": "Logout",

    // Pain Tracking
    "pain.title": "Headache",
    "pain.startEpisode": "Start Episode",
    "pain.stopEpisode": "Stop Episode",
    "pain.levels.none": "None",
    "pain.levels.light": "Light",
    "pain.levels.mild": "Mild",
    "pain.levels.moderate": "Moderate–Severe",
    "pain.levels.severe": "Very Severe",
    "pain.levels.maximum": "Maximum",
    "pain.intensity": "Pain Intensity",
    "pain.location": "Pain Location",
    "pain.type": "Headache Type",
    "pain.headache": "Headache",
    "pain.migraine": "Migraine",
    "pain.migraineAura": "Migraine + Aura",
    "pain.cluster": "Cluster",

    // Prophylaxis
    "prophylaxis.title": "Long-Term Prophylaxis",
    "prophylaxis.medication": "Medication",
    "prophylaxis.dose": "Dose",
    "prophylaxis.injectionSite": "Injection Site",
    "prophylaxis.nextDue": "Next Due",
    "prophylaxis.addInjection": "Add Injection",
    "prophylaxis.example": "e.g. Aimovig (Erenumab)",
    "prophylaxis.exampleDose": "e.g. 70 mg or 140 mg",

    // Cannabis & Acute Treatment
    "cannabis.title": "Cannabis / CBD",
    "cannabis.thc": "THC Content",
    "cannabis.cbd": "CBD Content",
    "cannabis.administration": "Administration",
    "cannabis.startTime": "Start Time",
    "cannabis.relief": "Pain Relief (2h)",

    // Analytics & Reports
    "analytics.title": "Analytics",
    "analytics.heatmap": "2D Heatmap",
    "analytics.timeline": "Timeline",
    "analytics.statistics": "Statistics",
    "analytics.weatherImpact": "Weather Impact",
    "analytics.pdf": "PDF Report",

    // Doctor Portal
    "doctor.title": "Doctor Portal",
    "doctor.accessLog": "Access Log",
    "doctor.shareLink": "Share Link",
    "doctor.pin": "6-digit PIN",
    "doctor.allAccess": "All Access",
    "doctor.doctorAccess": "Doctor Access",
    "doctor.diaryAccess": "Diary",

    // Diary & History
    "diary.title": "Diary",
    "diary.today": "Today",
    "diary.thisWeek": "This Week",
    "diary.thisMonth": "This Month",
    "diary.list": "List",
    "diary.calendar": "Calendar",
    "diary.year": "Year",

    // Settings
    "settings.title": "Settings",
    "settings.theme": "Theme",
    "settings.light": "Light",
    "settings.dark": "Dark",
    "settings.system": "System",
    "settings.language": "Language",
    "settings.notifications": "Notifications",
    "settings.privacy": "Privacy",

    // Activity Log
    "log.allActivities": "All Activities",
    "log.total": "Total",
    "log.type": "Type",

    // Errors & Messages
    "error.loadingFailed": "Loading failed",
    "error.saveFailed": "Save failed",
    "error.unauthorized": "Unauthorized",
    "error.notFound": "Not found",
    "error.tryAgain": "Try again",

    // Help & Documentation
    "help.view": "View Help",
    "help.documentation": "Documentation",
    "help.guide": "User Guide",
  },
} as const;

export function getTranslation(locale: Locale, key: TranslationKey): string {
  return TRANSLATIONS[locale][key];
}
