"use client";

import { useEffect, useState } from "react";
import {
  BrainCircuit,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Server,
  Cloud,
  KeyRound,
  ShieldCheck,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { AI_PROVIDER_PRESETS, type AiProviderId } from "@/lib/ai-providers";

interface StoredAiConfig {
  provider: AiProviderId;
  model: string;
  baseUrl: string;
  anonymizeCloudData: boolean;
  hasApiKey: boolean;
  apiKeyPreview: string | null;
  updatedAt: string | null;
}

const PROVIDER_ORDER: AiProviderId[] = ["ollama", "gemini", "anthropic", "openai"];

export function AiSettingsCard() {
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(false);
  const [provider, setProvider] = useState<AiProviderId>("ollama");
  const [model, setModel] = useState(AI_PROVIDER_PRESETS.ollama.defaultModel);
  const [baseUrl, setBaseUrl] = useState(AI_PROVIDER_PRESETS.ollama.defaultBaseUrl);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [hasStoredKey, setHasStoredKey] = useState(false);
  const [apiKeyPreview, setApiKeyPreview] = useState<string | null>(null);
  const [storedProvider, setStoredProvider] = useState<AiProviderId | null>(null);
  const [anonymizeCloudData, setAnonymizeCloudData] = useState(true);
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/ai/config");
        if (!res.ok) return;
        const data = (await res.json()) as {
          configured: boolean;
          config: StoredAiConfig;
        };
        setConfigured(Boolean(data.configured));
        setProvider(data.config.provider);
        setStoredProvider(data.config.provider);
        setModel(data.config.model);
        setBaseUrl(data.config.baseUrl);
        setAnonymizeCloudData(data.config.anonymizeCloudData);
        setHasStoredKey(data.config.hasApiKey);
        setApiKeyPreview(data.config.apiKeyPreview);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const preset = AI_PROVIDER_PRESETS[provider];

  function handleSelectProvider(next: AiProviderId) {
    setProvider(next);
    setStatus(null);
    setApiKeyInput("");
    const nextPreset = AI_PROVIDER_PRESETS[next];
    setModel(nextPreset.defaultModel);
    setBaseUrl(nextPreset.defaultBaseUrl);
  }

  async function handleTestConnection() {
    setTesting(true);
    setStatus(null);
    try {
      const res = await fetch("/api/ai/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          model: model.trim() || preset.defaultModel,
          baseUrl: baseUrl.trim() || preset.defaultBaseUrl,
          apiKey: apiKeyInput.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
        models?: string[];
        latencyMs?: number;
      };
      if (data.models && data.models.length > 0) {
        setOllamaModels(data.models);
        if (!data.models.includes(model.trim())) {
          setModel(data.models[0]);
        }
      }
      if (res.ok && data.ok) {
        setStatus({
          kind: "ok",
          text: `${data.message}${data.latencyMs ? ` (${data.latencyMs} ms)` : ""}`,
        });
      } else {
        setStatus({
          kind: "error",
          text: data.message || data.error || "Verbindung fehlgeschlagen.",
        });
      }
    } catch {
      setStatus({
        kind: "error",
        text: "Verbindungstest konnte nicht ausgeführt werden.",
      });
    } finally {
      setTesting(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch("/api/ai/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          model: model.trim() || preset.defaultModel,
          baseUrl: baseUrl.trim() || preset.defaultBaseUrl,
          apiKey: apiKeyInput.trim() || undefined,
          anonymizeCloudData,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({
          kind: "error",
          text: data.error || "Speichern fehlgeschlagen.",
        });
        return;
      }
      setConfigured(Boolean(data.configured));
      setStoredProvider(data.config.provider);
      setHasStoredKey(Boolean(data.config.hasApiKey));
      setApiKeyPreview(data.config.apiKeyPreview ?? null);
      setApiKeyInput("");
      setStatus({
        kind: "ok",
        text: `KI-Agent gespeichert (${preset.shortLabel} · ${data.config.model}). Du kannst jetzt in der Auswertung Kausalitätsberichte anfordern.`,
      });
    } catch {
      setStatus({ kind: "error", text: "Netzwerkfehler beim Speichern." });
    } finally {
      setSaving(false);
    }
  }

  async function handleClearKey() {
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch("/api/ai/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          model: model.trim() || preset.defaultModel,
          baseUrl: baseUrl.trim() || preset.defaultBaseUrl,
          clearApiKey: true,
          anonymizeCloudData,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setHasStoredKey(false);
        setApiKeyPreview(null);
        setConfigured(Boolean(data.configured));
        setStatus({ kind: "ok", text: "Gespeicherter API-Key wurde entfernt." });
      }
    } finally {
      setSaving(false);
    }
  }

  const keyBelongsToSelectedProvider = hasStoredKey && storedProvider === provider;

  return (
    <section className="card p-4 sm:p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0">
          <BrainCircuit className="w-5 h-5 text-[var(--brand)] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <h3 className="text-sm font-bold">
              KI-Kausalitäts-Agent (Ollama · Gemini · Anthropic · ChatGPT)
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Verbinde ein lokales Ollama-Modell oder einen Cloud-API-Key, um in der Auswertung auf Anfrage eine neurologische Kausalitätsanalyse sortiert nach Wahrscheinlichkeit zu erhalten.
            </p>
          </div>
        </div>
        {!loading && (
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold border shrink-0 ${
              configured
                ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-300"
                : "bg-slate-500/15 border-slate-500/30 text-[var(--text-muted)]"
            }`}
          >
            {configured ? "Verbunden / bereit" : "Noch nicht eingerichtet"}
          </span>
        )}
      </div>

      {/* 4 Anbieter-Auswahl */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {PROVIDER_ORDER.map((id) => {
          const p = AI_PROVIDER_PRESETS[id];
          const active = provider === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleSelectProvider(id)}
              className={`rounded-xl p-2.5 text-left border transition flex flex-col gap-1 ${
                active
                  ? "bg-[var(--brand)]/15 border-[var(--brand)] text-[var(--text)]"
                  : "bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--brand)]/50"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                {p.isLocal ? (
                  <Server className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Cloud className="w-4 h-4 text-sky-400" />
                )}
                <span className="text-[10px] rounded-full px-1.5 py-0.5 bg-[var(--surface)] border border-[var(--border)] text-[var(--text-muted)]">
                  {p.isLocal ? "Lokal" : "API-Key"}
                </span>
              </div>
              <div className="text-xs font-bold leading-tight">{p.shortLabel}</div>
            </button>
          );
        })}
      </div>

      <form onSubmit={handleSave} className="flex flex-col gap-3">
        {/* Ollama oder OpenAI Base-URL */}
        {(provider === "ollama" || provider === "openai") && (
          <div className="flex flex-col gap-1.5">
            <label className="text-[11px] text-[var(--text-muted)] font-medium">
              {provider === "ollama"
                ? "Ollama Server-URL"
                : "API Base-URL (Standard: OpenAI, optional auch LM Studio / OpenRouter)"}
            </label>
            <input
              type="url"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder={preset.defaultBaseUrl}
              className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-elevated)] border border-[var(--border)] font-mono"
            />
            {provider === "ollama" && (
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setBaseUrl("http://host.docker.internal:11434")}
                  className="rounded-lg px-2 py-1 bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)]/60"
                >
                  Docker/OrbStack-Host (host.docker.internal:11434)
                </button>
                <button
                  type="button"
                  onClick={() => setBaseUrl("http://127.0.0.1:11434")}
                  className="rounded-lg px-2 py-1 bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)]/60"
                >
                  Lokal (127.0.0.1:11434)
                </button>
              </div>
            )}
          </div>
        )}

        {/* API-Key Feld (nur bei Cloud-Anbietern) */}
        {preset.requiresApiKey && (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[11px] text-[var(--text-muted)] font-medium inline-flex items-center gap-1">
                <KeyRound className="w-3.5 h-3.5" />
                <span>{preset.shortLabel} API-Key (AES-256-GCM verschlüsselt gespeichert)</span>
              </label>
              {keyBelongsToSelectedProvider && (
                <button
                  type="button"
                  onClick={handleClearKey}
                  disabled={saving}
                  className="text-[11px] text-red-400 hover:underline inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                  Key entfernen
                </button>
              )}
            </div>
            <input
              type="password"
              autoComplete="new-password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder={
                keyBelongsToSelectedProvider
                  ? `Gespeichert (${apiKeyPreview}) – leer lassen zum Beibehalten oder neu eingeben`
                  : preset.keyPlaceholder
              }
              className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-elevated)] border border-[var(--border)] font-mono"
            />
          </div>
        )}

        {/* Modell-Auswahl */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="flex flex-col gap-1">
            <label className="text-[11px] text-[var(--text-muted)] font-medium">
              {provider === "ollama" && ollamaModels.length > 0
                ? `Installierte Ollama-Modelle (${ollamaModels.length})`
                : "Empfohlene Modelle (Schnellauswahl)"}
            </label>
            <select
              value={
                (provider === "ollama" && ollamaModels.length > 0
                  ? ollamaModels
                  : preset.suggestedModels.map((m) => m.id)
                ).includes(model)
                  ? model
                  : "__custom__"
              }
              onChange={(e) => {
                if (e.target.value !== "__custom__") {
                  setModel(e.target.value);
                }
              }}
              className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-elevated)] border border-[var(--border)]"
            >
              {provider === "ollama" && ollamaModels.length > 0
                ? ollamaModels.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))
                : preset.suggestedModels.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
              <option value="__custom__">Eigenes Modell (rechts eintragen)</option>
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[11px] text-[var(--text-muted)] font-medium">
              Aktiver Modellname
            </label>
            <input
              type="text"
              required
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder={preset.defaultModel}
              className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-elevated)] border border-[var(--border)] font-mono"
            />
          </div>
        </div>

        {/* Datenschutz / Anonymisierung bei Cloud-Anbietern */}
        {!preset.isLocal ? (
          <label className="flex items-start gap-2.5 rounded-xl p-3 bg-sky-500/10 border border-sky-500/30 cursor-pointer text-xs">
            <input
              type="checkbox"
              checked={anonymizeCloudData}
              onChange={(e) => setAnonymizeCloudData(e.target.checked)}
              className="mt-0.5 accent-[var(--brand)]"
            />
            <div className="min-w-0">
              <div className="font-semibold text-sky-300 inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Automatische Datenschutz-Anonymisierung aktiv (empfohlen)</span>
              </div>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                Entfernt vor dem Senden an {preset.shortLabel} automatisch deinen Namen, Geburtsdatum sowie exakte Ortsnamen & GPS-Koordinaten. Es werden nur medizinische Verlaufs-, Wetter- und Höhenwerte übertragen.
              </p>
            </div>
          </label>
        ) : (
          <div className="rounded-xl p-3 bg-emerald-500/10 border border-emerald-500/30 text-[11px] text-emerald-200 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <strong>100 % lokal & privat:</strong> Mit Ollama verlassen deine Kopfschmerzdaten niemals dein eigenes Gerät / Heimnetz. {preset.docsHint}
            </div>
          </div>
        )}

        {!preset.isLocal && (
          <p className="text-[11px] text-[var(--text-muted)]">{preset.docsHint}</p>
        )}

        {/* Aktionen */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={testing || saving}
            className="rounded-xl px-3.5 py-2 text-xs font-semibold bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)]/60 transition inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            {testing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>
              {provider === "ollama"
                ? "Verbindung testen & Modelle laden"
                : "Verbindung testen"}
            </span>
          </button>

          <button
            type="submit"
            disabled={saving || testing}
            className="rounded-xl px-4 py-2 text-xs font-semibold bg-[var(--brand)] text-slate-950 hover:opacity-95 transition inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>KI-Einstellungen speichern</span>
          </button>
        </div>

        {status && (
          <div
            className={`rounded-xl px-3 py-2 text-xs border flex items-start gap-2 ${
              status.kind === "ok"
                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-200"
                : "bg-red-500/15 border-red-500/40 text-red-200"
            }`}
          >
            {status.kind === "ok" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            )}
            <span>{status.text}</span>
          </div>
        )}
      </form>
    </section>
  );
}
