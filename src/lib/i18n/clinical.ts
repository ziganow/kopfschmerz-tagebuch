import {
  CLINICAL_SYMPTOM_MAP,
  getPainLevelInfo,
  HEAD_REGION_MAP,
  HEADACHE_TYPE_MAP,
  IMPAIRMENT_LABELS,
  interpretWmoCode,
  parseCustomSymptomId,
  PROPHYLAXIS_CATEGORY_LABELS,
  TAG_CATEGORY_LABELS,
  type HeadacheType,
  type ImpairmentLevel,
  type PressureSystem,
  type ProphylaxisCategory,
  type TagCategory,
} from "@/lib/constants";
import type { Locale } from "./types";

/**
 * Localized clinical labels (pain levels, head regions, headache types,
 * ICHD-3 symptoms, weather/pressure states, prophylaxis, and seeded default tags).
 */

const PAIN_LEVEL_EN: Record<number, { label: string; description: string }> = {
  0: { label: "No pain", description: "Pain-free / subsided" },
  1: { label: "Very mild", description: "Barely noticeable" },
  2: { label: "Mild", description: "Mild, hardly distracting" },
  3: { label: "Mild–moderate", description: "Noticeable, daily life easily possible" },
  4: { label: "Moderate", description: "Distracting, daily life possible" },
  5: { label: "Moderately strong", description: "Clearly impairs concentration" },
  6: { label: "Moderate–severe", description: "Daily activities noticeably limited" },
  7: { label: "Severe", description: "Rest needed, daily life strongly impaired" },
  8: { label: "Very severe", description: "Hardly able to continue activities" },
  9: { label: "Extremely severe", description: "Barely bearable" },
  10: { label: "Worst imaginable", description: "Worst imaginable pain" },
};

export function getPainLevelInfoLoc(level: number, locale: Locale) {
  const base = getPainLevelInfo(level);
  if (locale === "de") return base;
  const en = PAIN_LEVEL_EN[base.level];
  return en ? { ...base, label: en.label, description: en.description } : base;
}

const HEAD_REGION_EN: Record<string, { label: string; short: string }> = {
  crown: { label: "Crown / Top", short: "Crown" },
  forehead: { label: "Forehead", short: "Forehead" },
  temple_left: { label: "Left temple (your left side)", short: "Left temple" },
  temple_right: { label: "Right temple (your right side)", short: "Right temple" },
  eye_left: { label: "Behind left eye", short: "Left eye" },
  eye_right: { label: "Behind right eye", short: "Right eye" },
  sinus: { label: "Midface / Cheek / Sinus", short: "Sinus / Cheek" },
  jaw: { label: "Jaw", short: "Jaw" },
  occiput_left: { label: "Back of head (left)", short: "Occiput L" },
  occiput_right: { label: "Back of head (right)", short: "Occiput R" },
  occiput_base: { label: "Suboccipital / Skull base", short: "Skull base" },
  occiput: { label: "Back of head", short: "Occiput" },
  neck: { label: "Neck", short: "Neck" },
};

const HEAD_REGION_SHORT_DE: Record<string, string> = {
  forehead: "Stirn",
  crown: "Scheitel",
  temple_right: "Schläfe R",
  temple_left: "Schläfe L",
  eye_right: "Auge R",
  eye_left: "Auge L",
  sinus: "Nebenhöhlen",
  jaw: "Kiefer",
  occiput_left: "Hinterkopf L",
  occiput_right: "Hinterkopf R",
  occiput_base: "Schädelbasis",
  occiput: "Hinterkopf",
  neck: "Nacken",
};

export function getHeadRegionLabelLoc(
  id: string,
  locale: Locale,
  short = false
): string {
  if (locale === "en") {
    const en = HEAD_REGION_EN[id];
    if (en) return short ? en.short : en.label;
    return id;
  }
  if (short && HEAD_REGION_SHORT_DE[id]) return HEAD_REGION_SHORT_DE[id];
  return HEAD_REGION_MAP[id]?.label ?? id;
}

const HEADACHE_TYPE_EN: Record<
  HeadacheType,
  { label: string; shortLabel: string; description: string }
> = {
  headache: {
    label: "Headache",
    shortLabel: "Headache",
    description: "Tension / standard headache (bilateral, pressing)",
  },
  migraine: {
    label: "Migraine",
    shortLabel: "Migraine",
    description: "Migraine without aura (pulsating, unilateral, photophobia/nausea)",
  },
  migraine_aura: {
    label: "Migraine with Aura",
    shortLabel: "Migraine + Aura",
    description: "Migraine with visual, sensory, or speech aura",
  },
  cluster: {
    label: "Cluster Headache",
    shortLabel: "Cluster",
    description: "Severe unilateral orbital/periorbital pain with autonomic signs",
  },
};

