"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  Activity,
} from "lucide-react";
import type { TagDto } from "@/lib/client-types";
import { localDateTimeInputToIso } from "@/lib/client-types";
import {
  CLINICAL_SYMPTOM_MAP,
  getPainLevelInfo,
  HEADACHE_TYPES,
  IMPAIRMENT_LABELS,
  type HeadacheType,
  type ImpairmentLevel,
} from "@/lib/constants";
import { NativeDialog } from "./NativeDialog";
import { HeadMap } from "./HeadMap";
import { TagMultiSelect, type SelectedTagItem } from "./TagMultiSelect";

interface SmartDiaryEntryDialogProps {
  open: boolean;
  dateKey: string;
  initialHour: number;
  initialMinute?: number;
  tags: TagDto[];
  onClose: () => void;
  onSaved: () => Promise<void>;
  onTagCreated: (tag: TagDto) => void;
}

const LEFT_REGIONS = new Set(["temple_left", "eye_left", "occiput_left"]);
const RIGHT_REGIONS = new Set(["temple_right", "eye_right", "occiput_right"]);
const EYE_REGIONS = new Set(["eye_left", "eye_right"]);
const NECK_OCCIPUT_REGIONS = new Set([
  "neck",
  "occiput_base",
  "occiput_left",
  "occiput_right",
]);

function pad2(n: number) {
  return String(Math.max(0, Math.min(23, n))).padStart(2, "0");
}

