"use client";

import { useState } from "react";
import { Plus, Check, Pill, ShieldPlus, HeartHandshake, Utensils, Sparkles } from "lucide-react";
import type { TagDto } from "@/lib/client-types";
import { TAG_CATEGORY_LABELS, type TagCategory } from "@/lib/constants";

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

export function TagMultiSelect({
  tags,
  selected,
  onChange,
  onTagCreated,
  categories = ["medication", "prophylaxis", "relief", "nutrition", "trigger"],
}: TagMultiSelectProps) {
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
                <span>{TAG_CATEGORY_LABELS[cat]}</span>
              </div>
              {selectedInCat.length > 0 && (
                <span className="text-xs text-[var(--brand)] font-medium">
                  {selectedInCat.length} gewählt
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
                    <span>{tag.name}</span>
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

              {/* + Neu hinzufügen */}
              {addingCat !== cat && (
                <button
                  type="button"
                  onClick={() => {
                    setAddingCat(cat);
                    setNewName("");
                    setNewDosage("");
                  }}
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium border border-dashed border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--brand)] transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Neu</span>
                </button>
              )}
            </div>

            {/* Inline-Eingabe für neues Element */}
            {addingCat === cat && (
              <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)]">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={
                    cat === "medication"
                      ? "z. B. Rizatriptan"
                      : cat === "prophylaxis"
                      ? "z. B. Magnesium / Betablocker"
                      : cat === "relief"
                      ? "z. B. Akupressur / Pfefferminzöl"
                      : cat === "nutrition"
                      ? "z. B. Rotwein"
                      : "z. B. Menstruation / Stressabfall"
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
                    placeholder="Dosis (optional)"
                    className="w-28 rounded-lg px-2.5 py-1.5 text-sm bg-[var(--surface)] border border-[var(--border)] focus:outline-none focus:border-[var(--brand)]"
                  />
                )}
                <button
                  type="button"
                  disabled={savingNew || !newName.trim()}
                  onClick={() => handleCreate(cat)}
                  className="rounded-lg px-3 py-1.5 text-xs font-semibold bg-[var(--brand)] text-slate-950 disabled:opacity-50"
                >
                  {savingNew ? "…" : "Hinzufügen"}
                </button>
                <button
                  type="button"
                  onClick={() => setAddingCat(null)}
                  className="rounded-lg px-2 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  Abbrechen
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
                      <span className="font-medium">{item.label}:</span>
                      <input
                        type="text"
                        value={item.dosage ?? ""}
                        onChange={(e) => updateDosage(item.tagId, e.target.value)}
                        placeholder="z. B. 5 mg / 2 Züge"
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