export function getHeadacheTypeLoc(id: HeadacheType, locale: Locale) {
  const base = HEADACHE_TYPE_MAP[id] ?? HEADACHE_TYPE_MAP.headache;
  if (locale === "de") return base;
  const en = HEADACHE_TYPE_EN[id] ?? HEADACHE_TYPE_EN.headache;
  return { ...base, ...en };
}

const SYMPTOM_EN: Record<string, string> = {
  pulsating: "Pulsating / throbbing",
  pressing: "Pressing / dull",
  stabbing: "Stabbing / piercing",
  electric: "Electric-shock-like",
  nausea: "Nausea",
  vomiting: "Vomiting",
  photophobia: "Light sensitivity",
  phonophobia: "Sound sensitivity",
  osmophobia: "Smell sensitivity",
  worse_activity: "Worse with activity",
  activity_worsening: "Worse with activity",
  neck_stiffness: "Neck tension / stiffness",
  fatigue: "Fatigue / exhaustion",
  aura_visual: "Visual aura (flickering / blind spot)",
  aura_sensory: "Sensory / speech aura",
  aura_motor: "Motor aura (weakness)",
  aura_brainstem: "Brainstem aura (dizziness / double vision)",
  aura_retinal: "Retinal aura (monocular vision loss)",
  tearing_red_eye: "Tearing / red eye",
  eyelid_edema: "Eyelid swelling / oedema",
  nasal_congestion: "Nasal congestion / rhinorrhoea",
  facial_sweating: "Forehead / facial sweating",
  flushing: "Facial flushing",
  ear_fullness: "Ear fullness",
  miosis_ptosis: "Small pupil / drooping eyelid",
  restlessness: "Restlessness / agitation",
  wb_stress: "Stress / tension",
  wb_exhausted: "Exhausted / drained",
  wb_poor_sleep: "Slept poorly",
  wb_well_rested: "Well rested",
  wb_relaxed: "Relaxed",
  wb_hungry: "Hungry",
  wb_dehydrated: "Low fluid intake / thirsty",
  wb_low_mood: "Low mood",
  wb_screen_time: "Long screen time",
  wb_exertion: "Physical exertion",
};

export function getSymptomLabelLoc(id: string, locale: Locale): string {
  const custom = parseCustomSymptomId(id);
  if (custom) return custom.text;
  if (locale === "en") return SYMPTOM_EN[id] ?? CLINICAL_SYMPTOM_MAP[id]?.label ?? id;
  return CLINICAL_SYMPTOM_MAP[id]?.label ?? id;
}

const IMPAIRMENT_EN: Record<ImpairmentLevel, string> = {
  none: "Daily life possible",
  mild: "Limited",
  severe: "Bed rest / sick leave",
};

export function getImpairmentLabelLoc(
  level: ImpairmentLevel,
  locale: Locale
): string {
  return locale === "en" ? IMPAIRMENT_EN[level] : IMPAIRMENT_LABELS[level];
}

const TAG_CAT_EN: Record<TagCategory, string> = {
  medication: "Acute medication (Analgesics / Triptans)",
  prophylaxis: "Prophylaxis & supplements (non-MOH)",
  relief: "Other reliefs & measures",
  nutrition: "Nutrition & drinks",
  trigger: "Sleep & possible triggers",
};

export function getTagCategoryLabelLoc(cat: TagCategory, locale: Locale): string {
  return locale === "en" ? TAG_CAT_EN[cat] : TAG_CATEGORY_LABELS[cat];
}

const PROPH_CAT_EN: Record<ProphylaxisCategory, string> = {
  cgrp_injection: "CGRP Injection (Antibody)",
  oral_daily: "Daily Oral Therapy",
  botox: "Botulinum Toxin (Botox)",
  infusion: "Infusion (e.g. Vyepti)",
  supplement: "Supplement / Micronutrient",
  other: "Other Prophylaxis",
};

export function getProphylaxisCategoryLabelLoc(
  cat: ProphylaxisCategory,
  locale: Locale
): string {
  return locale === "en" ? PROPH_CAT_EN[cat] : PROPHYLAXIS_CATEGORY_LABELS[cat];
}

export function getPressureSystemLabelLoc(
  system: PressureSystem | null | undefined,
  locale: Locale
): string {
  if (locale === "de") {
    if (system === "high") return "Hochdruck";
    if (system === "low") return "Tiefdruck";
    return "Normaldruck";
  }
  if (system === "high") return "High pressure";
  if (system === "low") return "Low pressure";
  return "Normal pressure";
}

