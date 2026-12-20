"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Clock,
  FileText,
  MapPin,
  NotebookPen,
  Smile,
  Utensils,
} from "lucide-react";
import type { TagDto } from "@/lib/client-types";
import { localDateTimeInputToIso } from "@/lib/client-types";
import {
  HEADACHE_TYPES,
  type HeadacheType,
  type ImpairmentLevel,
} from "@/lib/constants";
import { getHeadacheTypeLoc, translateTagNameLoc, useI18n, type Locale } from "@/lib/i18n";
import { NativeDialog } from "./NativeDialog";
import { HeadMap } from "./HeadMap";
import { PainSlider } from "./PainSlider";
import { SymptomsSelector } from "./SymptomsSelector";
import { TagMultiSelect, buildPrefilledTagSelection, type SelectedTagItem } from "./TagMultiSelect";
import { WizardShell } from "./simple/WizardShell";

interface SmartDiaryEntryDialogProps {
  open: boolean;
  dateKey: string;
  initialHour: number;
  initialMinute?: number;
  tags: TagDto[];
  /** Pre-select the most frequent & most recently used tags in the influences step. */
  prefillTags?: boolean;
  onClose: () => void;
  onSaved: () => Promise<void>;
  onTagCreated: (tag: TagDto) => void;
}

/** Guided steps of the calendar assistant (same order as the Simple wizard). */
const HEADACHE_STEPS = 6;

function pad2(n: number) {
  return String(Math.max(0, Math.min(23, n))).padStart(2, "0");
}

function formatDateShort(dateKey: string, locale: Locale): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return dateKey;
  return new Date(y, m - 1, d, 12, 0, 0).toLocaleDateString(
    locale === "en" ? "en-GB" : "de-DE",
    {
      weekday: "short",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }
  );
}

/**
 * Calendar assistant for back-dated entries. It mirrors the Simple wizard's
 * guided start flow (type → location & intensity → type-adaptive details →
 * well-being → note → influences) while keeping the picked date/time, plus a
 * compact one-screen mode for standalone notes/prophylaxis.
 */