function formatDateDe(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return dateKey;
  return new Date(y, m - 1, d, 12, 0, 0).toLocaleDateString("de-DE", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function SmartDiaryEntryDialog({
  open,
  dateKey,
  initialHour,
  initialMinute = 0,
  tags,
  onClose,
  onSaved,
  onTagCreated,
}: SmartDiaryEntryDialogProps) {
  // Modus: Kopfschmerz-Episode (3 ruhige Mini-Schritte) oder reine Notiz/Prophylaxe (1 Screen)
  const [entryKind, setEntryKind] = useState<"headache" | "note">("headache");
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Felder
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("12:00");
  const [ongoing, setOngoing] = useState(false);
  const [headacheType, setHeadacheType] = useState<HeadacheType>("headache");
  const [intensity, setIntensity] = useState<number>(5);
  const [regionLevels, setRegionLevels] = useState<Record<string, number>>({});
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [impairment, setImpairment] = useState<ImpairmentLevel | null>(null);
  const [selectedTags, setSelectedTags] = useState<SelectedTagItem[]>([]);
  const [notes, setNotes] = useState("");
  const [showAllTags, setShowAllTags] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Beim Öffnen frisch mit gewähltem Tag & Halbstunden-Zeitpunkt vorbelegen
  useEffect(() => {
    if (!open) return;
    const h = Math.max(0, Math.min(23, Math.floor(initialHour)));
    const m = initialMinute >= 30 ? 30 : 0;
    const startTotal = h * 60 + m;
    const endTotal = Math.min(23 * 60 + 59, startTotal + 90);
    const endH = Math.floor(endTotal / 60);
    const endM = endTotal % 60;
    setEntryKind("headache");
    setStep(1);
    setStartTime(`${pad2(h)}:${String(m).padStart(2, "0")}`);
    setEndTime(`${pad2(endH)}:${String(endM).padStart(2, "0")}`);
    setOngoing(false);
    setHeadacheType("headache");
    setIntensity(5);
    setRegionLevels({});
    setSymptoms([]);
    setImpairment(null);
    setSelectedTags([]);
    setNotes("");
    setShowAllTags(false);
    setError("");
  }, [open, dateKey, initialHour, initialMinute]);

  // Kontext-Analyse der bisherigen Eingaben für intelligente Folgefragen
  const contextHints = useMemo(() => {
    const activeRegs = Object.keys(regionLevels);
    const hasLeft = activeRegs.some((r) => LEFT_REGIONS.has(r));
    const hasRight = activeRegs.some((r) => RIGHT_REGIONS.has(r));
    const isUnilateral = (hasLeft && !hasRight) || (hasRight && !hasLeft);
    const hasEye = activeRegs.some((r) => EYE_REGIONS.has(r));
    const hasNeck = activeRegs.some((r) => NECK_OCCIPUT_REGIONS.has(r));
    const isStrong = intensity >= 5;
    const isSevere = intensity >= 7;

    // Gezielte Symptom-Vorschläge (immer max. 5–6 statt 15 auf einmal!)
    const suggestedSymptomIds: string[] = [];
    if (hasEye && isSevere) {
      // Cluster / TAC-Abklärung gezielt bei starkem Augenschmerz
      suggestedSymptomIds.push(
        "stabbing",
        "tearing_red_eye",
        "nasal_congestion",
        "restlessness",
        "photophobia"
      );
    } else if (isUnilateral || isStrong) {
      // Migräne-Kernkriterien (ICHD-3)
      suggestedSymptomIds.push(
        "pulsating",
        "nausea",
        "photophobia",
        "phonophobia",
        "worse_activity",
        "aura_visual"
      );
    } else {
      // Leichte bis mäßige / beidseitige / Nacken-Beschwerden
      suggestedSymptomIds.push(
        "pressing",
        "photophobia",
        "nausea",
        "worse_activity"
      );
    }

    // Intelligente Auswahl der Top-Chips (max. 6–8 statt 30!)
    const activeTags = tags.filter((t) => !t.archived);
    const medTags = activeTags.filter((t) => t.category === "medication");
    const reliefTags = activeTags.filter((t) => t.category === "relief");
    const prophTags = activeTags.filter((t) => t.category === "prophylaxis");
    const triggerTags = activeTags.filter(
      (t) => t.category === "trigger" || t.category === "nutrition"
    );

    // Bei starken Schmerzen: Akutmedikation zuerst; bei leichten Schmerzen: Hilfen zuerst
    const primaryHelpTags = isStrong
      ? [...medTags.slice(0, 4), ...reliefTags.slice(0, 2)]
      : [...reliefTags.slice(0, 3), ...medTags.slice(0, 3)];

    // Bei Nacken/Hinterkopf Nackenverspannung ganz nach vorne rücken
    const sortedTriggers = [...triggerTags].sort((a, b) => {
      if (hasNeck) {
        const aNeck = /nacken/i.test(a.name) ? 1 : 0;
        const bNeck = /nacken/i.test(b.name) ? 1 : 0;
        if (aNeck !== bNeck) return bNeck - aNeck;
      }
      return b.usageCount - a.usageCount;
    });

    const hintReason = hasEye && isSevere
      ? "Da du starken Schmerz hinter dem Auge angegeben hast, prüfen wir kurz typische Begleitzeichen:"
      : isUnilateral
      ? "Bei einseitigen Kopfschmerzen helfen diese kurzen Angaben zur Einordnung (z. B. Migräne):"
      : hasNeck && !isStrong
      ? "Bei leichtem Nacken-/Hinterkopfschmerz reichen oft wenige Stichpunkte:"
      : isStrong
      ? "Bei mittleren bis starken Schmerzen sind Begleitsymptome & Akutmedikation besonders wertvoll:"
      : "Optional – wähle nur an, was zutrifft (du kannst auch direkt speichern):";

    return {
      isStrong,
      isSevere,
      suggestedSymptomIds,
      primaryHelpTags,
      quickTriggers: sortedTriggers.slice(0, 4),
      quickProph: prophTags.slice(0, 3),
      hintReason,
    };
  }, [regionLevels, intensity, tags]);

  function toggleSymptom(id: string) {
    setSymptoms((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  }

  function isTagSelected(tagId: string) {
    return selectedTags.some((s) => s.tagId === tagId);
  }

  function toggleQuickTag(tag: TagDto) {
    if (isTagSelected(tag.id)) {
      setSelectedTags((prev) => prev.filter((s) => s.tagId !== tag.id));
    } else {
      setSelectedTags((prev) => [
        ...prev,
        {
          tagId: tag.id,
          category: tag.category,
          label: tag.name,
          dosage: tag.defaultDosage,
        },
      ]);
    }
  }

  function handleRegionLevelsChange(next: Record<string, number>) {
    setRegionLevels(next);
    const vals = Object.values(next);
    if (vals.length > 0) {
      setIntensity(Math.max(...vals));
    }
  }

  async function handleSave() {
    setSaving(true);
    setError("");
    try {
      const startIso = localDateTimeInputToIso(
        `${dateKey}T${startTime || "10:00"}`
      );

      if (entryKind === "note") {
        const items =
          selectedTags.length > 0
            ? selectedTags.map((t, idx) => ({
                tagId: t.tagId,
                category: t.category,
                label: t.label,
                dosage: t.dosage,
                occurredAt: startIso,
                notes: idx === 0 && notes.trim() ? notes.trim() : null,
              }))
            : notes.trim()
            ? [
                {
                  tagId: null,
                  category: "trigger" as const,
                  label: "Tagebuch-Notiz",
                  dosage: null,
                  occurredAt: startIso,
                  notes: notes.trim(),
                },
              ]
            : [];

        if (items.length === 0) {
          setError("Bitte mindestens einen Chip wählen oder eine kurze Notiz schreiben.");
          return;
        }

        const res = await fetch("/api/events", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ episodeId: null, items }),
        });
        if (!res.ok) {
          const j = await res.json().catch(() => ({}));
          setError(j.error || "Konnte nicht gespeichert werden.");
          return;
        }
        await onSaved();
        onClose();
        return;
      }

      // Kopfschmerz-Episode speichern
      let endedIso: string | null = null;
      if (!ongoing && endTime) {
        const candidate = localDateTimeInputToIso(`${dateKey}T${endTime}`);
        if (new Date(candidate).getTime() >= new Date(startIso).getTime()) {
          endedIso = candidate;
        } else {
          // Falls Endzeit nach Mitternacht liegt (z. B. 23:00 -> 01:00)
          const nextDay = new Date(new Date(candidate).getTime() + 86_400_000);
          endedIso = nextDay.toISOString();
        }
      }

      const res = await fetch("/api/episodes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startedAt: startIso,
          endedAt: endedIso,
          headacheType,
          intensity: Math.max(1, intensity),
          regions: Object.keys(regionLevels),
          regionLevels,
          symptoms,
          impairment,
          notes: notes.trim() || null,
          events: selectedTags.map((s) => ({
            tagId: s.tagId,
            category: s.category,
            label: s.label,
            dosage: s.dosage,
            occurredAt: startIso,
          })),
        }),
      });

      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setError(j.error || "Episode konnte nicht gespeichert werden.");
        return;
      }

      await onSaved();
      onClose();
    } finally {
      setSaving(false);
    }
  }

  const painInfo = getPainLevelInfo(intensity);
  const dialogTitle = `${formatDateDe(dateKey)} · ${startTime} Uhr`;

  return (
    <NativeDialog open={open} onClose={onClose} title={dialogTitle}>
      <div className="flex flex-col gap-4">
        {/* Minimaler Umschalter: Kopfschmerz vs. Notiz/Prophylaxe */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)]">
          <button
            type="button"
            onClick={() => {
              setEntryKind("headache");
              setError("");
            }}
            className={`rounded-lg py-1.5 px-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition ${
              entryKind === "headache"
                ? "bg-orange-500 text-white"
                : "text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Kopfschmerz</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEntryKind("note");
              setError("");
            }}
            className={`rounded-lg py-1.5 px-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition ${
              entryKind === "note"
                ? "bg-[var(--brand)] text-slate-950"
                : "text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Notiz / Prophylaxe</span>
          </button>
        </div>

        {entryKind === "note" ? (
          /* RUHIGER 1-SCREEN FÜR NOTIZ / PROPHYLAXE / AUSLÖSER */
          <div className="flex flex-col gap-3.5">
            <label className="inline-flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <Clock className="w-3.5 h-3.5 text-[var(--brand)]" />
              <span>Uhrzeit:</span>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="rounded-lg px-2.5 py-1 text-xs text-[var(--text)] bg-[var(--surface-elevated)] border border-[var(--border)]"
              />
            </label>

            {(contextHints.quickProph.length > 0 ||
              contextHints.quickTriggers.length > 0) && (
              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-medium text-[var(--text-muted)]">
                  Schnellauswahl (optional)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {[...contextHints.quickProph, ...contextHints.quickTriggers].map(
                    (t) => {
                      const active = isTagSelected(t.id);
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => toggleQuickTag(t)}
                          className={`rounded-full px-2.5 py-1 text-xs border transition ${
                            active
                              ? "bg-[var(--brand-soft)] border-[var(--brand)] text-[var(--text)] font-semibold"
                              : "bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
                          }`}
                        >
                          {t.name}
                          {t.defaultDosage ? ` (${t.defaultDosage})` : ""}
                        </button>
                      );
                    }
                  )}
                </div>
              </div>
            )}

            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Was möchtest du für diese Uhrzeit festhalten? (z. B. schlecht geschlafen, viel Stress, Magnesium genommen…)"
              autoFocus
              className="w-full rounded-xl px-3 py-2.5 text-sm bg-[var(--surface-elevated)] border border-[var(--border)] focus:outline-none focus:border-[var(--brand)] resize-none"
            />
          </div>
        ) : (
          /* PROGRESSIVE 3-SCHRITT-ERFASSUNG FÜR KOPFSCHMERZ (WENIG AUF DEM BILDSCHIRM) */
          <div className="flex flex-col gap-4">
            {/* Dezente Schritt-Navigation (jeder Schritt direkt klickbar) */}
            <div className="grid grid-cols-3 gap-1.5 text-[11px]">
              {[
                { id: 1 as const, label: "1. Stärke & Zeit" },
                {
                  id: 2 as const,
                  label:
                    Object.keys(regionLevels).length > 0
                      ? `2. Kopf (${Object.keys(regionLevels).length})`
                      : "2. Wo am Kopf?",
                },
                {
                  id: 3 as const,
                  label:
                    symptoms.length + selectedTags.length > 0
                      ? `3. Details (${symptoms.length + selectedTags.length})`
                      : "3. Details",
                },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStep(s.id)}
                  className={`rounded-lg py-1.5 px-1.5 font-semibold border transition text-center truncate ${
                    step === s.id
                      ? "bg-[var(--brand-soft)] border-[var(--brand)] text-[var(--text)]"
                      : "bg-[var(--surface-elevated)]/60 border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {/* SCHRITT 1: UHRZEIT, KOPFSCHMERZART & SCHMERZSTÄRKE (NRS 1–10) */}
            {step === 1 && (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[var(--text-muted)]">
                    Kopfschmerzart
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {HEADACHE_TYPES.map((ht) => {
                      const active = headacheType === ht.id;
                      return (
                        <button
                          key={ht.id}
                          type="button"
                          onClick={() => setHeadacheType(ht.id)}
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold border transition ${
                            active
                              ? "text-white shadow-sm"
                              : "bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
                          }`}
                          style={
                            active
                              ? { backgroundColor: ht.color, borderColor: ht.color }
                              : undefined
                          }
                        >
                          {ht.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                    <span>Von</span>
                    <input
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[var(--text)] bg-[var(--surface-elevated)] border border-[var(--border)]"
                    />
                  </label>
                  {!ongoing && (
                    <label className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                      <span>Bis</span>
                      <input
                        type="time"
                        value={endTime}
                        onChange={(e) => setEndTime(e.target.value)}
                        className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[var(--text)] bg-[var(--surface-elevated)] border border-[var(--border)]"
                      />
                    </label>
                  )}
                  <label className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] cursor-pointer ml-auto">
                    <input
                      type="checkbox"
                      checked={ongoing}
                      onChange={(e) => setOngoing(e.target.checked)}
                    />
                    <span>Läuft noch</span>
                  </label>
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--text-muted)]">
                      Wie stark ist der Schmerz?
                    </span>
                    <span
                      className="rounded-full px-2.5 py-0.5 text-xs font-bold border"
                      style={{
                        backgroundColor: `${painInfo.color}25`,
                        borderColor: painInfo.color,
                        color: "var(--text)",
                      }}
                    >
                      {intensity}/10 · {painInfo.label}
                    </span>
                  </div>

                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((lvl) => {
                      const info = getPainLevelInfo(lvl);
                      const active = intensity === lvl;
                      return (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setIntensity(lvl)}
                          className="rounded-xl py-2.5 text-sm font-bold border transition flex flex-col items-center justify-center"
                          style={{
                            backgroundColor: active
                              ? info.color
                              : `${info.color}1c`,
                            borderColor: active ? "#ffffff" : `${info.color}65`,
                            color: active ? "#0f172a" : "var(--text)",
                          }}
                        >
                          <span>{lvl}</span>
                          <span className="text-[9px] font-medium opacity-80 leading-tight">
                            {lvl === 1
                              ? "Sehr leicht"
                              : lvl === 3
                              ? "Leicht"
                              : lvl === 5
                              ? "Mittel"
                              : lvl === 7
                              ? "Stark"
                              : lvl === 10
                              ? "Stärkste"
                              : ""}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {intensity >= 9 && (
                  <div className="rounded-xl p-3 bg-rose-500/15 border border-rose-500/50 text-xs flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <span>
                      Bei schlagartigem Vernichtungskopfschmerz, Fieber,
                      Nackensteifigkeit oder neurologischen Ausfällen bitte sofort{" "}
                      <strong>112</strong> / ärztliche Hilfe rufen.
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* SCHRITT 2: INTERAKTIVER SCHÄDEL (MIT BEREICHS-SLIDER) */}
            {step === 2 && (
              <div className="flex flex-col gap-2">
                <p className="text-xs text-[var(--text-muted)]">
                  Tippe auf die betroffenen Schädel-Bereiche (je Bereich eigener
                  Slider) oder wähle „Ganzer Kopf“.
                </p>
                <HeadMap
                  compact
                  regionLevels={regionLevels}
                  defaultLevel={intensity}
                  onChangeRegionLevels={handleRegionLevelsChange}
                />
              </div>
            )}

            {/* SCHRITT 3: INTELLIGENTE, KONTEXTABHÄNGIGE FOLGEFRAGEN */}
            {step === 3 && (
              <div className="flex flex-col gap-3.5">
                <p className="text-xs text-[var(--text-muted)]">
                  {contextHints.hintReason}
                </p>

                {/* Gezielte Begleitsymptome (nur die 4–6 relevantesten!) */}
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                    Begleitsymptome (optional)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {contextHints.suggestedSymptomIds.map((id) => {
                      const opt = CLINICAL_SYMPTOM_MAP[id];
                      if (!opt) return null;
                      const active = symptoms.includes(id);
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => toggleSymptom(id)}
                          className={`rounded-full px-2.5 py-1 text-xs font-medium border transition ${
                            active
                              ? "bg-violet-500/25 border-violet-400 text-[var(--text)]"
                              : "bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Beeinträchtigung nur ab NRS >= 4 einblenden (hält leichte Einträge super schlank!) */}
                {intensity >= 4 && (
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                      Alltag möglich?
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(["none", "mild", "severe"] as ImpairmentLevel[]).map((lvl) => {
                        const active = impairment === lvl;
                        return (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() => setImpairment(active ? null : lvl)}
                            className={`rounded-xl py-1.5 px-2 text-xs font-medium border transition ${
                              active
                                ? "bg-amber-500/20 border-amber-400 text-amber-200"
                                : "bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)]"
                            }`}
                          >
                            {IMPAIRMENT_LABELS[lvl]}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Kontext-sortierte Top-Medikamente / Hilfen */}
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                    {contextHints.isStrong
                      ? "Akutmedikation / Hilfe (häufigste)"
                      : "Hilfen / Akutmedikation (häufigste)"}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {contextHints.primaryHelpTags.map((t) => {
                      const active = isTagSelected(t.id);
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => toggleQuickTag(t)}
                          className={`rounded-full px-2.5 py-1 text-xs border transition ${
                            active
                              ? "bg-sky-500/20 border-sky-400 text-[var(--text)] font-semibold"
                              : "bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
                          }`}
                        >
                          {t.name}
                          {t.defaultDosage ? ` ${t.defaultDosage}` : ""}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Top-4 mögliche Auslöser */}
                {contextHints.quickTriggers.length > 0 && (
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                      Mögliche Auslöser (häufigste)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {contextHints.quickTriggers.map((t) => {
                        const active = isTagSelected(t.id);
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => toggleQuickTag(t)}
                            className={`rounded-full px-2.5 py-1 text-xs border transition ${
                              active
                                ? "bg-amber-500/20 border-amber-400 text-[var(--text)] font-semibold"
                                : "bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
                            }`}
                          >
                            {t.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Optional: Alle Tags aufklappen (nur bei Bedarf!) */}
                <button
                  type="button"
                  onClick={() => setShowAllTags((v) => !v)}
                  className="self-start inline-flex items-center gap-1 text-[11px] text-[var(--brand)] hover:underline"
                >
                  {showAllTags ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {showAllTags
                      ? "Weitere Medikamente & Auslöser ausblenden"
                      : "Weitere Medikamente, Dosierungen oder + Neu zeigen"}
                  </span>
                </button>

                {showAllTags && (
                  <div className="p-3 rounded-xl bg-[var(--surface-elevated)]/60 border border-[var(--border)]">
                    <TagMultiSelect
                      tags={tags}
                      selected={selectedTags}
                      onChange={setSelectedTags}
                      onTagCreated={onTagCreated}
                    />
                  </div>
                )}

                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Kurze Notiz (optional)…"
                  className="w-full rounded-xl px-3 py-2 text-xs bg-[var(--surface-elevated)] border border-[var(--border)] focus:outline-none focus:border-[var(--brand)]"
                />
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="rounded-xl px-3 py-2 text-xs bg-red-500/15 border border-red-500/40 text-red-300">
            {error}
          </div>
        )}

        {/* Fußzeile: Jederzeit sofort speichern ODER weiter zum nächsten Schritt */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
          {entryKind === "headache" && step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-medium bg-[var(--surface-elevated)] border border-[var(--border)]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Zurück</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-3 py-2 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              Abbrechen
            </button>
          )}

          <div className="flex items-center gap-2">
            {entryKind === "headache" && step < 3 && (
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="rounded-xl px-3 py-2 text-xs font-semibold bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)] disabled:opacity-50"
              >
                {saving ? "…" : "Direkt speichern"}
              </button>
            )}

            {entryKind === "headache" && step < 3 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
                className="inline-flex items-center gap-1 rounded-xl px-4 py-2 text-xs font-semibold bg-[var(--brand)] text-slate-950 hover:opacity-95"
              >
                <span>{step === 1 ? "Weiter: Kopf" : "Weiter: Details"}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold bg-[var(--brand)] text-slate-950 hover:opacity-95 disabled:opacity-50"
              >
                <Check className="w-4 h-4" />
                <span>{saving ? "Speichere…" : "Eintrag speichern"}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </NativeDialog>
  );
}
