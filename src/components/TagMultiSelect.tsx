"use client";

import { useState } from "react";
import { Plus, Check, Pill, ShieldPlus, HeartHandshake, Utensils, Sparkles } from "lucide-react";
import type { TagDto } from "@/lib/client-types";
import { useI18n, getTagCategoryLabelLoc, translateTagNameLoc } from "@/lib/i18n";
import { type TagCategory } from "@/lib/constants";

export interface SelectedTagItem {
  tagId: string;
  category: TagCategory;
  label: string;
  dosage: string | null;
}

interface TagMultiSelectProps {
  tags: TagDto[];
  selected: SelectedTagItem[];
  onChange: (next: SelectedTagItem[]) => void;
  onTagCreated: (newTag: TagDto) => void;
  categories?: TagCategory[];
}

const CATEGORY_ICONS: Record<TagCategory, React.ReactNode> = {
  medication: <Pill className="w-4 h-4 text-sky-400" />,
  prophylaxis: <ShieldPlus className="w-4 h-4 text-teal-400" />,
  relief: <HeartHandshake className="w-4 h-4 text-emerald-400" />,
  nutrition: <Utensils className="w-4 h-4 text-amber-400" />,
  trigger: <Sparkles className="w-4 h-4 text-violet-400" />,
};

const ALL_TAG_CATEGORIES: TagCategory[] = [
  "medication",
  "prophylaxis",
  "relief",
  "nutrition",
  "trigger",
];

/**
 * Builds the pre-selection for the diary wizard when the "prefillTags"
 * preference is enabled: the top-N tags by usage count plus the top-N most
 * recently used ones (optionally restricted to the given categories). The
 * patient can still deselect each entry.
 */
export function buildPrefilledTagSelection(
  tags: TagDto[],
  categories: TagCategory[] = ALL_TAG_CATEGORIES,
  maxPerBucket = 3
): SelectedTagItem[] {
  const pool = tags.filter((t) => !t.archived && categories.includes(t.category));
  const byUsage = [...pool]
    .filter((t) => t.usageCount > 0)
    .sort((a, b) => b.usageCount - a.usageCount)
    .slice(0, maxPerBucket);
  const byRecent = [...pool]
    .filter((t) => t.lastUsedAt != null)
    .sort(
      (a, b) =>
        new Date(b.lastUsedAt as string).getTime() -
        new Date(a.lastUsedAt as string).getTime()
    )
    .slice(0, maxPerBucket);
  const merged: TagDto[] = [];
  const seen = new Set<string>();
  for (const tag of [...byUsage, ...byRecent]) {
    if (seen.has(tag.id)) continue;
    seen.add(tag.id);
    merged.push(tag);
  }
  return merged.map((tag) => ({
    tagId: tag.id,
    category: tag.category,
    label: tag.name,
    dosage: tag.defaultDosage,
  }));
}

