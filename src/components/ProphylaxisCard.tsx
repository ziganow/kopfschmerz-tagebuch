"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations, useI18n } from "@/lib/i18n";
import {
  Syringe,
  Plus,
  Trash2,
  CheckCircle2,
  CalendarClock,
  PauseCircle,
  PlayCircle,
  Loader2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import {
  INJECTION_SITES,
  PROPHYLAXIS_CATEGORY_LABELS,
  PROPHYLAXIS_PRESETS,
  type ProphylaxisCategory,
} from "@/lib/constants";
import type { ProphylaxisPlanDto } from "@/lib/client-types";
import { formatDateTimeDe, formatShortDateDe } from "@/lib/client-types";

interface ProphylaxisCardProps {
  mode: "settings" | "quick";
  onChanged?: () => Promise<void> | void;
}

function toLocalDateStr(d: Date): string {
  const offset = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 10);
}

function toLocalDateTimeStr(d: Date): string {
  const offset = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

export function ProphylaxisCard({ mode, onChanged }: ProphylaxisCardProps) {
  const { t } = useTranslations();
  const { tr } = useI18n();
  const [plans, setPlans] = useState<ProphylaxisPlanDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  // Neues Medikament anlegen (nur in mode="settings")
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState("Aimovig (Erenumab)");
  const [category, setCategory] = useState<ProphylaxisCategory>("cgrp_injection");
  const [dosage, setDosage] = useState("70 mg");
  const [intervalDays, setIntervalDays] = useState<string>("28");
  const [intervalLabel, setIntervalLabel] = useState("alle 28 Tage (monatlich)");
  const [startedAt, setStartedAt] = useState(() => toLocalDateStr(new Date()));
  const [notes, setNotes] = useState("");
  const [logInitialDose, setLogInitialDose] = useState(true);

  // Dosis / Spritze dokumentieren
  const [dosePlanId, setDosePlanId] = useState<string | null>(null);
  const [doseTime, setDoseTime] = useState(() => toLocalDateTimeStr(new Date()));
  const [doseDosage, setDoseDosage] = useState("");
  const [doseSite, setDoseSite] = useState(INJECTION_SITES[0]);
  const [doseNotes, setDoseNotes] = useState("");
  const [expandedPlanId, setExpandedPlanId] = useState<string | null>(null);

  const loadPlans = useCallback(async () => {
    try {
      const res = await fetch("/api/prophylaxis");
      if (res.ok) {
        const data = await res.json();
        setPlans(data.plans ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  function applyPreset(preset: (typeof PROPHYLAXIS_PRESETS)[number]) {
    setName(preset.name);
    setCategory(preset.category);
    setDosage(preset.dosage);
    setIntervalDays(String(preset.intervalDays));
    setIntervalLabel(preset.intervalLabel);
    setLogInitialDose(preset.intervalDays > 1);
  }

  function openDoseLogger(plan: ProphylaxisPlanDto) {
    if (dosePlanId === plan.id) {
      setDosePlanId(null);
      return;
    }
    setDosePlanId(plan.id);
    setDoseTime(toLocalDateTimeStr(new Date()));
    setDoseDosage(plan.dosage ?? "");
    // Automatisch die andere Injektionsseite vorschlagen, wenn zuletzt links/rechts genutzt
    const lastSite = plan.doses[0]?.injectionSite;
    const nextIdx = lastSite
      ? (INJECTION_SITES.indexOf(lastSite) + 1) % INJECTION_SITES.length
      : 0;
    setDoseSite(INJECTION_SITES[nextIdx] ?? INJECTION_SITES[0]);
    setDoseNotes("");
  }

  async function handleCreatePlan(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/prophylaxis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "plan",
          name: name.trim(),
          category,
          dosage: dosage.trim() || null,
          intervalDays: intervalDays ? Number(intervalDays) : null,
          intervalLabel: intervalLabel.trim() || null,
          startedAt,
          notes: notes.trim() || null,
          logInitialDose,
        }),
      });
      if (res.ok) {
        setShowAddForm(false);
        setNotes("");
        setMsg(`Langzeit-Therapie „${name.trim()}“ gespeichert.`);
        await loadPlans();
        await onChanged?.();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleLogDose(e: React.FormEvent, plan: ProphylaxisPlanDto) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const isInjection =
        plan.category === "cgrp_injection" ||
        plan.category === "botox" ||
        plan.category === "infusion";
      const res = await fetch("/api/prophylaxis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "dose",
          planId: plan.id,
          takenAt: new Date(doseTime).toISOString(),
          dosage: doseDosage.trim() || plan.dosage || null,
          injectionSite: isInjection ? doseSite : null,
          notes: doseNotes.trim() || null,
        }),
      });
      if (res.ok) {
        setDosePlanId(null);
        setMsg(`Gabe für „${plan.name}“ dokumentiert.`);
        await loadPlans();
        await onChanged?.();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleEnded(plan: ProphylaxisPlanDto) {
    setBusy(true);
    try {
      await fetch("/api/prophylaxis", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: plan.id,
          endedAt: plan.endedAt ? null : toLocalDateStr(new Date()),
        }),
      });
      await loadPlans();
      await onChanged?.();
    } finally {
      setBusy(false);
    }
  }

  async function handleDeletePlan(planId: string) {
    if (!confirm(tr("Diese Langzeit-Prophylaxe inkl. aller dokumentierten Gaben löschen?", "Delete this long-term prophylaxis and all doses?"))) {
      return;
    }
    setBusy(true);
    try {
      await fetch(`/api/prophylaxis?id=${encodeURIComponent(planId)}`, {
        method: "DELETE",
      });
      await loadPlans();
      await onChanged?.();
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteDose(doseId: string) {
    setBusy(true);
    try {
      await fetch(`/api/prophylaxis?doseId=${encodeURIComponent(doseId)}`, {
        method: "DELETE",
      });
      await loadPlans();
      await onChanged?.();
    } finally {
      setBusy(false);
    }
  }

  // KOMPAKT-MODUS AUF "JETZT": nur anzeigen, wenn mindestens eine aktive Intervall-Prophylaxe (z. B. Aimovig) existiert
  if (mode === "quick") {
    const activeIntervalPlans = plans.filter(
      (p) => !p.endedAt && (p.category === "cgrp_injection" || p.category === "botox" || p.category === "infusion" || (p.intervalDays ?? 0) >= 7)
    );
    if (loading || activeIntervalPlans.length === 0) return null;

    return (
      <section className="card p-3.5 border-teal-500/40 bg-teal-500/5 flex flex-col gap-2.5">
        {activeIntervalPlans.map((plan) => {
          const isDue = plan.daysUntilDue != null && plan.daysUntilDue <= 3;
          const isOverdue = plan.daysUntilDue != null && plan.daysUntilDue < 0;
          const openForm = dosePlanId === plan.id;

          return (
            <div key={plan.id} className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-teal-500/15 border border-teal-500/40 flex items-center justify-center shrink-0">
                    <Syringe className="w-4 h-4 text-teal-400" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold flex flex-wrap items-center gap-1.5">
                      <span className="truncate">
                        {plan.name} {plan.dosage ? `(${plan.dosage})` : ""}
                      </span>
                      {plan.daysUntilDue != null && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                            isOverdue
                              ? "bg-red-500/15 border-red-500/40 text-red-300"
                              : isDue
                              ? "bg-amber-500/15 border-amber-500/40 text-amber-300"
                              : "bg-teal-500/15 border-teal-500/35 text-teal-300"
                          }`}
                        >
                          {isOverdue
                            ? `${Math.abs(plan.daysUntilDue)} T. ${tr("überfällig", "overdue")}`
                            : plan.daysUntilDue === 0
                            ? t("prophylaxis.today")
                            : `${tr("Nächste in", "in")} ${plan.daysUntilDue} T.`}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {plan.lastDoseAt
                        ? `Zuletzt: ${formatShortDateDe(plan.lastDoseAt)}${
                            plan.doses[0]?.injectionSite
                              ? ` (${plan.doses[0].injectionSite})`
                              : ""
                          }`
                        : `Aktiv seit ${plan.startedAt}`}
                      {plan.intervalLabel ? ` · ${plan.intervalLabel}` : ""}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openDoseLogger(plan)}
                  className="rounded-xl px-3 py-1.5 text-xs font-semibold bg-teal-600 text-white hover:opacity-95 transition inline-flex items-center gap-1.5 shrink-0"
                >
                  <Syringe className="w-3.5 h-3.5" />
                  <span>{openForm ? t("prophylaxis.close") : t("prophylaxis.logInjection")}</span>
                </button>
              </div>

              {openForm && (
                <form
                  onSubmit={(e) => handleLogDose(e, plan)}
                  className="rounded-xl p-3 bg-[var(--surface)] border border-[var(--border)] grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs"
                >
                  <div>
                    <label className="block text-[10px] text-[var(--text-muted)] mb-1">
                      Datum &amp; Uhrzeit
                    </label>
                    <input
                      type="datetime-local"
                      required
                      value={doseTime}
                      onChange={(e) => setDoseTime(e.target.value)}
                      className="w-full rounded-lg px-2.5 py-1.5 bg-[var(--surface-elevated)] border border-[var(--border)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[var(--text-muted)] mb-1">
                      {t("prophylaxis.injectionSite")}
                    </label>
                    <select
                      value={doseSite}
                      onChange={(e) => setDoseSite(e.target.value)}
                      className="w-full rounded-lg px-2.5 py-1.5 bg-[var(--surface-elevated)] border border-[var(--border)]"
                    >
                      {INJECTION_SITES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full rounded-lg py-1.5 px-3 font-bold bg-[var(--brand)] text-slate-950 inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      {busy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      <span>Jetzt speichern</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          );
        })}

        {msg && (
          <div className="text-[11px] text-emerald-300 font-medium">{msg}</div>
        )}
      </section>
    );
  }

  // VOLLSTÄNDIGE VERWALTUNG IN "EINSTELLUNGEN"
  return (
    <section className="card p-4 sm:p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <Syringe className="w-5 h-5 text-teal-400 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-bold">
              Langzeit-Prophylaxe &amp; Anti-Migräne-Spritze (z. B. Aimovig)
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Dokumentiere monatliche CGRP-Spritzen (Aimovig, Ajovy, Emgality) oder tägliche Prophylaxen. Wird prominent in Auswertung, A4-Arzt-PDF (inkl. Wearing-Off &amp; 50%-Responder-Check) und der KI-Bewertung berücksichtigt.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="rounded-xl px-3 py-1.5 text-xs font-semibold bg-[var(--brand)] text-slate-950 hover:opacity-95 inline-flex items-center gap-1 shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{showAddForm ? t("ui.cancel") : t("prophylaxis.addTherapy")}</span>
        </button>
      </div>

      {/* Neue Langzeit-Prophylaxe anlegen */}
      {showAddForm && (
        <form
          onSubmit={handleCreatePlan}
          className="rounded-xl p-3.5 bg-[var(--surface-elevated)] border border-[var(--border)] flex flex-col gap-3 text-xs"
        >
          <div>
            <div className="text-[11px] font-semibold text-[var(--text-muted)] mb-1.5">
              Schnellauswahl (DGN / DMKG):
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PROPHYLAXIS_PRESETS.map((p) => (
                <button
                  key={`${p.name}-${p.dosage}`}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className={`rounded-full px-2.5 py-1 text-[11px] border transition ${
                    name === p.name && dosage === p.dosage
                      ? "bg-teal-500/20 border-teal-400 text-teal-300 font-semibold"
                      : "bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
                  }`}
                >
                  {p.category === "cgrp_injection" ? "💉 " : ""}
                  {p.name} {p.dosage}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                {t("prophylaxis.medication")} / Wirkstoff
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("prophylaxis.example")}
                className="w-full rounded-xl px-3 py-2 bg-[var(--surface)] border border-[var(--border)]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                {t("prophylaxis.therapyType")}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ProphylaxisCategory)}
                className="w-full rounded-xl px-3 py-2 bg-[var(--surface)] border border-[var(--border)]"
              >
                {Object.entries(PROPHYLAXIS_CATEGORY_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                {t("prophylaxis.dosage")}
              </label>
              <input
                type="text"
                value={dosage}
                onChange={(e) => setDosage(e.target.value)}
                placeholder={t("prophylaxis.exampleDose")}
                className="w-full rounded-xl px-3 py-2 bg-[var(--surface)] border border-[var(--border)]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                  {t("prophylaxis.interval")}
                </label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={intervalDays}
                  onChange={(e) => setIntervalDays(e.target.value)}
                  className="w-full rounded-xl px-3 py-2 bg-[var(--surface)] border border-[var(--border)]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                  {t("prophylaxis.rhythm")}
                </label>
                <input
                  type="text"
                  value={intervalLabel}
                  onChange={(e) => setIntervalLabel(e.target.value)}
                  placeholder="alle 28 Tage"
                  className="w-full rounded-xl px-3 py-2 bg-[var(--surface)] border border-[var(--border)]"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                {t("prophylaxis.startDate")}
              </label>
              <input
                type="date"
                required
                value={startedAt}
                onChange={(e) => setStartedAt(e.target.value)}
                className="w-full rounded-xl px-3 py-2 bg-[var(--surface)] border border-[var(--border)]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                {t("prophylaxis.notes")}
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="z. B. Neurologie-Verordnung, gut vertragen"
                className="w-full rounded-xl px-3 py-2 bg-[var(--surface)] border border-[var(--border)]"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={logInitialDose}
              onChange={(e) => setLogInitialDose(e.target.checked)}
              className="accent-[var(--brand)]"
            />
            <span>{t("prophylaxis.logInitial")}</span>
          </label>

          <button
            type="submit"
            disabled={busy}
            className="self-start rounded-xl px-4 py-2 font-bold bg-[var(--brand)] text-slate-950 disabled:opacity-50"
          >
            {busy ? t("prophylaxis.saving") : t("prophylaxis.save")}
          </button>
        </form>
      )}

      {msg && (
        <div className="rounded-xl px-3 py-2 text-xs bg-emerald-500/15 border border-emerald-500/35 text-emerald-300">
          {msg}
        </div>
      )}

      {/* Liste der Langzeit-Therapien */}
      {loading ? (
        <div className="text-xs text-[var(--text-muted)]">{t("prophylaxis.loading")}</div>
      ) : plans.length === 0 ? (
        <div className="rounded-xl p-4 bg-[var(--surface-elevated)] border border-[var(--border)] text-xs text-[var(--text-muted)]">
          Noch keine Langzeit-Prophylaxe hinterlegt. Klicke oben auf <strong>„Therapie hinzufügen“</strong>, um z. B. eine monatliche <strong>Aimovig-Spritze</strong> anzulegen.
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {plans.map((plan) => {
            const active = !plan.endedAt;
            const isInjection =
              plan.category === "cgrp_injection" ||
              plan.category === "botox" ||
              plan.category === "infusion";
            const expanded = expandedPlanId === plan.id;

            return (
              <div
                key={plan.id}
                className={`rounded-xl p-3.5 border flex flex-col gap-2.5 text-xs ${
                  active
                    ? "bg-[var(--surface-elevated)] border-teal-500/35"
                    : "bg-[var(--surface-elevated)]/50 border-[var(--border)] opacity-80"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold flex flex-wrap items-center gap-1.5">
                      <span>
                        {isInjection ? "💉 " : "🛡️ "}
                        {plan.name}
                        {plan.dosage ? ` (${plan.dosage})` : ""}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          active
                            ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/35"
                            : "bg-slate-500/20 text-[var(--text-muted)]"
                        }`}
                      >
                        {active ? t("prophylaxis.active") : `${t("prophylaxis.ended")} (${plan.endedAt})`}
                      </span>
                      {active && plan.daysUntilDue != null && (
                        <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold bg-teal-500/15 border border-teal-500/35 text-teal-300 inline-flex items-center gap-1">
                          <CalendarClock className="w-3 h-3" />
                          {plan.daysUntilDue < 0
                            ? `${Math.abs(plan.daysUntilDue)} T. ${tr("überfällig", "overdue")}`
                            : plan.daysUntilDue === 0
                            ? t("prophylaxis.today")
                            : `in ${plan.daysUntilDue} T. fällig`}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      {PROPHYLAXIS_CATEGORY_LABELS[plan.category]} · seit {plan.startedAt}
                      {plan.intervalLabel ? ` · ${plan.intervalLabel}` : ""}
                      {` · ${plan.doses.length} dokumentierte Gabe(n)`}
                    </div>
                    {plan.notes && (
                      <div className="text-[11px] text-[var(--text-muted)] italic mt-0.5">
                        {plan.notes}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {active && (
                      <button
                        type="button"
                        onClick={() => openDoseLogger(plan)}
                        className="rounded-lg px-2.5 py-1.5 bg-teal-600 text-white font-semibold inline-flex items-center gap-1"
                      >
                        <Syringe className="w-3.5 h-3.5" />
                        <span>{t("prophylaxis.logDose")}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleToggleEnded(plan)}
                      disabled={busy}
                      className="rounded-lg px-2.5 py-1.5 bg-[var(--surface)] border border-[var(--border)] inline-flex items-center gap-1"
                      title={active ? "Therapie als beendet markieren" : "Therapie wieder aktivieren"}
                    >
                      {active ? (
                        <>
                          <PauseCircle className="w-3.5 h-3.5" />
                          <span>Beenden</span>
                        </>
                      ) : (
                        <>
                          <PlayCircle className="w-3.5 h-3.5" />
                          <span>Reaktivieren</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePlan(plan.id)}
                      disabled={busy}
                      className="rounded-lg p-1.5 bg-red-500/15 border border-red-500/35 text-red-300"
                      aria-label="Therapie löschen"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Formular zum Eintragen einer konkreten Spritze / Dosis */}
                {dosePlanId === plan.id && (
                  <form
                    onSubmit={(e) => handleLogDose(e, plan)}
                    className="rounded-xl p-3 bg-[var(--surface)] border border-[var(--border)] grid grid-cols-1 sm:grid-cols-4 gap-2"
                  >
                    <div>
                      <label className="block text-[10px] text-[var(--text-muted)] mb-1">
                        Datum &amp; Uhrzeit
                      </label>
                      <input
                        type="datetime-local"
                        required
                        value={doseTime}
                        onChange={(e) => setDoseTime(e.target.value)}
                        className="w-full rounded-lg px-2 py-1.5 bg-[var(--surface-elevated)] border border-[var(--border)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[var(--text-muted)] mb-1">
                        {t("prophylaxis.dose")}
                      </label>
                      <input
                        type="text"
                        value={doseDosage}
                        onChange={(e) => setDoseDosage(e.target.value)}
                        placeholder={plan.dosage ?? "70 mg"}
                        className="w-full rounded-lg px-2 py-1.5 bg-[var(--surface-elevated)] border border-[var(--border)]"
                      />
                    </div>
                    {isInjection ? (
                      <div>
                        <label className="block text-[10px] text-[var(--text-muted)] mb-1">
                          Injektionsstelle
                        </label>
                        <select
                          value={doseSite}
                          onChange={(e) => setDoseSite(e.target.value)}
                          className="w-full rounded-lg px-2 py-1.5 bg-[var(--surface-elevated)] border border-[var(--border)]"
                        >
                          {INJECTION_SITES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <div>
                        <label className="block text-[10px] text-[var(--text-muted)] mb-1">
                          Notiz (optional)
                        </label>
                        <input
                          type="text"
                          value={doseNotes}
                          onChange={(e) => setDoseNotes(e.target.value)}
                          className="w-full rounded-lg px-2 py-1.5 bg-[var(--surface-elevated)] border border-[var(--border)]"
                        />
                      </div>
                    )}
                    <div className="flex items-end">
                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full rounded-lg py-1.5 px-3 font-bold bg-[var(--brand)] text-slate-950 disabled:opacity-50"
                      >
                        {t("ui.save")}
                      </button>
                    </div>
                  </form>
                )}

                {/* Protokoll der dokumentierten Gaben */}
                {plan.doses.length > 0 && (
                  <div className="pt-1 border-t border-[var(--border)]/60">
                    <button
                      type="button"
                      onClick={() => setExpandedPlanId(expanded ? null : plan.id)}
                      className="text-[11px] font-medium text-[var(--brand)] inline-flex items-center gap-1"
                    >
                      {expanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                      <span>
                        Dokumentierte Gaben ({plan.doses.length})
                      </span>
                    </button>
                    {expanded && (
                      <div className="mt-2 flex flex-col gap-1 max-h-48 overflow-y-auto">
                        {plan.doses.map((d) => (
                          <div
                            key={d.id}
                            className="rounded-lg px-2.5 py-1.5 bg-[var(--surface)] border border-[var(--border)] flex items-center justify-between gap-2 text-[11px]"
                          >
                            <span>
                              <strong>{formatDateTimeDe(d.takenAt)}</strong>
                              {d.dosage ? ` · ${d.dosage}` : ""}
                              {d.injectionSite ? ` · ${d.injectionSite}` : ""}
                              {d.notes ? ` · ${d.notes}` : ""}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteDose(d.id)}
                              className="text-[var(--text-muted)] hover:text-red-400 p-0.5"
                              aria-label="Gabe löschen"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
