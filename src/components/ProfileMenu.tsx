"use client";

import { useEffect, useRef, useState } from "react";
import {
  LogOut,
  ArrowLeftRight,
  ChevronUp,
  X,
  UserRound,
  Loader2,
  ShieldCheck,
  Globe,
} from "lucide-react";
import type { UserProfile } from "@/lib/client-types";
import { LanguageToggle, useI18n, type Locale } from "@/lib/i18n";

interface ProfileMenuProps {
  user: UserProfile;
  variant: "sidebar" | "mobile-fab";
  onAccountSwitched: (nextUser: UserProfile) => void;
  onLogout: () => Promise<void>;
  onLocaleChange?: (next: Locale) => void;
}

function getInitials(displayName: string, username: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return (displayName.trim() || username).slice(0, 2).toUpperCase();
}

export function ProfileMenu({
  user,
  variant,
  onAccountSwitched,
  onLogout,
  onLocaleChange,
}: ProfileMenuProps) {
  const { tr } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);
  const [switchOpen, setSwitchOpen] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  // Close popover menu on outside click or Escape
  useEffect(() => {
    if (!menuOpen) return;
    function onPointerDown(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  // Open/close native <dialog>
  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (switchOpen && !dlg.open) {
      dlg.showModal();
    } else if (!switchOpen && dlg.open) {
      dlg.close();
    }
  }, [switchOpen]);

  function openSwitchDialog() {
    setMenuOpen(false);
    setError(null);
    setUsername("");
    setPassword("");
    setSwitchOpen(true);
  }

  async function handleSwitchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(
          data.error || tr("Anmeldung fehlgeschlagen.", "Sign-in failed.")
        );
        return;
      }
      setSwitchOpen(false);
      onAccountSwitched(data.user as UserProfile);
    } catch {
      setError(
        tr(
          "Netzwerkfehler beim Account-Wechsel.",
          "Network error while switching accounts."
        )
      );
    } finally {
      setSubmitting(false);
    }
  }

  const initials = getInitials(user.displayName, user.username);

  return (
    <>
      <div
        ref={containerRef}
        className={
          variant === "sidebar"
            ? "relative mt-auto pt-3 border-t border-[var(--border)]"
            : "md:hidden fixed bottom-4 left-3 z-40"
        }
      >
        {/* Popover menu opening upwards */}
        {menuOpen && (
          <div
            role="menu"
            className={`absolute bottom-full mb-2 w-60 rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-2xl p-2 flex flex-col gap-1 z-50 ${
              variant === "sidebar" ? "left-0 right-0 w-auto" : "left-0"
            }`}
          >
            <div className="px-2.5 py-2 border-b border-[var(--border)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold truncate">
                  {user.displayName}
                </span>
                <span className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold bg-[var(--brand-soft)] text-[var(--brand)] shrink-0">
                  {user.role === "admin"
                    ? tr("Admin", "Admin")
                    : tr("Patient", "Patient")}
                </span>
              </div>
              <div className="text-[11px] text-[var(--text-muted)] truncate">
                @{user.username}
              </div>
            </div>

            <div className="px-2.5 py-1.5 flex items-center justify-between gap-2 border-b border-[var(--border)]">
              <span className="text-xs font-semibold text-[var(--text-muted)] inline-flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-[var(--brand)] shrink-0" />
                {tr("Sprache", "Language")}
              </span>
              <LanguageToggle compact onAfterChange={onLocaleChange} />
            </div>

            <button
              type="button"
              role="menuitem"
              onClick={openSwitchDialog}
              className="w-full rounded-xl px-2.5 py-2 text-xs font-semibold text-left hover:bg-[var(--surface-elevated)] transition flex items-center gap-2"
            >
              <ArrowLeftRight className="w-4 h-4 text-[var(--brand)] shrink-0" />
              <span>{tr("Account wechseln", "Switch account")}</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={async () => {
                setMenuOpen(false);
                await onLogout();
              }}
              className="w-full rounded-xl px-2.5 py-2 text-xs font-semibold text-left text-red-400 hover:bg-red-500/10 transition flex items-center gap-2"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>{tr("Abmelden", "Sign out")}</span>
            </button>
          </div>
        )}

        {/* Trigger button */}
        {variant === "sidebar" ? (
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            title={tr(
              "Profil, Sprache, Account wechseln oder abmelden",
              "Profile, language, switch account or sign out"
            )}
            className="w-full rounded-xl p-2 bg-[var(--surface-elevated)] hover:border-[var(--brand)]/50 border border-[var(--border)] transition flex items-center gap-2.5 text-left"
          >
            <div className="w-9 h-9 rounded-full bg-[var(--brand)] text-slate-950 font-bold text-xs flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold truncate">
                {user.displayName}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] truncate">
                @{user.username}
              </div>
            </div>
            <ChevronUp
              className={`w-4 h-4 text-[var(--text-muted)] shrink-0 transition-transform ${
                menuOpen ? "rotate-180" : ""
              }`}
            />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            aria-label={tr(
              "Profilmenü öffnen (Sprache, Account wechseln oder abmelden)",
              "Open profile menu (language, switch account or sign out)"
            )}
            className="w-11 h-11 rounded-full bg-[var(--surface)] border-2 border-[var(--brand)]/60 shadow-lg flex items-center justify-center relative"
          >
            <span className="w-9 h-9 rounded-full bg-[var(--brand)] text-slate-950 font-bold text-xs flex items-center justify-center">
              {initials}
            </span>
          </button>
        )}
      </div>

      {/* Switch account dialog */}
      <dialog
        ref={dialogRef}
        onClose={() => setSwitchOpen(false)}
        onClick={(e) => {
          if (e.target === dialogRef.current) setSwitchOpen(false);
        }}
      >
        <div className="p-5 flex flex-col gap-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[var(--brand-soft)] border border-[var(--brand)]/40 flex items-center justify-center">
                <UserRound className="w-5 h-5 text-[var(--brand)]" />
              </div>
              <div>
                <h3 className="text-sm font-bold">
                  {tr("Account wechseln", "Switch account")}
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  {tr("Aktuell angemeldet:", "Currently signed in:")}{" "}
                  <strong>{user.displayName}</strong> (@{user.username})
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSwitchOpen(false)}
              aria-label={tr("Schließen", "Close")}
              className="p-1.5 rounded-lg hover:bg-[var(--surface-elevated)] text-[var(--text-muted)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSwitchSubmit} className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">
                {tr("Benutzername oder E-Mail", "Username or email")}
              </label>
              <input
                type="text"
                required
                autoFocus
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={tr(
                  "z. B. demo oder deine E-Mail",
                  "e.g. demo or your email"
                )}
                className="rounded-xl px-3 py-2.5 text-sm bg-[var(--surface-elevated)] border border-[var(--border)]"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">
                {tr("Passwort", "Password")}
              </label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={tr("Passwort eingeben", "Enter password")}
                className="rounded-xl px-3 py-2.5 text-sm bg-[var(--surface-elevated)] border border-[var(--border)]"
              />
            </div>

            {error && (
              <div className="rounded-xl px-3 py-2 text-xs bg-red-500/15 border border-red-500/40 text-red-300">
                {error}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setSwitchOpen(false)}
                className="rounded-xl px-3.5 py-2 text-xs font-semibold bg-[var(--surface-elevated)] border border-[var(--border)]"
              >
                {tr("Abbrechen", "Cancel")}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl px-4 py-2 text-xs font-bold bg-[var(--brand)] text-slate-950 hover:opacity-95 transition inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5" />
                )}
                <span>{tr("Wechseln & anmelden", "Switch & sign in")}</span>
              </button>
            </div>
          </form>
        </div>
      </dialog>
    </>
  );
}
