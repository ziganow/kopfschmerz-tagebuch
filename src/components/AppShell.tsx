"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  History,
  LineChart,
  Settings,
} from "lucide-react";
import type {
  ContextEventDto,
  EpisodeDto,
  TagDto,
  UserProfile,
} from "@/lib/client-types";
import type {
  DiarySubView,
  HistoryDisplayMode,
  TimelinePreferences,
  ViewMode,
} from "@/lib/preferences";
import { normalizeViewMode } from "@/lib/preferences";
import {
  useI18n,
  LanguageToggle,
  ThemeToggle,
  type Locale,
} from "@/lib/i18n";
import { AuthGate } from "./AuthGate";
import { QuickLogView } from "./QuickLogView";
import { HistoryView } from "./HistoryView";
import { TimelineChart } from "./TimelineChart";
import { SettingsView } from "./SettingsView";
import { ProfileMenu } from "./ProfileMenu";
import { BrandLogo } from "./BrandLogo";
import { ViewModeSwitch } from "./ViewModeSwitch";
import { SimpleWizard } from "./simple/SimpleWizard";

type TabId = "now" | "history" | "analytics" | "settings";

export function AppShell() {
  const { setLocale, tr } = useI18n();
  const [authLoaded, setAuthLoaded] = useState(false);
  const [initialized, setInitialized] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [tab, setTab] = useState<TabId>("now");
  const prefSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("kopf_active_tab");
      if (
        saved === "now" ||
        saved === "history" ||
        saved === "analytics" ||
        saved === "settings"
      ) {
        setTab(saved);
      }
    } catch {
      // ignorieren
    }
  }, []);

  function switchTab(next: TabId) {
    setTab(next);
    try {
      localStorage.setItem("kopf_active_tab", next);
    } catch {
      // ignorieren
    }
  }

  const handleSaveTimelinePreferences = useCallback(
    (timeline: TimelinePreferences) => {
      setUser((prev) =>
        prev
          ? {
              ...prev,
              preferences: {
                ...(prev.preferences ?? {}),
                timeline,
              },
            }
          : prev
      );
      if (prefSaveTimerRef.current) clearTimeout(prefSaveTimerRef.current);
      prefSaveTimerRef.current = setTimeout(() => {
        fetch("/api/users/me", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ preferences: { timeline } }),
        }).catch(() => {});
      }, 400);
    },
    []
  );

  const handleSaveDiarySubView = useCallback((diarySubView: DiarySubView) => {
    setUser((prev) =>
      prev
        ? {
            ...prev,
            preferences: {
              ...(prev.preferences ?? {}),
              diarySubView,
            },
          }
        : prev
    );
    fetch("/api/users/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ preferences: { diarySubView } }),
    }).catch(() => {});
  }, []);

  const handleSaveLocale = useCallback((nextLocale: Locale) => {
    setUser((prev) =>
      prev
        ? {
            ...prev,
            preferences: {
              ...(prev.preferences ?? {}),
              locale: nextLocale,
            },
          }
        : prev
    );
    fetch("/api/users/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ preferences: { locale: nextLocale } }),
    }).catch(() => {});
  }, []);

  const handleSaveViewMode = useCallback((viewMode: ViewMode) => {
    setUser((prev) =>
      prev
        ? {
            ...prev,
            preferences: {
              ...(prev.preferences ?? {}),
              viewMode,
            },
          }
        : prev
    );
    fetch("/api/users/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ preferences: { viewMode } }),
    }).catch(() => {});
  }, []);

  const [activeEpisode, setActiveEpisode] = useState<EpisodeDto | null>(null);
  const [episodes, setEpisodes] = useState<EpisodeDto[]>([]);
  const [standaloneEvents, setStandaloneEvents] = useState<ContextEventDto[]>([]);
  const [tags, setTags] = useState<TagDto[]>([]);

  const loadData = useCallback(async () => {
    const [epRes, tagRes, evRes] = await Promise.all([
      fetch("/api/episodes?limit=500"),
      fetch("/api/tags?includeArchived=true"),
      fetch("/api/events"),
    ]);
    if (epRes.ok) {
      const epData = await epRes.json();
      setEpisodes(epData.episodes || []);
      setActiveEpisode(epData.activeEpisode || null);
    }
    if (tagRes.ok) {
      const tagData = await tagRes.json();
      setTags(tagData.tags || []);
    }
    if (evRes.ok) {
      const evData = await evRes.json();
      const allEv = (evData.events || []) as ContextEventDto[];
      setStandaloneEvents(allEv.filter((e) => !e.episodeId));
    }
  }, []);

  useEffect(() => {
    async function boot() {
      try {
        const res = await fetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          setInitialized(Boolean(data.initialized));
          setUser(data.user ?? null);
        }
      } finally {
        setAuthLoaded(true);
      }
    }
    boot();
  }, []);

  useEffect(() => {
    if (user?.preferences?.locale) {
      setLocale(user.preferences.locale);
    }
  }, [user?.id, user?.preferences?.locale, setLocale]);

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user, loadData]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    try {
      localStorage.removeItem("kopf_prefs_v1");
    } catch {
      // ignorieren
    }
    setUser(null);
    setEpisodes([]);
    setActiveEpisode(null);
    setStandaloneEvents([]);
    setTags([]);
    setTab("now");
  }

  function handleAccountSwitched(nextUser: UserProfile) {
    try {
      localStorage.removeItem("kopf_prefs_v1");
    } catch {
      // ignorieren
    }
    setEpisodes([]);
    setActiveEpisode(null);
    setStandaloneEvents([]);
    setTags([]);
    setUser(nextUser);
  }

  function handleTagCreated(newTag: TagDto) {
    setTags((prev) => {
      if (prev.some((t) => t.id === newTag.id)) return prev;
      return [newTag, ...prev];
    });
  }

  if (!authLoaded) {
    return (
      <div className="min-h-dvh flex items-center justify-center text-sm text-[var(--text-muted)]">
        {tr("Kopfschmerztagebuch wird geladen…", "Loading Headache Diary…")}
      </div>
    );
  }

  if (!user) {
    return (
      <AuthGate
        initialized={initialized}
        onAuthenticated={(u) => {
          setInitialized(true);
          setUser(u);
        }}
      />
    );
  }

  const historyMode: HistoryDisplayMode = user.preferences?.historyMode ?? "list";
  const diarySubView: DiarySubView = user.preferences?.diarySubView ?? "day";
  const viewMode: ViewMode = normalizeViewMode(user.preferences?.viewMode);

  const navItems: Array<{
    id: TabId;
    label: string;
    icon: React.ReactNode;
    badge?: boolean;
  }> = [
    {
      id: "now",
      label: tr("Jetzt", "Now"),
      icon: <Activity className="w-5 h-5" />,
      badge: Boolean(activeEpisode),
    },
    {
      id: "history",
      label:
        historyMode === "diary"
          ? tr("Tagebuch", "Diary")
          : tr("Verlauf", "History"),
      icon: <History className="w-5 h-5" />,
    },
    {
      id: "analytics",
      label: tr("Auswertung", "Analytics"),
      icon: <LineChart className="w-5 h-5" />,
    },
    {
      id: "settings",
      label: tr("Mehr", "More"),
      icon: <Settings className="w-5 h-5" />,
    },
  ];

  return (
    <div className="min-h-dvh w-full max-w-full flex flex-col md:flex-row">
      {/* DESKTOP SIDEBAR */}
      <aside className="hidden md:flex md:flex-col md:w-60 shrink-0 border-r border-[var(--border)] bg-[var(--surface)] p-4 gap-6 sticky top-0 h-dvh">
        <div className="flex items-center gap-2.5 px-1.5 pt-1">
          <BrandLogo size="md" className="shadow-sm" />
          <div className="min-w-0">
            <div className="font-bold text-sm truncate leading-tight">
              {tr("Kopfschmerz", "Headache")}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] truncate">
              {user.displayName}
            </div>
          </div>
        </div>

        <nav
          className="flex flex-col gap-1"
          aria-label={tr("Hauptnavigation", "Main navigation")}
        >
          {navItems.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-[var(--brand-soft)] text-[var(--text)] border border-[var(--brand)]/40"
                    : "text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-elevated)] border border-transparent"
                }`}
              >
                <span className="flex items-center gap-3">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.badge && (
                  <span className="w-2.5 h-2.5 rounded-full bg-orange-500 animate-pulse" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Always-visible view-mode switcher (Simple / Advanced / Pro) */}
        <div className="flex flex-col gap-1.5">
          <span className="px-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            {tr("Ansicht", "View")}
          </span>
          <ViewModeSwitch
            value={viewMode}
            onChange={handleSaveViewMode}
            variant="compact"
            className="self-start"
          />
        </div>

        {/* Always-visible appearance controls (theme + language), icons only */}
        <div className="mt-auto flex flex-col gap-2">
          <div className="flex items-center justify-center gap-2">
            <ThemeToggle compact />
            <LanguageToggle compact onAfterChange={handleSaveLocale} />
          </div>

          <ProfileMenu
            user={user}
            variant="sidebar"
            onAccountSwitched={handleAccountSwitched}
            onLogout={handleLogout}
            onLocaleChange={handleSaveLocale}
          />
        </div>
      </aside>

      {/* MOBILE TOP HEADER + FIXED NAVIGATION */}
      <header className="md:hidden sticky top-0 z-30 pt-safe bg-[var(--surface)]/95 backdrop-blur-md border-b border-[var(--border)]">
        <div className="px-3.5 pb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <BrandLogo size="sm" />
            <span className="font-bold text-sm truncate">
              {tr("Kopfschmerztagebuch", "Headache Diary")}
            </span>
          </div>
          {activeEpisode && (
            <button
              type="button"
              onClick={() => switchTab("now")}
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold bg-orange-500/20 border border-orange-500/50 text-orange-300 shrink-0"
            >
              <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
              {tr("Aktiv", "Active")} ({activeEpisode.latestIntensity}/10)
            </button>
          )}
        </div>

        {/* Always-visible on mobile: view-mode switcher + theme/language */}
        <div className="px-3.5 pb-2 flex items-center justify-between gap-1.5">
          <ViewModeSwitch value={viewMode} onChange={handleSaveViewMode} variant="compact" />
          <div className="flex items-center gap-1.5">
            <ThemeToggle compact />
            <LanguageToggle compact onAfterChange={handleSaveLocale} />
          </div>
        </div>

        <nav
          aria-label={tr("Mobile Navigation", "Mobile navigation")}
          className="grid grid-cols-4 gap-1 px-2 pb-2"
        >
          {navItems.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                aria-current={active ? "page" : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 px-1 text-[11px] font-medium border transition ${
                  active
                    ? "bg-[var(--brand-soft)] border-[var(--brand)]/50 text-[var(--brand)] font-semibold"
                    : "bg-transparent border-transparent text-[var(--text-muted)] hover:text-[var(--text)]"
                }`}
              >
                <span className="relative">
                  {item.icon}
                  {item.badge && (
                    <span className="absolute -top-0.5 -right-1 w-2.5 h-2.5 rounded-full bg-orange-500 ring-2 ring-[var(--surface)]" />
                  )}
                </span>
                <span className="truncate max-w-full">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* MAIN CONTENT (key={user.id} cleanly resets all views on account switch) */}
      <main
        key={user.id}
        className="flex-1 min-w-0 w-full max-w-full overflow-x-clip px-3 py-3.5 sm:p-6 pb-20 md:pb-8"
      >
        {tab === "now" &&
          (viewMode === "simple" ? (
            <SimpleWizard
              user={user}
              activeEpisode={activeEpisode}
              tags={tags}
              onRefreshAll={loadData}
              onTagCreated={handleTagCreated}
            />
          ) : (
            <QuickLogView
              user={user}
              activeEpisode={activeEpisode}
              tags={tags}
              viewMode={viewMode}
              onRefreshAll={loadData}
              onTagCreated={handleTagCreated}
            />
          ))}
        {tab === "history" && (
          <HistoryView
            episodes={episodes}
            standaloneEvents={standaloneEvents}
            tags={tags}
            historyMode={historyMode}
            initialDiarySubView={diarySubView}
            onChangeDiarySubView={handleSaveDiarySubView}
            onRefreshAll={loadData}
            onTagCreated={handleTagCreated}
            prefillTags={user.preferences?.prefillTags === true}
          />
        )}
        {tab === "analytics" && (
          <TimelineChart
            patientName={user.displayName}
            initialPreferences={user.preferences?.timeline}
            onSavePreferences={handleSaveTimelinePreferences}
          />
        )}
        {tab === "settings" && (
          <SettingsView
            user={user}
            tags={tags}
            viewMode={viewMode}
            onViewModeChange={handleSaveViewMode}
            onUserUpdated={setUser}
            onRefreshAll={loadData}
            onLogout={handleLogout}
          />
        )}
      </main>

      {/* MOBILE PROFILE ICON BOTTOM-LEFT */}
      <ProfileMenu
        user={user}
        variant="mobile-fab"
        onAccountSwitched={handleAccountSwitched}
        onLogout={handleLogout}
        onLocaleChange={handleSaveLocale}
      />
    </div>
  );
}
