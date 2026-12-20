"use client";

import { SlidersHorizontal, Wand2, Wrench } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import type { ViewMode } from "@/lib/preferences";

interface ViewModeSwitchProps {
  value: ViewMode;
  onChange: (mode: ViewMode) => void;
  /** "compact" shows icons only (with tooltips), "full" shows icon + label. */
  variant?: "compact" | "full";
  className?: string;
}

interface ModeOption {
  id: ViewMode;
  icon: React.ReactNode;
  de: string;
  en: string;
}

const MODE_OPTIONS: ModeOption[] = [
  { id: "simple", icon: <Wand2 className="w-4 h-4" />, de: "Einfach", en: "Simple" },
  {
    id: "advanced",
    icon: <SlidersHorizontal className="w-4 h-4" />,
    de: "Erweitert",
    en: "Advanced",
  },
  { id: "pro", icon: <Wrench className="w-4 h-4" />, de: "Profi", en: "Pro" },
];

/**
 * Three-way segmented control to switch the presentation mode. Switching is
 * purely visual: every mode reads and writes the same data.
 */
export function ViewModeSwitch({
  value,
  onChange,
  variant = "full",
  className = "",
}: ViewModeSwitchProps) {
  const { tr } = useI18n();

  return (
    <div
      role="group"
      aria-label={tr("Ansicht", "View")}
      className={`inline-flex items-center rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-0.5 ${className}`}
    >
      {MODE_OPTIONS.map((mode) => {
        const active = value === mode.id;
        const label = tr(mode.de, mode.en);
        return (
          <button
            key={mode.id}
            type="button"
            onClick={() => onChange(mode.id)}
            aria-pressed={active}
            title={label}
            className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
              variant === "full" ? "" : "px-2"
            } ${
              active
                ? "bg-[var(--brand-soft)] text-[var(--brand)] border border-[var(--brand)]/40"
                : "text-[var(--text-muted)] hover:text-[var(--text)] border border-transparent"
            }`}
          >
            {mode.icon}
            {variant === "full" && <span>{label}</span>}
          </button>
        );
      })}
    </div>
  );
}