export function TagMultiSelect({
  tags,
  selected,
  onChange,
  onTagCreated,
  categories = ["medication", "prophylaxis", "relief", "nutrition", "trigger"],
}: TagMultiSelectProps) {
  const { tr, locale } = useI18n();
  const [addingCat, setAddingCat] = useState<TagCategory | null>(null);
  const [newName, setNewName] = useState("");
  const [newDosage, setNewDosage] = useState("");
  const [savingNew, setSavingNew] = useState(false);

  function isSelected(tagId: string) {
    return selected.some((s) => s.tagId === tagId);
  }

  function toggleTag(tag: TagDto) {
    if (isSelected(tag.id)) {
      onChange(selected.filter((s) => s.tagId !== tag.id));
    } else {
      onChange([
        ...selected,
        {
          tagId: tag.id,
          category: tag.category,
          label: tag.name,
          dosage: tag.defaultDosage,
        },
      ]);
    }
  }

  function updateDosage(tagId: string, dosage: string) {
    onChange(
      selected.map((s) => (s.tagId === tagId ? { ...s, dosage: dosage || null } : s))
    );
  }

  async function handleCreate(category: TagCategory) {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setSavingNew(true);
    try {
      const res = await fetch("/api/tags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          name: trimmed,
          defaultDosage:
            (category === "medication" ||
              category === "prophylaxis" ||
              category === "relief") &&
            newDosage.trim()
              ? newDosage.trim()
              : null,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { tag: TagDto };
        onTagCreated(data.tag);
        if (!isSelected(data.tag.id)) {
          onChange([
            ...selected,
            {
              tagId: data.tag.id,
              category: data.tag.category,
              label: data.tag.name,
              dosage: data.tag.defaultDosage,
            },
          ]);
        }
        setNewName("");
        setNewDosage("");
        setAddingCat(null);
      }
    } finally {
      setSavingNew(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {categories.map((cat) => {
        // Tags sind bereits vom Server nach usageCount DESC sortiert
        const catTags = tags.filter((t) => t.category === cat && !t.archived);
        const selectedInCat = selected.filter((s) => s.category === cat);

        return (
          <div key={cat} className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-sm font-semibold">
                {CATEGORY_ICONS[cat]}
                <span>{getTagCategoryLabelLoc(cat, locale)}</span>
              </div>
              {selectedInCat.length > 0 && (
                <span className="text-xs text-[var(--brand)] font-medium">
                  {tr(`${selectedInCat.length} gewählt`, `${selectedInCat.length} selected`)}
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {catTags.map((tag) => {
                const active = isSelected(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium border transition ${
                      active
                        ? "bg-[var(--brand-soft)] border-[var(--brand)] text-[var(--text)] shadow-sm"
                        : "bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text)] hover:border-[var(--brand)]/60"
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5 text-[var(--brand)]" />}
                    <span>{translateTagNameLoc(tag.name, locale)}</span>
                    {tag.defaultDosage && (
                      <span className="opacity-65 text-[11px]">
                        {tag.defaultDosage}
                      </span>
                    )}
                    {tag.usageCount > 0 && (
                      <span className="ml-0.5 rounded-full bg-black/15 dark:bg-white/10 px-1.5 py-0.2 text-[10px] opacity-75">
                        {tag.usageCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Prominent action so a custom entry can be created right where you log. */}
            {addingCat !== cat && (
              <button
                type="button"
                onClick={() => {
                  setAddingCat(cat);
                  setNewName("");
                  setNewDosage("");
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold border-2 border-dashed border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--brand)] transition"
              >
                <Plus className="w-4 h-4" />
                <span>{tr("Neuen Eintrag hinzufügen", "Add a new entry")}</span>
              </button>
            )}

            {/* Inline-Eingabe für neues Element */}
            {addingCat === cat && (
              <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)]">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={
                    cat === "medication"
                      ? tr("z. B. Rizatriptan", "e.g. Rizatriptan")
                      : cat === "prophylaxis"
                      ? tr("z. B. Magnesium / Betablocker", "e.g. Magnesium / Beta-blocker")
                      : cat === "relief"
                      ? tr("z. B. Akupressur / Pfefferminzöl", "e.g. Acupressure / Peppermint oil")
                      : cat === "nutrition"
                      ? tr("z. B. Rotwein", "e.g. Red wine")
                      : tr("z. B. Menstruation / Stressabfall", "e.g. Menstruation / Let-down")
                  }
                  className="flex-1 min-w-[140px] rounded-lg px-2.5 py-1.5 text-sm bg-[var(--surface)] border border-[var(--border)] focus:outline-none focus:border-[var(--brand)]"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleCreate(cat);
                    }
                    if (e.key === "Escape") setAddingCat(null);
                  }}
                />
                {(cat === "medication" ||
                  cat === "prophylaxis" ||
                  cat === "relief") && (
                  <input
                    type="text"
                    value={newDosage}
                    onChange={(e) => setNewDosage(e.target.value)}
                    placeholder={tr("Dosis (optional)", "Dosage (optional)")}
                    className="w-28 rounded-lg px-2.5 py-1.5 text-sm bg-[var(--surface)] border border-[var(--border)] focus:outline-none focus:border-[var(--brand)]"
                  />
                )}
                <button
                  type="button"
                  disabled={savingNew || !newName.trim()}
                  onClick={() => handleCreate(cat)}
                  className="rounded-lg px-3 py-1.5 text-xs font-semibold bg-[var(--brand)] text-slate-950 disabled:opacity-50"
                >
                  {savingNew ? "…" : tr("Hinzufügen", "Add")}
                </button>
                <button
                  type="button"
                  onClick={() => setAddingCat(null)}
                  className="rounded-lg px-2 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  {tr("Abbrechen", "Cancel")}
                </button>
              </div>
            )}

            {/* Dosierung für gewählte Akutmedikamente, Prophylaxe & dosierbare Hilfen (z. B. Cannabis/CBD) schnell anpassbar */}
            {(() => {
              const dosableItems =
                cat === "medication" || cat === "prophylaxis"
                  ? selectedInCat
                  : cat === "relief"
                  ? selectedInCat.filter(
                      (item) =>
                        item.dosage != null ||
                        /cannabis|cbd|thc|dronabinol|hanf|tropfen|öl|mg/i.test(
                          item.label
                        )
                    )
                  : [];
              if (dosableItems.length === 0) return null;
              return (
                <div className="flex flex-wrap gap-2 mt-0.5">
                  {dosableItems.map((item) => (
                    <div
                      key={item.tagId}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border)] px-2.5 py-1 text-xs"
                    >
                      <span className="font-medium">{translateTagNameLoc(item.label, locale)}:</span>
                      <input
                        type="text"
                        value={item.dosage ?? ""}
                        onChange={(e) => updateDosage(item.tagId, e.target.value)}
                        placeholder={tr("z. B. 5 mg / 2 Züge", "e.g. 5 mg / 2 puffs")}
                        className="w-24 bg-transparent border-b border-[var(--border)] focus:border-[var(--brand)] focus:outline-none text-xs py-0.5"
                      />
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        );
      })}
    </div>
  );
}
