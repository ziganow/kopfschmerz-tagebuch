export interface PainLevelInfo {
  level: number;
  label: string;
  shortLabel: string;
  color: string;
  bgClass: string;
  textClass: string;
}

/** Validierte Numerische Rating-Skala (NRS 0–10) nach DGN / DMKG */
export const PAIN_LEVELS: Record<number, PainLevelInfo> = {
  0: {
    level: 0,
    label: "Keine Schmerzen",
    shortLabel: "Keine",
    color: "#22c55e",
    bgClass: "bg-emerald-500/20 border-emerald-500/40",
    textClass: "text-emerald-400",
  },
  1: {
    level: 1,
    label: "Sehr leicht",
    shortLabel: "Sehr leicht",
    color: "#84cc16",
    bgClass: "bg-lime-500/20 border-lime-500/40",
    textClass: "text-lime-400",
  },
  2: {
    level: 2,
    label: "Leicht",
    shortLabel: "Leicht",
    color: "#a3e635",
    bgClass: "bg-lime-500/20 border-lime-500/40",
    textClass: "text-lime-300",
  },
  3: {
    level: 3,
    label: "Leicht bis mäßig",
    shortLabel: "Leicht–Mäßig",
    color: "#eab308",
    bgClass: "bg-yellow-500/20 border-yellow-500/40",
    textClass: "text-yellow-300",
  },
  4: {
    level: 4,
    label: "Mäßig",
    shortLabel: "Mäßig",
    color: "#facc15",
    bgClass: "bg-yellow-500/20 border-yellow-500/40",
    textClass: "text-yellow-300",
  },
  5: {
    level: 5,
    label: "Mittelstark",
    shortLabel: "Mittel",
    color: "#f59e0b",
    bgClass: "bg-amber-500/20 border-amber-500/40",
    textClass: "text-amber-300",
  },
  6: {
    level: 6,
    label: "Mittelstark bis stark",
    shortLabel: "Mittel–Stark",
    color: "#f97316",
    bgClass: "bg-orange-500/20 border-orange-500/40",
    textClass: "text-orange-300",
  },
  7: {
    level: 7,
    label: "Stark",
    shortLabel: "Stark",
    color: "#ea580c",
    bgClass: "bg-orange-600/25 border-orange-500/50",
    textClass: "text-orange-300",
  },
  8: {
    level: 8,
    label: "Sehr stark",
    shortLabel: "Sehr stark",
    color: "#ef4444",
    bgClass: "bg-red-500/25 border-red-500/50",
    textClass: "text-red-300",
  },
  9: {
    level: 9,
    label: "Extrem stark",
    shortLabel: "Extrem",
    color: "#dc2626",
    bgClass: "bg-red-600/30 border-red-500/60",
    textClass: "text-red-200",
  },
  10: {
    level: 10,
    label: "Stärkste vorstellbare Schmerzen",
    shortLabel: "Maximal",
    color: "#991b1b",
    bgClass: "bg-rose-700/35 border-rose-500/70",
    textClass: "text-rose-200",
  },
};

export function getPainLevelInfo(level: number): PainLevelInfo {
  const clamped = Math.max(0, Math.min(10, Math.round(level)));
  return PAIN_LEVELS[clamped] ?? PAIN_LEVELS[5];
}

export type HeadRegionId =
  | "forehead"
  | "crown"
  | "temple_left"
  | "temple_right"
  | "eye_left"
  | "eye_right"
  | "sinus"
  | "jaw"
  | "occiput"
  | "occiput_left"
  | "occiput_right"
  | "occiput_base"
  | "neck";

export interface HeadRegionMeta {
  id: HeadRegionId;
  label: string;
  view: "front" | "back" | "both";
}

export const HEAD_REGIONS: HeadRegionMeta[] = [
  { id: "crown", label: "Scheitel / Oben", view: "both" },
  { id: "forehead", label: "Stirn", view: "front" },
  { id: "temple_left", label: "Schläfe links (deine linke Seite)", view: "front" },
  { id: "temple_right", label: "Schläfe rechts (deine rechte Seite)", view: "front" },
  { id: "eye_left", label: "Hinter linkem Auge", view: "front" },
  { id: "eye_right", label: "Hinter rechtem Auge", view: "front" },
  { id: "sinus", label: "Mittelgesicht / Wange", view: "front" },
  { id: "jaw", label: "Kiefer", view: "front" },
  { id: "occiput_left", label: "Hinterkopf links", view: "back" },
  { id: "occiput_right", label: "Hinterkopf rechts", view: "back" },
  { id: "occiput_base", label: "Subokzipital / Schädelbasis", view: "back" },
  { id: "occiput", label: "Hinterkopf", view: "back" },
  { id: "neck", label: "Nacken", view: "back" },
];

