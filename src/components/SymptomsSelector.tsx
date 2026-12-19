"use client";

import { Check } from "lucide-react";
import {
  CLINICAL_SYMPTOMS,
  IMPAIRMENT_LABELS,
  type ImpairmentLevel,
} from "@/lib/constants";

interface SymptomsSelectorProps {
  symptoms: string[];
  onChangeSymptoms: (next: string[]) => void;
  impairment: ImpairmentLevel | null;
  onChangeImpairment: (next: ImpairmentLevel | null) => void;
  compact?: boolean;
}

const GROUPS: Array<{
  id: "quality" | "associated" | "aura" | "autonomic";
  title: string;
}> = [
  { id: "quality", title: "Schmerzcharakter" },
  { id: "associated", title: "Begleitsymptome (Migräne)" },
  { id: "aura", title: "Aura-Symptome" },
  { id: "autonomic", title: "Autonome Zeichen (z. B. Cluster)" },
];

const IMPAIRMENT_OPTIONS: ImpairmentLevel[] = ["none", "mild", "severe"];

export function SymptomsSelector({
  symptoms,
  onChangeSymptoms,
  impairment,
  onChangeImpairment,
  compact = false,
}: SymptomsSelectorProps) {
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
      <div className="flex flex-col gap-1.5">
        <span className="text-[11px] font-semibold text-[var(--text-muted)]">
          Alltags-Beeinträchtigung (optional)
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
                {IMPAIRMENT_LABELS[lvl]}
              </button>
            );
          })}
        </div>
      </div>

      {/* ICHD-3 Symptomgruppen */}
      {GROUPS.map((grp) => {
        const items = CLINICAL_SYMPTOMS.filter((s) => s.group === grp.id);
        return (
          <div key={grp.id} className="flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold text-[var(--text-muted)]">
              {grp.title}
            </span>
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
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