export function getPressureTrendLabelLoc(
  delta3h: number | null | undefined,
  locale: Locale
): string {
  if (delta3h == null) return locale === "en" ? "stable" : "stabil";
  if (locale === "en") {
    if (delta3h <= -3) return "dropping rapidly";
    if (delta3h <= -1) return "dropping";
    if (delta3h >= 3) return "rising rapidly";
    if (delta3h >= 1) return "rising";
    return "stable";
  }
  if (delta3h <= -3) return "stark fallend";
  if (delta3h <= -1) return "fallend";
  if (delta3h >= 3) return "stark steigend";
  if (delta3h >= 1) return "steigend";
  return "stabil";
}

const WEATHER_COND_EN: Record<string, string> = {
  sun: "Sunny",
  partly_cloudy: "Partly cloudy",
  cloudy: "Cloudy",
  fog: "Fog",
  rain: "Rain",
  snow: "Snow",
  storm: "Thunderstorm",
};

export function getWeatherLabelLoc(
  code: number | null | undefined,
  fallbackDe: string | null | undefined,
  locale: Locale
): { emoji: string; label: string; condition: string } {
  const wmo = interpretWmoCode(code);
  if (locale === "de") {
    return {
      emoji: wmo.emoji,
      label: fallbackDe || wmo.label,
      condition: wmo.condition,
    };
  }
  return {
    emoji: wmo.emoji,
    label: WEATHER_COND_EN[wmo.condition] ?? wmo.label,
    condition: wmo.condition,
  };
}

/** Localizes a bare weather condition key (e.g. "rain") without a WMO code. */
export function getWeatherConditionLabelLoc(
  condition: string | null | undefined,
  fallbackDe: string,
  locale: Locale
): string {
  if (locale === "de" || !condition) return fallbackDe;
  return WEATHER_COND_EN[condition] ?? fallbackDe;
}

/** Translates built-in German default tag labels for English UI while keeping custom tags verbatim. */
const DEFAULT_TAG_EN: Record<string, string> = {
  "ASS (z. B. Aspirin)": "Aspirin (ASA)",
  "Metamizol (Novaminsulfon)": "Metamizole",
  "Kombi-Analgetikum (ASS/Para/Koffein)": "Combo analgesic (ASA/Parac./Caffeine)",
  "MCP (Metoclopramid)": "Metoclopramide (MCP)",
  "Vitamin B2 (Riboflavin)": "Vitamin B2 (Riboflavin)",
  "Coenzym Q10": "Coenzyme Q10",
  "Medizinisches Cannabis (THC/CBD)": "Medical Cannabis (THC/CBD)",
  "CBD-Öl": "CBD Oil",
  "Hinlegen / Ruhe": "Lie down / Rest",
  "Dunkler Raum": "Dark room",
  "Ruhe / Dunkelheit": "Rest / Darkness",
  "Kühlen / Kühlpad": "Cooling / Ice pack",
  "Kühlpad / Kälte": "Ice pack / Cold",
  "Pfefferminzöl (10% lokal)": "Peppermint oil (10% topical)",
  "Pfefferminzöl": "Peppermint oil",
  "Viel Wasser getrunken": "Drank plenty of water",
  "Kaffee / Espresso (als Hilfe)": "Coffee / Espresso (relief)",
  "Frische Luft / Spaziergang": "Fresh air / Walk",
  "Nacken dehnen / Wärme": "Neck stretch / Heat",
  "Alkohol": "Alcohol",
  "Koffeinentzug / später Kaffee": "Caffeine withdrawal / late coffee",
  "Kaffee / Koffein": "Coffee / Caffeine",
  "Wenig getrunken": "Low fluid intake",
  "Mahlzeit ausgelassen": "Skipped meal",
  "Schokolade / Süßes": "Chocolate / Sweets",
  "Käse / Histamin": "Cheese / Histamine",
  "Schlecht geschlafen": "Poor sleep",
  "Wenig Schlaf": "Little sleep",
  "Stressabfall / Entspannung": "Let-down / Relaxation after stress",
  "Menstruation / Zyklus": "Menstruation / Cycle",
  "Lange Bildschirmzeit": "Long screen time",
  "Nackenverspannung": "Neck tension",
  "Wetterumschwung": "Weather change",
  "Grelles Licht / Flackerlicht": "Bright / flickering light",
  "Starke Gerüche / Parfüm": "Strong odours / Perfume",
  "Körperliche Anstrengung": "Physical exertion",
};

export function translateTagNameLoc(name: string, locale: Locale): string {
  if (locale === "de") return name;
  return DEFAULT_TAG_EN[name] ?? name;
}

const INJECTION_SITE_EN: Record<string, string> = {
  "Oberschenkel links": "Left thigh",
  "Oberschenkel rechts": "Right thigh",
  "Bauch links": "Left abdomen",
  "Bauch rechts": "Right abdomen",
  "Oberarm links": "Left upper arm",
  "Oberarm rechts": "Right upper arm",
};

export function translateInjectionSiteLoc(site: string, locale: Locale): string {
  if (locale === "de") return site;
  return INJECTION_SITE_EN[site] ?? site;
}
