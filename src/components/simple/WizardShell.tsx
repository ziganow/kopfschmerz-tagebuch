"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";

interface WizardShellProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  /** One-based progress indicator, e.g. { current: 2, total: 3 }. */
  progress?: { current: number; total: number };
  onBack?: () => void;
  backLabel?: string;
  /** Closes/aborts the whole wizard (shows an X in the header). */
  onCancel?: () => void;
  cancelLabel?: string;
  nextLabel?: string;
  onNext?: () => void;
  nextDisabled?: boolean;
  nextBusy?: boolean;
  skipLabel?: string;
  onSkip?: () => void;
  /** Optional secondary action (e.g. "Save now" in the calendar assistant). */
  secondaryLabel?: string;
  onSecondary?: () => void;
  secondaryDisabled?: boolean;
  children: React.ReactNode;
}

/**
 * Shared layout for a single wizard step: back/progress header, prompt, body and
 * a large primary action. All steps of the Simple view use this shell so the
 * guidance looks and behaves identically.
 */
export function WizardShell({
  title,
  subtitle,
  icon,
  progress,
  onBack,
  backLabel,
  onCancel,
  cancelLabel,
  nextLabel,
  onNext,
  nextDisabled,
  nextBusy,
  skipLabel,
  onSkip,
  secondaryLabel,
  onSecondary,
  secondaryDisabled,
  children,
}: WizardShellProps) {
  const { tr } = useI18n();
  const canAdvance = Boolean(onNext) && !nextDisabled && !nextBusy;

  return (
    <section className="card p-4 sm:p-6 flex flex-col gap-5 w-full">
      <div className="flex items-center gap-3 min-w-0">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label={backLabel ?? tr("Zurück", "Back")}
            title={backLabel ?? tr("Zurück", "Back")}
            className="shrink-0 rounded-full p-2 text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-elevated)] transition"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold flex items-center gap-2 min-w-0">
            {icon}
            <span className="truncate">{title}</span>
          </h2>
          {subtitle && (
            <p className="text-xs text-[var(--text-muted)] mt-0.5">{subtitle}</p>
          )}
        </div>
        {progress && progress.total > 1 && (
          <span className="shrink-0 text-xs font-semibold text-[var(--text-muted)]">
            {progress.current}/{progress.total}
          </span>
        )}
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            aria-label={cancelLabel ?? tr("Abbrechen", "Cancel")}
            title={cancelLabel ?? tr("Abbrechen", "Cancel")}
            className="shrink-0 rounded-full p-2 text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-elevated)] transition"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {progress && progress.total > 1 && (
        <div className="flex gap-1.5" aria-hidden>
          {Array.from({ length: progress.total }).map((_, i) => (
            <span
              key={i}
              className={`h-1.5 flex-1 rounded-full transition ${
                i < progress.current
                  ? "bg-[var(--brand)]"
                  : "bg-[var(--surface-elevated)]"
              }`}
            />
          ))}
        </div>
      )}

      <div className="flex flex-col gap-4">{children}</div>

      {(onNext || onSkip || onSecondary) && (
        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          {onSecondary && (
            <button
              type="button"
              disabled={secondaryDisabled ?? nextBusy}
              onClick={onSecondary}
              className="mr-auto rounded-xl px-4 py-3 text-sm font-semibold bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)] disabled:opacity-50 transition"
            >
              {secondaryLabel ?? tr("Direkt speichern", "Save now")}
            </button>
          )}
          {onSkip && (
            <button
              type="button"
              disabled={nextBusy}
              onClick={onSkip}
              className="rounded-xl px-4 py-3 text-sm font-semibold text-[var(--text-muted)] hover:text-[var(--text)] disabled:opacity-50"
            >
              {skipLabel ?? tr("Überspringen", "Skip")}
            </button>
          )}
          {onNext && (
            <button
              type="button"
              disabled={!canAdvance}
              onClick={onNext}
              className="rounded-2xl px-6 py-3 font-bold text-base bg-gradient-to-r from-orange-500 to-rose-500 hover:opacity-95 text-white shadow-lg shadow-rose-500/25 disabled:opacity-50 transition flex items-center justify-center gap-2"
            >
              <span>{nextBusy ? tr("Speichere…", "Saving…") : nextLabel}</span>
              {!nextBusy && <ChevronRight className="w-5 h-5" />}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
