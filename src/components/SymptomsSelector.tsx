"use client";

import { useState } from "react";
import { Check, Plus } from "lucide-react";
import {
  CLINICAL_SYMPTOMS,
  buildCustomSymptomId,
  parseCustomSymptomId,
  type HeadacheType,
  type ImpairmentLevel,
} from "@/lib/constants";
import {
  getImpairmentLabelLoc,
  getSymptomLabelLoc,
  useI18n,
} from "@/lib/i18n";

interface SymptomsSelectorProps {
  symptoms: string[];
  onChangeSymptoms: (next: string[]) => void;
  impairment: ImpairmentLevel | null;
  onChangeImpairment: (next: ImpairmentLevel | null) => void;
  /** Selected headache type; controls which symptom groups are shown first. */
  headacheType?: HeadacheType;
  /** Restrict which groups are rendered (default: all). */
  groups?: SymptomGroupId[];
  /** Show the impairment block (default: true). */
  showImpairment?: boolean;
  compact?: boolean;
}

type SymptomGroupId = "quality" | "associated" | "aura" | "autonomic" | "wellbeing";

const GROUPS: Array<{
  id: SymptomGroupId;
  title: string;
  titleEn: string;
}> = [
  { id: "quality", title: "Schmerzcharakter", titleEn: "Pain character" },
  {
    id: "associated",
    title: "Begleitsymptome (Migräne)",
    titleEn: "Associated symptoms (migraine)",
  },
  { id: "aura", title: "Aura-Symptome", titleEn: "Aura symptoms" },
  {
    id: "autonomic",
    title: "Autonome Zeichen (z. B. Cluster)",
    titleEn: "Autonomic signs (e.g. cluster)",
  },
  {
    id: "wellbeing",
    title: "Befinden (körperlich & emotional)",
    titleEn: "Well-being (physical & emotional)",
  },
];

const CUSTOM_PLACEHOLDER: Record<SymptomGroupId, { de: string; en: string }> = {
  quality: { de: "z. B. brennend", en: "e.g. burning" },
  associated: { de: "z. B. Schwindel", en: "e.g. dizziness" },
  aura: { de: "z. B. Sprachstörung", en: "e.g. speech disturbance" },
  autonomic: { de: "z. B. Ohrenschmerzen", en: "e.g. ear pain" },
  wellbeing: { de: "z. B. wetterfühlig", en: "e.g. weather-sensitive" },
};

/**
 * ICHD-3 based mapping: which symptom groups are diagnostic-relevant for a
 * given headache type. Used only to reorder/highlight – all groups stay
 * selectable so no entry is ever blocked.
 */
function relevantGroupsFor(type: HeadacheType): Set<SymptomGroupId> {
  switch (type) {
    case "migraine":
      return new Set<SymptomGroupId>(["associated", "quality"]);
    case "migraine_aura":
      return new Set<SymptomGroupId>(["aura", "associated", "quality"]);
    case "cluster":
      return new Set<SymptomGroupId>(["autonomic", "quality"]);
    default:
      return new Set<SymptomGroupId>(["quality"]);
  }
}

const IMPAIRMENT_OPTIONS: ImpairmentLevel[] = ["none", "mild", "severe"];