export const HEAD_REGION_MAP: Record<string, HeadRegionMeta> = Object.fromEntries(
  HEAD_REGIONS.map((r) => [r.id, r])
);

/** Kompakte Kurz-Labels für Tabellen, Chips & PDF */
export function getHeadRegionShortLabel(id: string): string {
  if (id === "temple_left") return "Schläfe links";
  if (id === "temple_right") return "Schläfe rechts";
  return HEAD_REGION_MAP[id]?.label ?? id;
}

/** Alle aktiven Kopf-Zonen für den Schnell-Button „Ganzer Kopf (diffus)“ */
export const WHOLE_HEAD_REGIONS: HeadRegionId[] = [
  "crown",
  "forehead",
  "temple_left",
  "temple_right",
  "occiput_left",
  "occiput_right",
  "occiput_base",
];

/** ICHD-3 / DMKG strukturierte Symptome & Schmerzcharakter (optional, 1-Tap) */
export interface ClinicalSymptomOption {
  id: string;
  group: "quality" | "associated" | "aura" | "autonomic" | "wellbeing";
  label: string;
}

export const CLINICAL_SYMPTOMS: ClinicalSymptomOption[] = [
  // Schmerzcharakter
  { id: "pulsating", group: "quality", label: "Pulsierend / pochend" },
  { id: "pressing", group: "quality", label: "Drückend / dumpf" },
  { id: "stabbing", group: "quality", label: "Stechend / bohrend" },
  { id: "electric", group: "quality", label: "Elektrisierend" },
  // Migräne-Begleitsymptome (ICHD-3)
  { id: "nausea", group: "associated", label: "Übelkeit" },
  { id: "vomiting", group: "associated", label: "Erbrechen" },
  { id: "photophobia", group: "associated", label: "Lichtempfindlichkeit" },
  { id: "phonophobia", group: "associated", label: "Lärmempfindlichkeit" },
  { id: "osmophobia", group: "associated", label: "Geruchsempfindlichkeit" },
  { id: "worse_activity", group: "associated", label: "Stärker bei Bewegung" },
  { id: "neck_stiffness", group: "associated", label: "Nackenverspannung" },
  { id: "fatigue", group: "associated", label: "Erschöpfung / Müdigkeit" },
  // Aura (ICHD-3)
  { id: "aura_visual", group: "aura", label: "Seh-Aura (Flimmern/Ausfall)" },
  { id: "aura_sensory", group: "aura", label: "Sensible / Sprach-Aura" },
  { id: "aura_motor", group: "aura", label: "Motorische Aura (Schwäche)" },
  { id: "aura_brainstem", group: "aura", label: "Hirnstamm-Aura (Schwindel/Doppeltsehen)" },
  { id: "aura_retinal", group: "aura", label: "Retinale Aura (einseitiger Sehverlust)" },
  // Autonome / Cluster-Symptome (ICHD-3 TAC)
  { id: "tearing_red_eye", group: "autonomic", label: "Tränendes / rotes Auge" },
  { id: "eyelid_edema", group: "autonomic", label: "Lidödem (geschwollenes Augenlid)" },
  { id: "nasal_congestion", group: "autonomic", label: "Verstopfte / laufende Nase" },
  { id: "facial_sweating", group: "autonomic", label: "Stirn-/Gesichtsschweiß" },
  { id: "flushing", group: "autonomic", label: "Gesichtsrötung / Flush" },
  { id: "ear_fullness", group: "autonomic", label: "Ohr-Völlegefühl" },
  { id: "miosis_ptosis", group: "autonomic", label: "Kleine Pupille / hängendes Lid" },
  { id: "restlessness", group: "autonomic", label: "Bewegungsunruhe" },
  // Befinden / körperlicher & emotionaler Zustand (Kontext)
  { id: "wb_stress", group: "wellbeing", label: "Stress / Anspannung" },
  { id: "wb_exhausted", group: "wellbeing", label: "Erschöpft / ausgelaugt" },
  { id: "wb_poor_sleep", group: "wellbeing", label: "Schlecht geschlafen" },
  { id: "wb_well_rested", group: "wellbeing", label: "Gut ausgeruht" },
  { id: "wb_relaxed", group: "wellbeing", label: "Entspannt" },
  { id: "wb_hungry", group: "wellbeing", label: "Hunger" },
  { id: "wb_dehydrated", group: "wellbeing", label: "Wenig getrunken / Durst" },
  { id: "wb_low_mood", group: "wellbeing", label: "Niedergeschlagen" },
  { id: "wb_screen_time", group: "wellbeing", label: "Viel Bildschirmzeit" },
  { id: "wb_exertion", group: "wellbeing", label: "Körperliche Anstrengung" },
];

