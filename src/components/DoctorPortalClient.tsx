"use client";

import { useEffect, useState } from "react";
import { Lock, LogOut, ShieldAlert } from "lucide-react";
import { TimelineChart } from "./TimelineChart";
import { formatDateTimeDe } from "@/lib/client-types";
import {
  formatBlockedPermissionsSummary,
  type DoctorSharePermissions,
} from "@/lib/doctor-permissions";
import { ViewHelpButton } from "./ViewHelpButton";
import { BrandLogo } from "./BrandLogo";

interface DoctorPortalClientProps {
  token: string;
}

export function DoctorPortalClient({ token }: DoctorPortalClientProps) {
  const [status, setStatus] = useState<
    "loading" | "invalid" | "pin_required" | "authenticated"
  >("loading");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [meta, setMeta] = useState<{
    label?: string;
    patientName?: string;
    expiresAt?: string;
    permissions?: DoctorSharePermissions;
  }>({});

  useEffect(() => {
    async function check() {
      try {
        const res = await fetch(`/api/doctor/${encodeURIComponent(token)}/auth`);
        if (!res.ok) {
          setStatus("invalid");
          return;
        }
        const data = await res.json();
        if (!data.valid) {
          setStatus("invalid");
          return;
        }
        setMeta({
          label: data.label,
          patientName: data.patientName,
          expiresAt: data.expiresAt,
          permissions: data.permissions,
        });
        setStatus(data.authenticated ? "authenticated" : "pin_required");
      } catch {
        setStatus("invalid");
      }
    }
    check();
  }, [token]);

  async function handleVerifyPin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch(`/api/doctor/${encodeURIComponent(token)}/auth`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "PIN ungültig.");
        return;
      }
      setMeta({
        label: data.label,
        patientName: data.patientName,
        expiresAt: data.expiresAt,
        permissions: data.permissions,
      });
      setStatus("authenticated");
    } catch {
      setError("Verbindung fehlgeschlagen.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    await fetch(`/api/doctor/${encodeURIComponent(token)}/logout`, {
      method: "POST",
    });
    setPin("");
    setStatus("pin_required");
  }

  if (status === "loading") {
    return (
      <div className="min-h-dvh flex items-center justify-center text-sm text-[var(--text-muted)]">
        Prüfe Arzt-Freigabe…
      </div>
    );
  }

  if (status === "invalid") {
    return (
      <div className="min-h-dvh flex items-center justify-center p-4">
        <div className="card max-w-md w-full p-6 text-center flex flex-col items-center gap-3">
          <ShieldAlert className="w-10 h-10 text-amber-400" />
          <h1 className="text-lg font-bold">Freigabe nicht mehr gültig</h1>
          <p className="text-xs text-[var(--text-muted)]">
            Dieser Arzt-Link ist abgelaufen, wurde widerrufen oder existiert nicht. Bitte lassen Sie sich von Ihrer Patientin / Ihrem Patienten einen neuen Link ausstellen.
          </p>
        </div>
      </div>
    );
  }

  if (status === "pin_required") {
    return (
      <div className="min-h-dvh flex items-center justify-center p-4">
        <div className="card max-w-md w-full p-6 sm:p-8 flex flex-col gap-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <BrandLogo size="lg" variant="doctor" className="shadow-md" />
              <div>
                <h1 className="text-lg font-bold">Arzt-Ansicht (Nur-Lesen)</h1>
                <p className="text-xs text-[var(--text-muted)]">
                  {meta.label ? `Freigabe: ${meta.label}` : "Kopfschmerztagebuch-Auswertung"}
                </p>
              </div>
            </div>
            <ViewHelpButton view="doctor_pin" />
          </div>

          <form onSubmit={handleVerifyPin} className="flex flex-col gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Zugangs-PIN eingeben
              </label>
              <input
                type="password"
                inputMode="numeric"
                autoFocus
                required
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="6-stellige PIN"
                className="w-full rounded-xl px-4 py-3 text-center text-lg tracking-[0.35em] font-bold bg-[var(--surface-elevated)] border border-[var(--border)] focus:outline-none focus:border-[var(--brand)]"
              />
            </div>

            {error && (
              <div className="rounded-xl px-3.5 py-2.5 text-xs bg-red-500/15 border border-red-500/40 text-red-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl py-3 px-4 font-semibold text-sm bg-[var(--brand)] text-slate-950 hover:opacity-95 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4" />
              <span>{submitting ? "Prüfe…" : "Auswertungen öffnen"}</span>
            </button>
          </form>

          {meta.expiresAt && (
            <p className="text-[11px] text-center text-[var(--text-muted)]">
              Freigabe gültig bis {formatDateTimeDe(meta.expiresAt)}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh flex flex-col">
      <header className="sticky top-0 z-20 bg-[var(--surface)]/95 backdrop-blur-md border-b border-[var(--border)] px-4 sm:px-6 py-3">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BrandLogo size="md" variant="doctor" className="shadow-sm" />
            <div>
              <div className="text-sm font-bold flex items-center gap-2">
                <span>Arzt-Portal · {meta.patientName}</span>
                <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold bg-sky-500/15 border border-sky-500/40 text-sky-300">
                  Nur-Lesen
                </span>
              </div>
              {meta.expiresAt && (
                <div className="text-[11px] text-[var(--text-muted)]">
                  Freigabe „{meta.label}“ · gültig bis {formatDateTimeDe(meta.expiresAt)}
                  {meta.permissions &&
                    formatBlockedPermissionsSummary(meta.permissions).startsWith("Gesperrt:") && (
                      <span className="ml-1.5 text-amber-300">
                        · {formatBlockedPermissionsSummary(meta.permissions)}
                      </span>
                    )}
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="rounded-xl px-3 py-1.5 text-xs font-medium bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-red-400/50 inline-flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sitzung beenden</span>
          </button>
        </div>
      </header>

      <main className="flex-1 p-4 sm:p-6">
        <TimelineChart
          shareToken={token}
          patientName={meta.patientName}
          readOnly
          doctorPermissions={meta.permissions}
        />
      </main>

      <footer className="border-t border-[var(--border)] px-4 sm:px-6 py-3 text-center text-[11px] text-[var(--text-muted)]">
        Kopfschmerztagebuch · Patienten-Selbstangaben · Auswertung nach DMKG / ICHD-3 (NRS 0–10) · Kein Medizinprodukt – ersetzt keine ärztliche Diagnose.
      </footer>
    </div>
  );
}