export function SymptomsSelector({
  symptoms,
  onChangeSymptoms,
  impairment,
  onChangeImpairment,
  headacheType = "headache",
  groups,
  showImpairment = true,
  compact = false,
}: SymptomsSelectorProps) {
  const { tr, locale } = useI18n();

  // Which category's "add custom entry" input is currently open.
  const [addingGroup, setAddingGroup] = useState<SymptomGroupId | null>(null);
  const [newText, setNewText] = useState("");

  function customEntriesFor(group: SymptomGroupId) {
    return symptoms
      .map((id) => ({ id, parsed: parseCustomSymptomId(id) }))
      .filter((x) => x.parsed?.group === group);
  }

  function addCustomEntry(group: SymptomGroupId) {
    const trimmed = newText.trim();
    if (!trimmed) return;
    const id = buildCustomSymptomId(group, trimmed);
    if (!symptoms.includes(id) && symptoms.length < 20) {
      onChangeSymptoms([...symptoms, id]);
    }
    setNewText("");
    setAddingGroup(null);
  }

  const relevant = relevantGroupsFor(headacheType);
  const allowed = groups ? GROUPS.filter((g) => groups.includes(g.id)) : GROUPS;
  // Relevant groups first, otherwise keep the declared order (stable sort).
  const orderedGroups = [...allowed].sort((a, b) => {
    const ra = relevant.has(a.id) ? 0 : 1;
    const rb = relevant.has(b.id) ? 0 : 1;
    return ra - rb;
  });

  function toggleSymptom(id: string) {
    if (symptoms.includes(id)) {
      onChangeSymptoms(symptoms.filter((s) => s !== id));
    } else {
      onChangeSymptoms([...symptoms, id]);
    }
  }

  return (
    <div className={`flex flex-col ${compact ? "gap-2.5" : "gap-3.5"}`}>
      {/* Beeinträchtigung (ICHD-3 / DMKG) */}
      {showImpairment && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold text-[var(--text-muted)]">
            {tr("Alltags-Beeinträchtigung (optional)", "Impairment in daily life (optional)")}
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {IMPAIRMENT_OPTIONS.map((lvl) => {
              const active = impairment === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => onChangeImpairment(active ? null : lvl)}
                  aria-pressed={active}
                  className={`rounded-xl px-2 py-1.5 text-xs font-medium border transition text-center ${
                    active
                      ? lvl === "severe"
                        ? "bg-rose-500/20 border-rose-400 text-rose-200"
                        : lvl === "mild"
                        ? "bg-amber-500/20 border-amber-400 text-amber-200"
                        : "bg-emerald-500/20 border-emerald-400 text-emerald-200"
                      : "bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
                  }`}
                >
                  {getImpairmentLabelLoc(lvl, locale)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ICHD-3 Symptomgruppen (typ-abhängig sortiert/hervorgehoben) */}
      {orderedGroups.map((grp) => {
        const items = CLINICAL_SYMPTOMS.filter((s) => s.group === grp.id);
        const isRelevant = relevant.has(grp.id);
        return (
          <div key={grp.id} className="flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5">
              <span
                className={`text-[11px] font-semibold flex items-center gap-1.5 ${
                  isRelevant ? "text-violet-300" : "text-[var(--text-muted)]"
                }`}
              >
                {tr(grp.title, grp.titleEn)}
                {isRelevant && (
                  <span className="rounded-full px-1.5 py-0.5 text-[9px] font-semibold bg-violet-500/20 border border-violet-400/50 text-violet-200">
                    {tr("für diesen Typ relevant", "relevant for this type")}
                  </span>
                )}
              </span>
              {/* Small per-category action to add a custom entry */}
              <button
                type="button"
                onClick={() => {
                  if (addingGroup === grp.id) {
                    setAddingGroup(null);
                  } else {
                    setAddingGroup(grp.id);
                    setNewText("");
                  }
                }}
                title={tr("Eigenes hinzufügen", "Add custom")}
                aria-label={tr("Eigenes hinzufügen", "Add custom")}
                aria-pressed={addingGroup === grp.id}
                className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
                  addingGroup === grp.id
                    ? "border-[var(--brand)] text-[var(--brand)]"
                    : "border-dashed border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--brand)]"
                }`}
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {items.map((item) => {
                const active = symptoms.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleSymptom(item.id)}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium border transition ${
                      active
                        ? "bg-violet-500/20 border-violet-400 text-[var(--text)]"
                        : "bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] hover:border-violet-400/50"
                    }`}
                  >
                    {active && <Check className="w-3 h-3 text-violet-300" />}
                    <span>{getSymptomLabelLoc(item.id, locale)}</span>
                  </button>
                );
              })}

              {/* Custom entries of this category */}
              {customEntriesFor(grp.id).map(({ id, parsed }) => {
                const active = symptoms.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => toggleSymptom(id)}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium border transition ${
                      active
                        ? "bg-violet-500/20 border-violet-400 text-[var(--text)]"
                        : "bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] hover:border-violet-400/50"
                    }`}
                  >
                    {active && <Check className="w-3 h-3 text-violet-300" />}
                    <span>{parsed!.text}</span>
                  </button>
                );
              })}
            </div>

            {/* Inline input for this category's custom entry */}
            {addingGroup === grp.id && (
              <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)]">
                <input
                  type="text"
                  value={newText}
                  onChange={(e) => setNewText(e.target.value)}
                  maxLength={40}
                  placeholder={tr(
                    CUSTOM_PLACEHOLDER[grp.id].de,
                    CUSTOM_PLACEHOLDER[grp.id].en
                  )}
                  className="flex-1 min-w-[140px] rounded-lg px-2.5 py-1.5 text-sm bg-[var(--surface)] border border-[var(--border)] focus:outline-none focus:border-[var(--brand)]"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCustomEntry(grp.id);
                    }
                    if (e.key === "Escape") setAddingGroup(null);
                  }}
                />
                <button
                  type="button"
                  disabled={!newText.trim()}
                  onClick={() => addCustomEntry(grp.id)}
                  className="rounded-lg px-3 py-1.5 text-xs font-semibold bg-[var(--brand)] text-slate-950 disabled:opacity-50"
                >
                  {tr("Hinzufügen", "Add")}
                </button>
                <button
                  type="button"
                  onClick={() => setAddingGroup(null)}
                  className="rounded-lg px-2 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  {tr("Abbrechen", "Cancel")}
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