export const CLINICAL_SYMPTOM_MAP: Record<string, ClinicalSymptomOption> = {
  ...Object.fromEntries(CLINICAL_SYMPTOMS.map((s) => [s.id, s])),
  // Kompatibilitäts-Alias für ältere/Seed-Einträge
  activity_worsening: {
    id: "activity_worsening",
    group: "associated",
    label: "Stärker bei Bewegung",
  },
};

/** Symptom group id shared by built-in ICHD-3 options and custom entries. */
export type SymptomGroup = ClinicalSymptomOption["group"];

const SYMPTOM_GROUPS: SymptomGroup[] = [
  "quality",
  "associated",
  "aura",
  "autonomic",
  "wellbeing",
];

/**
 * Custom symptoms are stored as plain strings in the episode's symptoms array.
 * To restore them into the right category after reload, they are encoded as
 * "custom:<group>:<text>".
 */
const CUSTOM_SYMPTOM_PREFIX = "custom:";

export function buildCustomSymptomId(group: SymptomGroup, text: string): string {
  return `${CUSTOM_SYMPTOM_PREFIX}${group}:${text}`;
}

/** Decodes a custom symptom id; returns null for built-in ICHD-3 ids. */
export function parseCustomSymptomId(
  id: string
): { group: SymptomGroup; text: string } | null {
  if (!id.startsWith(CUSTOM_SYMPTOM_PREFIX)) return null;
  const rest = id.slice(CUSTOM_SYMPTOM_PREFIX.length);
  const idx = rest.indexOf(":");
  if (idx < 0) return null;
  const group = rest.slice(0, idx) as SymptomGroup;
  const text = rest.slice(idx + 1);
  if (!SYMPTOM_GROUPS.includes(group) || !text) return null;
  return { group, text };
}

export type ImpairmentLevel = "none" | "mild" | "severe";

export const IMPAIRMENT_LABELS: Record<ImpairmentLevel, string> = {
  none: "Alltag möglich",
  mild: "Eingeschränkt",
  severe: "Bettruhe / AU",
};

/** Kopfschmerzart nach ICHD-3 (1-Tap-Auswahl, getrennt auswertbar) */
export type HeadacheType = "headache" | "migraine" | "migraine_aura" | "cluster";

export interface HeadacheTypeInfo {
  id: HeadacheType;
  label: string;
  shortLabel: string;
  color: string;
  badgeBg: string;
  description: string;
}

export const HEADACHE_TYPES: HeadacheTypeInfo[] = [
  {
    id: "headache",
    label: "Kopfschmerz",
    shortLabel: "Kopfschmerz",
    color: "#f97316",
    badgeBg: "bg-orange-500/15 border-orange-500/40 text-orange-300",
    description: "Normaler / Spannungskopfschmerz (beidseitig, drückend)",
  },
  {
    id: "migraine",
    label: "Migräne",
    shortLabel: "Migräne",
    color: "#d946ef",
    badgeBg: "bg-fuchsia-500/15 border-fuchsia-500/45 text-fuchsia-300",
    description: "Migräne ohne Aura (oft pochend, einseitig, Licht-/Lärmscheu, Übelkeit)",
  },
  {
    id: "migraine_aura",
    label: "Migräne mit Aura",
    shortLabel: "Migräne + Aura",
    color: "#a855f7",
    badgeBg: "bg-purple-500/15 border-purple-500/45 text-purple-300",
    description: "Migräne mit Seh-, Sensibilitäts- oder Sprach-Aura",
  },
  {
    id: "cluster",
    label: "Cluster",
    shortLabel: "Cluster",
    color: "#ef4444",
    badgeBg: "bg-red-500/15 border-red-500/45 text-red-300",
    description: "Streng einseitige, sehr heftige Schmerzattacke um das Auge",
  },
];