export function SmartDiaryEntryDialog({
  open,
  dateKey,
  initialHour,
  initialMinute = 0,
  tags,
  prefillTags = false,
  onClose,
  onSaved,
  onTagCreated,
}: SmartDiaryEntryDialogProps) {
  const { tr, locale } = useI18n();
  // Mode: guided headache episode (6 steps) or pure note/prophylaxis (1 screen)
  const [entryKind, setEntryKind] = useState<"headache" | "note">("headache");
  const [step, setStep] = useState(1);

  // Fields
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
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // On open, prefill fresh with the selected half-hour timestamp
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
    setError("");
  }, [open, dateKey, initialHour, initialMinute]);

  // Frequently used prophylaxis & triggers/reliefs for the note mode chips
  const noteQuickTags = useMemo(() => {
    const active = tags.filter((t) => !t.archived);
    const proph = active.filter((t) => t.category === "prophylaxis").slice(0, 3);
    const trig = active
      .filter((t) => t.category === "trigger" || t.category === "nutrition")
      .slice(0, 4);
    return [...proph, ...trig];
  }, [tags]);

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

  // Enter the influences step; when enabled, pre-select frequent & recently used tags.
  function goToInfluencesStep() {
    if (prefillTags) {
      setSelectedTags((prev) =>
        prev.length > 0
          ? prev
          : buildPrefilledTagSelection(tags, ["nutrition", "medication", "trigger"])
      );
    }
    setStep(6);
  }

  async function handleSave() {
    setSaving(true);
    setError("");
    try {
      const startIso = localDateTimeInputToIso(`${dateKey}T${startTime || "10:00"}`);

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
          setError(
            tr(
              "Bitte mindestens einen Chip wählen oder eine kurze Notiz schreiben.",
              "Please select at least one chip or write a short note."
            )
          );
          return;
        }

        const res = await fetch("/api/events", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ episodeId: null, items }),
        });
        if (!res.ok) {
          const j = await res.json().catch(() => ({}));
          setError(j.error || tr("Konnte nicht gespeichert werden.", "Could not be saved."));
          return;
        }
        await onSaved();
        onClose();
        return;
      }

      // Save headache episode (back-dated)
      let endedIso: string | null = null;
      if (!ongoing && endTime) {
        const candidate = localDateTimeInputToIso(`${dateKey}T${endTime}`);
        if (new Date(candidate).getTime() >= new Date(startIso).getTime()) {
          endedIso = candidate;
        } else {
          // In case the end time is after midnight (e.g. 23:00 -> 01:00)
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
        setError(
          j.error ||
            tr("Episode konnte nicht gespeichert werden.", "Episode could not be saved.")
        );
        return;
      }

      await onSaved();
      onClose();
    } finally {
      setSaving(false);
    }
  }

  const dialogTitle = `${formatDateShort(dateKey, locale)} · ${startTime}${tr(" Uhr", "")}`;
  const saveNowLabel = tr("Direkt speichern", "Save now");

  const headacheTypePicker = (
    <div className="flex flex-wrap gap-1.5">
      {HEADACHE_TYPES.map((ht) => {
        const active = headacheType === ht.id;
        return (
          <button
            key={ht.id}
            type="button"
            onClick={() => setHeadacheType(ht.id)}
            aria-pressed={active}
            className={`rounded-full px-3.5 py-2 text-sm font-semibold border transition ${
              active
                ? "text-white shadow-sm"
                : "bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
            style={active ? { backgroundColor: ht.color, borderColor: ht.color } : undefined}
          >
            {getHeadacheTypeLoc(ht.id, locale).shortLabel}
          </button>
        );
      })}
    </div>
  );

  return (
    <NativeDialog open={open} onClose={onClose} title={dialogTitle}>
      <div className="flex flex-col gap-4">
        {/* Minimal toggle: headache vs. note/prophylaxis */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)]">
          <button
            type="button"
            onClick={() => {
              setEntryKind("headache");
              setStep(1);
              setError("");
            }}
            className={`rounded-lg py-1.5 px-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition ${
              entryKind === "headache"
                ? "bg-orange-500 text-white"
                : "text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>{tr("Kopfschmerz", "Headache")}</span>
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
            <span>{tr("Notiz / Prophylaxe", "Note / Prophylaxis")}</span>
          </button>
        </div>

        {entryKind === "note" ? (
          /* CALM 1-SCREEN FOR NOTE / PROPHYLAXIS / TRIGGER */
          <div className="flex flex-col gap-3.5">
            <label className="inline-flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <Clock className="w-3.5 h-3.5 text-[var(--brand)]" />
              <span>{tr("Uhrzeit:", "Time:")}</span>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="rounded-lg px-2.5 py-1 text-xs text-[var(--text)] bg-[var(--surface-elevated)] border border-[var(--border)]"
              />
            </label>

            {noteQuickTags.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-medium text-[var(--text-muted)]">
                  {tr("Schnellauswahl (optional)", "Quick selection (optional)")}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {noteQuickTags.map((t) => {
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
                        {translateTagNameLoc(t.name, locale)}
                        {t.defaultDosage ? ` (${t.defaultDosage})` : ""}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={tr(
                "Was möchtest du für diese Uhrzeit festhalten? (z. B. schlecht geschlafen, viel Stress, Magnesium genommen…)",
                "What would you like to note for this time? (e.g. slept badly, lots of stress, took magnesium…)"
              )}
              autoFocus
              className="w-full rounded-xl px-3 py-2.5 text-sm bg-[var(--surface-elevated)] border border-[var(--border)] focus:outline-none focus:border-[var(--brand)] resize-none"
            />

            <div className="flex items-center justify-end pt-2 border-t border-[var(--border)]">
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold bg-[var(--brand)] text-slate-950 hover:opacity-95 disabled:opacity-50"
              >
                <span>{saving ? tr("Speichere…", "Saving…") : tr("Eintrag speichern", "Save entry")}</span>
              </button>
            </div>
          </div>
        ) : (
          /* GUIDED 6-STEP CAPTURE FOR HEADACHE (SAME ORDER AS THE SIMPLE WIZARD) */
          <div className="flex flex-col gap-4">
            {/* Persistent date/time row (back-dating) */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[var(--text-muted)]">
              <Clock className="w-3.5 h-3.5 text-[var(--brand)] shrink-0" />
              <label className="flex items-center gap-1.5">
                <span>{tr("Von", "From")}</span>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="rounded-lg px-2.5 py-1 text-xs font-semibold text-[var(--text)] bg-[var(--surface-elevated)] border border-[var(--border)]"
                />
              </label>
              {!ongoing && (
                <label className="flex items-center gap-1.5">
                  <span>{tr("Bis", "To")}</span>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="rounded-lg px-2.5 py-1 text-xs font-semibold text-[var(--text)] bg-[var(--surface-elevated)] border border-[var(--border)]"
                  />
                </label>
              )}
              <label className="inline-flex items-center gap-1.5 cursor-pointer ml-auto">
                <input
                  type="checkbox"
                  checked={ongoing}
                  onChange={(e) => setOngoing(e.target.checked)}
                />
                <span>{tr("Läuft noch", "Ongoing")}</span>
              </label>
            </div>

            {/* STEP 1: headache type */}
            {step === 1 && (
              <WizardShell
                title={tr("Was für ein Kopfschmerz?", "What kind of headache?")}
                subtitle={tr(
                  "Wenn du unsicher bist, lass einfach „Kopfschmerz“ stehen.",
                  "If unsure, just keep “Headache”."
                )}
                icon={<Activity className="w-5 h-5 text-orange-400" />}
                progress={{ current: 1, total: HEADACHE_STEPS }}
                onBack={onClose}
                onCancel={onClose}
                onNext={() => setStep(2)}
                nextLabel={tr("Weiter", "Continue")}
                secondaryLabel={saveNowLabel}
                onSecondary={handleSave}
              >
                {headacheTypePicker}
              </WizardShell>
            )}

            {/* STEP 2: location + intensity */}
            {step === 2 && (
              <WizardShell
                title={tr("Wo tut es weh und wie stark?", "Where does it hurt and how strong?")}
                subtitle={tr(
                  "Tippe die Bereiche am Kopf an – die Stärke 0–10 stellst du darunter ein.",
                  "Tap the areas on the head – set the intensity 0–10 below."
                )}
                icon={<MapPin className="w-5 h-5 text-orange-400" />}
                progress={{ current: 2, total: HEADACHE_STEPS }}
                onBack={() => setStep(1)}
                onCancel={onClose}
                onNext={() => setStep(3)}
                nextLabel={tr("Weiter", "Continue")}
                secondaryLabel={saveNowLabel}
                onSecondary={handleSave}
              >
                <HeadMap
                  compact
                  regionLevels={regionLevels}
                  defaultLevel={intensity}
                  onChangeRegionLevels={handleRegionLevelsChange}
                />
                <div className="pt-2 border-t border-[var(--border)]">
                  <PainSlider value={Math.max(1, intensity)} onChange={setIntensity} min={1} max={10} />
                </div>
                {intensity >= 9 && (
                  <div className="rounded-xl p-3 bg-rose-500/15 border border-rose-500/50 text-xs flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <span>
                      {tr(
                        "Bei schlagartigem Vernichtungskopfschmerz, Fieber, Nackensteifigkeit oder neurologischen Ausfällen bitte sofort",
                        "In case of sudden thunderclap headache, fever, neck stiffness or neurological deficits, immediately call"
                      )}{" "}
                      <strong>112</strong>
                      {tr(" / ärztliche Hilfe rufen.", " / medical help.")}
                    </span>
                  </div>
                )}
              </WizardShell>
            )}

            {/* STEP 3: type-adaptive extra details */}
            {step === 3 && (
              <WizardShell
                title={tr("Zusatzangaben zur Episode", "Extra details for this episode")}
                subtitle={tr(
                  "Optional: Die für diesen Kopfschmerztyp typischen Angaben stehen oben.",
                  "Optional: the details typical for this headache type are shown first."
                )}
                icon={<Activity className="w-5 h-5 text-orange-400" />}
                progress={{ current: 3, total: HEADACHE_STEPS }}
                onBack={() => setStep(2)}
                onCancel={onClose}
                onNext={() => setStep(4)}
                onSkip={() => setStep(4)}
                nextLabel={tr("Weiter", "Continue")}
                secondaryLabel={saveNowLabel}
                onSecondary={handleSave}
              >
                <SymptomsSelector
                  symptoms={symptoms}
                  onChangeSymptoms={setSymptoms}
                  impairment={impairment}
                  onChangeImpairment={setImpairment}
                  headacheType={headacheType}
                  groups={["quality", "associated", "aura", "autonomic"]}
                  compact
                />
              </WizardShell>
            )}

            {/* STEP 4: well-being */}
            {step === 4 && (
              <WizardShell
                title={tr("Wie fühlst du dich gerade?", "How do you feel right now?")}
                subtitle={tr(
                  "Optional: körperlicher & emotionaler Zustand (z. B. Stress, Schlaf, Anstrengung).",
                  "Optional: physical & emotional state (e.g. stress, sleep, exertion)."
                )}
                icon={<Smile className="w-5 h-5 text-orange-400" />}
                progress={{ current: 4, total: HEADACHE_STEPS }}
                onBack={() => setStep(3)}
                onCancel={onClose}
                onNext={() => setStep(5)}
                onSkip={() => setStep(5)}
                nextLabel={tr("Weiter", "Continue")}
                secondaryLabel={saveNowLabel}
                onSecondary={handleSave}
              >
                <SymptomsSelector
                  symptoms={symptoms}
                  onChangeSymptoms={setSymptoms}
                  impairment={impairment}
                  onChangeImpairment={setImpairment}
                  groups={["wellbeing"]}
                  showImpairment={false}
                  compact
                />
              </WizardShell>
            )}

            {/* STEP 5: note */}
            {step === 5 && (
              <WizardShell
                title={tr("Notiz", "Note")}
                subtitle={tr(
                  "Optional: alles, was dir noch wichtig ist.",
                  "Optional: anything else that matters to you."
                )}
                icon={<NotebookPen className="w-5 h-5 text-orange-400" />}
                progress={{ current: 5, total: HEADACHE_STEPS }}
                onBack={() => setStep(4)}
                onCancel={onClose}
                onNext={goToInfluencesStep}
                onSkip={goToInfluencesStep}
                nextLabel={tr("Weiter", "Continue")}
                secondaryLabel={saveNowLabel}
                onSecondary={handleSave}
              >
                <textarea
                  rows={4}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={tr(
                    "z. B. pochend, Lichtempfindlichkeit, Aura…",
                    "e.g. throbbing, light sensitivity, aura…"
                  )}
                  className="w-full rounded-xl px-3 py-2 text-sm bg-[var(--surface-elevated)] border border-[var(--border)] focus:outline-none focus:border-[var(--brand)] resize-none"
                />
              </WizardShell>
            )}

            {/* STEP 6: influences (food / medication / triggers) */}
            {step === 6 && (
              <WizardShell
                title={tr("Gegessen, Medikamente, Einflüsse", "Food, medication, influences")}
                subtitle={tr(
                  "Optional: Was war beteiligt? (Ernährung, Medikamente, mögliche Auslöser)",
                  "Optional: what was involved? (nutrition, medication, possible triggers)"
                )}
                icon={<Utensils className="w-5 h-5 text-orange-400" />}
                progress={{ current: 6, total: HEADACHE_STEPS }}
                onBack={() => setStep(5)}
                onCancel={onClose}
                onNext={handleSave}
                nextLabel={tr("Eintrag speichern", "Save entry")}
                nextBusy={saving}
              >
                <TagMultiSelect
                  tags={tags}
                  selected={selectedTags}
                  onChange={setSelectedTags}
                  onTagCreated={onTagCreated}
                  categories={["nutrition", "medication", "trigger"]}
                />
              </WizardShell>
            )}
          </div>
        )}

        {error && (
          <div className="rounded-xl px-3 py-2 text-xs bg-red-500/15 border border-red-500/40 text-red-300">
            {error}
          </div>
        )}
      </div>
    </NativeDialog>
  );
}