export const HEADACHE_TYPE_MAP: Record<HeadacheType, HeadacheTypeInfo> =
  Object.fromEntries(HEADACHE_TYPES.map((t) => [t.id, t])) as Record<
    HeadacheType,
    HeadacheTypeInfo
  >;

export function normalizeHeadacheType(raw?: string | null): HeadacheType {
  if (raw === "migraine" || raw === "migraine_aura" || raw === "cluster") {
    return raw;
  }
  return "headache";
}

export function isMigraineType(raw?: string | null): boolean {
  return raw === "migraine" || raw === "migraine_aura";
}

/** Langzeit-Prophylaxe & Anti-Migräne-Spritzen (CGRP-Antikörper, Botox, orale Prophylaxe) */
export type ProphylaxisCategory =
  | "cgrp_injection"
  | "oral_daily"
  | "botox"
  | "infusion"
  | "supplement"
  | "other";

export const PROPHYLAXIS_CATEGORY_LABELS: Record<ProphylaxisCategory, string> = {
  cgrp_injection: "CGRP-Spritze (Antikörper)",
  oral_daily: "Tägliche Prophylaxe (Tablette)",
  botox: "Botulinumtoxin (Botox)",
  infusion: "Infusion (z. B. Vyepti)",
  supplement: "Supplement / Mikronährstoff",
  other: "Sonstige Langzeit-Therapie",
};

export interface ProphylaxisPreset {
  name: string;
  category: ProphylaxisCategory;
  dosage: string;
  intervalDays: number;
  intervalLabel: string;
}

export const PROPHYLAXIS_PRESETS: ProphylaxisPreset[] = [
  {
    name: "Aimovig (Erenumab)",
    category: "cgrp_injection",
    dosage: "70 mg",
    intervalDays: 28,
    intervalLabel: "alle 28 Tage (monatlich)",
  },
  {
    name: "Aimovig (Erenumab)",
    category: "cgrp_injection",
    dosage: "140 mg",
    intervalDays: 28,
    intervalLabel: "alle 28 Tage (monatlich)",
  },
  {
    name: "Ajovy (Fremanezumab)",
    category: "cgrp_injection",
    dosage: "225 mg",
    intervalDays: 30,
    intervalLabel: "monatlich",
  },
  {
    name: "Emgality (Galcanezumab)",
    category: "cgrp_injection",
    dosage: "120 mg",
    intervalDays: 30,
    intervalLabel: "monatlich",
  },
  {
    name: "Vyepti (Eptinezumab)",
    category: "infusion",
    dosage: "100 mg",
    intervalDays: 84,
    intervalLabel: "alle 12 Wochen",
  },
  {
    name: "Botulinumtoxin A (Botox)",
    category: "botox",
    dosage: "155–195 E",
    intervalDays: 84,
    intervalLabel: "alle 12 Wochen",
  },
  {
    name: "Metoprolol / Propranolol",
    category: "oral_daily",
    dosage: "50 mg",
    intervalDays: 1,
    intervalLabel: "täglich",
  },
  {
    name: "Topiramat",
    category: "oral_daily",
    dosage: "50 mg",
    intervalDays: 1,
    intervalLabel: "täglich",
  },
  {
    name: "Amitriptylin",
    category: "oral_daily",
    dosage: "25 mg",
    intervalDays: 1,
    intervalLabel: "täglich (abends)",
  },
  {
    name: "Magnesium (Prophylaxe)",
    category: "supplement",
    dosage: "400 mg",
    intervalDays: 1,
    intervalLabel: "täglich",
  },
  {
    name: "Medizinisches Cannabis (THC/CBD-Extrakt)",
    category: "oral_daily",
    dosage: "5 mg THC / 5 mg CBD",
    intervalDays: 1,
    intervalLabel: "täglich / nach Plan",
  },
  {
    name: "CBD-Öl (Prophylaxe)",
    category: "supplement",
    dosage: "25 mg",
    intervalDays: 1,
    intervalLabel: "täglich",
  },
];

export const INJECTION_SITES = [
  "Oberschenkel links",
  "Oberschenkel rechts",
  "Bauch links",
  "Bauch rechts",
  "Oberarm links",
  "Oberarm rechts",
];

export type TagCategory =
  | "medication"
  | "prophylaxis"
  | "relief"
  | "nutrition"
  | "trigger";

export const TAG_CATEGORY_LABELS: Record<TagCategory, string> = {
  medication: "Akutmedikation (Schmerzmittel / Triptane)",
  prophylaxis: "Prophylaxe & Supplemente (kein MOH)",
  relief: "Weitere Hilfen & Maßnahmen",
  nutrition: "Ernährung & Getränke",
  trigger: "Schlaf & mögliche Auslöser",
};

/** MOH-Klassifikation nach ICHD-3 8.2 & DGN/DMKG-Leitlinie */
export type MohDrugClass = "triptan_combo" | "simple_analgesic" | "non_moh";

export function classifyMedicationMoh(
  label: string,
  category: TagCategory
): MohDrugClass {
  if (category !== "medication") return "non_moh";
  const lower = label.toLowerCase();

  // Nicht MOH-auslösend nach ICHD-3 8.2 (Prophylaxe / Supplemente / Antiemetika / Gepante / Cannabinoide separat)
  if (
    lower.includes("magnesium") ||
    lower.includes("riboflavin") ||
    lower.includes("vitamin b2") ||
    lower.includes("q10") ||
    lower.includes("mcp") ||
    lower.includes("metoclopramid") ||
    lower.includes("domperidon") ||
    lower.includes("rimegepant") ||
    lower.includes("pfefferminz") ||
    lower.includes("cannabis") ||
    lower.includes("cbd") ||
    lower.includes("thc") ||
    lower.includes("dronabinol") ||
    lower.includes("nabiximols") ||
    lower.includes("sativex") ||
    lower.includes("hanf") ||
    lower.includes("marihuana")
  ) {
    return "non_moh";
  }

  // 10-Tage-Regel: Triptane, Kombinationsanalgetika (z.B. ASS+Para+Koffein), Opioide, Ergotamine
  if (
    lower.includes("triptan") ||
    lower.includes("kombi") ||
    lower.includes("thomapyrin") ||
    lower.includes("koffein") ||
    lower.includes("opioid") ||
    lower.includes("tramadol") ||
    lower.includes("tilidin") ||
    lower.includes("codein") ||
    lower.includes("ergot")
  ) {
    return "triptan_combo";
  }

  // 15-Tage-Regel: Einfache Analgetika / NSAR (Ibuprofen, Paracetamol, ASS, Naproxen, Metamizol, Diclofenac)
  return "simple_analgesic";
}

export interface DefaultTagSeed {
  category: TagCategory;
  name: string;
  defaultDosage?: string;
}

export const DEFAULT_TAGS: DefaultTagSeed[] = [
  // Akutmedikation (DGN/DMKG-Standarddosierungen für Erwachsene)
  { category: "medication", name: "Ibuprofen", defaultDosage: "400 mg" },
  { category: "medication", name: "Paracetamol", defaultDosage: "1000 mg" },
  { category: "medication", name: "ASS (z. B. Aspirin)", defaultDosage: "1000 mg" },
  { category: "medication", name: "Naproxen", defaultDosage: "500 mg" },
  { category: "medication", name: "Metamizol (Novaminsulfon)", defaultDosage: "500 mg" },
  { category: "medication", name: "Sumatriptan", defaultDosage: "50 mg" },
  { category: "medication", name: "Naratriptan", defaultDosage: "2,5 mg" },
  { category: "medication", name: "Almotriptan", defaultDosage: "12,5 mg" },
  { category: "medication", name: "Rizatriptan", defaultDosage: "10 mg" },
  { category: "medication", name: "Zolmitriptan", defaultDosage: "2,5 mg" },
  { category: "medication", name: "Kombi-Analgetikum (ASS/Para/Koffein)", defaultDosage: "1 Tbl." },
  { category: "medication", name: "MCP (Metoclopramid)", defaultDosage: "10 mg" },
  // Prophylaxe & Supplemente (zählen NICHT als Akutmedikationstage!)
  { category: "prophylaxis", name: "Magnesium", defaultDosage: "400 mg" },
  { category: "prophylaxis", name: "Vitamin B2 (Riboflavin)", defaultDosage: "400 mg" },
  { category: "prophylaxis", name: "Coenzym Q10", defaultDosage: "300 mg" },
  // Weitere Hilfen & Maßnahmen (werden ebenfalls in der 2h-Schmerzreduktions-Analyse ausgewertet)
  { category: "relief", name: "Medizinisches Cannabis (THC/CBD)", defaultDosage: "5 mg / 2 Züge" },
  { category: "relief", name: "CBD-Öl", defaultDosage: "20 mg" },
  { category: "relief", name: "Hinlegen / Ruhe" },
  { category: "relief", name: "Dunkler Raum" },
  { category: "relief", name: "Kühlen / Kühlpad" },
  { category: "relief", name: "Pfefferminzöl (10% lokal)" },
  { category: "relief", name: "Viel Wasser getrunken" },
  { category: "relief", name: "Kaffee / Espresso (als Hilfe)" },
  { category: "relief", name: "Frische Luft / Spaziergang" },
  { category: "relief", name: "Nacken dehnen / Wärme" },
  // Ernährung & Getränke
  { category: "nutrition", name: "Alkohol" },
  { category: "nutrition", name: "Koffeinentzug / später Kaffee" },
  { category: "nutrition", name: "Wenig getrunken" },
  { category: "nutrition", name: "Mahlzeit ausgelassen" },
  { category: "nutrition", name: "Schokolade / Süßes" },
  { category: "nutrition", name: "Käse / Histamin" },
  // Schlaf & mögliche Auslöser
  { category: "trigger", name: "Schlecht geschlafen" },
  { category: "trigger", name: "Wenig Schlaf" },
  { category: "trigger", name: "Stress" },
  { category: "trigger", name: "Stressabfall / Entspannung" },
  { category: "trigger", name: "Menstruation / Zyklus" },
  { category: "trigger", name: "Lange Bildschirmzeit" },
  { category: "trigger", name: "Nackenverspannung" },
  { category: "trigger", name: "Wetterumschwung" },
  { category: "trigger", name: "Grelles Licht / Flackerlicht" },
  { category: "trigger", name: "Starke Gerüche / Parfüm" },
  { category: "trigger", name: "Körperliche Anstrengung" },
];

export type WeatherConditionKey =
  | "sun"
  | "partly_cloudy"
  | "cloudy"
  | "fog"
  | "rain"
  | "snow"
  | "storm";

export interface WeatherCodeInfo {
  condition: WeatherConditionKey;
  label: string;
  emoji: string;
}

export function interpretWmoCode(code: number | null | undefined): WeatherCodeInfo {
  if (code == null) {
    return { condition: "cloudy", label: "Unbekannt", emoji: "☁️" };
  }
  if (code === 0 || code === 1) {
    return { condition: "sun", label: "Sonnig", emoji: "☀️" };
  }
  if (code === 2) {
    return { condition: "partly_cloudy", label: "Leicht bewölkt", emoji: "⛅" };
  }
  if (code === 3) {
    return { condition: "cloudy", label: "Bewölkt", emoji: "☁️" };
  }
  if (code === 45 || code === 48) {
    return { condition: "fog", label: "Nebel", emoji: "🌫️" };
  }
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return { condition: "rain", label: "Regen", emoji: "🌧️" };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { condition: "snow", label: "Schnee", emoji: "❄️" };
  }
  if (code >= 95) {
    return { condition: "storm", label: "Gewitter", emoji: "⛈️" };
  }
  return { condition: "cloudy", label: "Bewölkt", emoji: "☁️" };
}

export type PressureSystem = "high" | "normal" | "low";

export function classifyPressure(pressureHpa: number | null | undefined): {
  system: PressureSystem;
  label: string;
} {
  if (pressureHpa == null) {
    return { system: "normal", label: "Unbekannt" };
  }
  if (pressureHpa >= 1020) {
    return { system: "high", label: "Hochdruck" };
  }
  if (pressureHpa <= 1005) {
    return { system: "low", label: "Tiefdruck" };
  }
  return { system: "normal", label: "Normaldruck" };
}

export function classifyPressureTrend(delta3h: number | null | undefined): string {
  if (delta3h == null) return "stabil";
  if (delta3h <= -3) return "stark fallend";
  if (delta3h <= -1) return "fallend";
  if (delta3h >= 3) return "stark steigend";
  if (delta3h >= 1) return "steigend";
  return "stabil";
}
