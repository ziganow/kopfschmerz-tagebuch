export type AiProviderId = "ollama" | "gemini" | "anthropic" | "openai";

export interface AiProviderPreset {
  id: AiProviderId;
  label: string;
  shortLabel: string;
  isLocal: boolean;
  requiresApiKey: boolean;
  defaultBaseUrl: string;
  defaultModel: string;
  suggestedModels: Array<{ id: string; label: string }>;
  keyPlaceholder: string;
  docsHint: string;
}

export const AI_PROVIDER_PRESETS: Record<AiProviderId, AiProviderPreset> = {
  ollama: {
    id: "ollama",
    label: "Ollama (Lokal · 100 % privat)",
    shortLabel: "Ollama (Lokal)",
    isLocal: true,
    requiresApiKey: false,
    defaultBaseUrl: "http://host.docker.internal:11434",
    defaultModel: "qwen2.5:14b",
    suggestedModels: [
      { id: "qwen2.5:14b", label: "Qwen 2.5 14B (sehr gut auf Deutsch)" },
      { id: "qwen2.5:7b", label: "Qwen 2.5 7B (schnell & präzise)" },
      { id: "gemma3:12b", label: "Gemma 3 12B" },
      { id: "llama3.1:8b", label: "Llama 3.1 8B" },
      { id: "mistral-nemo:latest", label: "Mistral Nemo 12B" },
    ],
    keyPlaceholder: "Nicht erforderlich bei lokalem Ollama",
    docsHint:
      "Im Docker-/OrbStack-Container ist ein lokal auf dem Mac laufendes Ollama in der Regel über http://host.docker.internal:11434 erreichbar (Ollama mit OLLAMA_HOST=0.0.0.0 starten).",
  },
  gemini: {
    id: "gemini",
    label: "Google Gemini API",
    shortLabel: "Gemini",
    isLocal: false,
    requiresApiKey: true,
    defaultBaseUrl: "https://generativelanguage.googleapis.com",
    defaultModel: "gemini-2.5-flash",
    suggestedModels: [
      { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash (Empfohlen · schnell & stark)" },
      { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro (tiefste Analyse)" },
      { id: "gemini-2.0-flash", label: "Gemini 2.0 Flash" },
    ],
    keyPlaceholder: "AIzaSy...",
    docsHint: "API-Key aus Google AI Studio (aistudio.google.com).",
  },
  anthropic: {
    id: "anthropic",
    label: "Anthropic Claude API",
    shortLabel: "Anthropic Claude",
    isLocal: false,
    requiresApiKey: true,
    defaultBaseUrl: "https://api.anthropic.com",
    defaultModel: "claude-sonnet-4-5",
    suggestedModels: [
      { id: "claude-sonnet-4-5", label: "Claude Sonnet 4.5 (Empfohlen)" },
      { id: "claude-3-7-sonnet-latest", label: "Claude 3.7 Sonnet" },
      { id: "claude-3-5-haiku-latest", label: "Claude 3.5 Haiku (schnell & günstig)" },
    ],
    keyPlaceholder: "sk-ant-api03-...",
    docsHint: "API-Key aus der Anthropic Console (console.anthropic.com).",
  },
  openai: {
    id: "openai",
    label: "OpenAI / ChatGPT API",
    shortLabel: "OpenAI / ChatGPT",
    isLocal: false,
    requiresApiKey: true,
    defaultBaseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4.1-mini",
    suggestedModels: [
      { id: "gpt-4.1-mini", label: "GPT-4.1 mini (Empfohlen · schnell & günstig)" },
      { id: "gpt-4.1", label: "GPT-4.1 (sehr präzise)" },
      { id: "gpt-4o", label: "GPT-4o" },
      { id: "o4-mini", label: "o4-mini (Reasoning)" },
    ],
    keyPlaceholder: "sk-proj-...",
    docsHint:
      "API-Key aus platform.openai.com (funktioniert über eigene Base-URL auch mit OpenAI-kompatiblen Servern wie LM Studio oder OpenRouter).",
  },
};

export interface AiRuntimeConfig {
  provider: AiProviderId;
  model: string;
  baseUrl: string;
  apiKey: string | null;
}

export interface AiChatResponse {
  content: string;
  modelUsed: string;
  usage?: {
    inputTokens?: number;
    outputTokens?: number;
  };
}

export interface AiConnectionTestResult {
  ok: boolean;
  message: string;
  models?: string[];
  latencyMs: number;
}

export function normalizeBaseUrl(provider: AiProviderId, rawUrl?: string | null): string {
  const fallback = AI_PROVIDER_PRESETS[provider].defaultBaseUrl;
  const trimmed = (rawUrl ?? "").trim();
  const candidate = trimmed || fallback;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error("Ungültige Server-URL. Bitte vollständige URL mit http:// oder https:// angeben.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Nur http:// und https:// URLs sind zulässig.");
  }
  return candidate.replace(/\/+$/, "");
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(
        `Zeitüberschreitung nach ${Math.round(timeoutMs / 1000)} Sekunden. Prüfe Server-Erreichbarkeit oder wähle ein schnelleres Modell.`
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function extractApiError(bodyText: string, status: number): string {
  try {
    const json = JSON.parse(bodyText) as {
      error?: { message?: string } | string;
      message?: string;
    };
    if (typeof json.error === "string") return json.error;
    if (json.error && typeof json.error === "object" && json.error.message) {
      return json.error.message;
    }
    if (typeof json.message === "string") return json.message;
  } catch {
    // Plaintext-Fehler nutzen
  }
  const snippet = bodyText.trim().slice(0, 240);
  return snippet ? `HTTP ${status}: ${snippet}` : `HTTP ${status}`;
}

export async function testAiProviderConnection(
  cfg: AiRuntimeConfig
): Promise<AiConnectionTestResult> {
  const started = Date.now();
  const baseUrl = normalizeBaseUrl(cfg.provider, cfg.baseUrl);
  const model = cfg.model.trim() || AI_PROVIDER_PRESETS[cfg.provider].defaultModel;

  try {
    if (cfg.provider === "ollama") {
      const res = await fetchWithTimeout(`${baseUrl}/api/tags`, { method: "GET" }, 8_000);
      if (!res.ok) {
        const text = await res.text();
        return {
          ok: false,
          message: `Ollama antwortet mit Fehler: ${extractApiError(text, res.status)}`,
          latencyMs: Date.now() - started,
        };
      }
      const data = (await res.json()) as {
        models?: Array<{ name?: string; model?: string }>;
      };
      const models = (data.models ?? [])
        .map((m) => m.name || m.model || "")
        .filter(Boolean);
      const hasSelected = models.some(
        (m) => m === model || m.startsWith(`${model}:`)
      );
      return {
        ok: true,
        models,
        latencyMs: Date.now() - started,
        message:
          models.length === 0
            ? "Ollama ist erreichbar, aber es sind noch keine Modelle installiert (z. B. `ollama pull qwen2.5:14b`)."
            : hasSelected
            ? `Ollama verbunden (${models.length} Modelle gefunden · „${model}“ bereit).`
            : `Ollama verbunden (${models.length} Modelle gefunden). Bitte eines der installierten Modelle auswählen.`,
      };
    }

    if (!cfg.apiKey) {
      return {
        ok: false,
        message: "Bitte zuerst einen gültigen API-Key eingeben.",
        latencyMs: Date.now() - started,
      };
    }

    if (cfg.provider === "gemini") {
      const res = await fetchWithTimeout(
        `${baseUrl}/v1beta/models/${encodeURIComponent(model)}`,
        {
          method: "GET",
          headers: { "x-goog-api-key": cfg.apiKey },
        },
        10_000
      );
      if (!res.ok) {
        const text = await res.text();
        return {
          ok: false,
          message: `Gemini API-Test fehlgeschlagen: ${extractApiError(text, res.status)}`,
          latencyMs: Date.now() - started,
        };
      }
      return {
        ok: true,
        message: `Google Gemini API verbunden (Modell „${model}“ verfügbar).`,
        latencyMs: Date.now() - started,
      };
    }

    if (cfg.provider === "anthropic") {
      // Minimaler 1-Token-Test bei Anthropic (validiert Key + Modell)
      const res = await fetchWithTimeout(
        `${baseUrl}/v1/messages`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-api-key": cfg.apiKey,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model,
            max_tokens: 8,
            messages: [{ role: "user", content: "Antworte nur mit OK." }],
          }),
        },
        15_000
      );
      if (!res.ok) {
        const text = await res.text();
        return {
          ok: false,
          message: `Anthropic API-Test fehlgeschlagen: ${extractApiError(text, res.status)}`,
          latencyMs: Date.now() - started,
        };
      }
      return {
        ok: true,
        message: `Anthropic Claude API verbunden (Modell „${model}“ bereit).`,
        latencyMs: Date.now() - started,
      };
    }

    // OpenAI / OpenAI-kompatibel
    const res = await fetchWithTimeout(
      `${baseUrl}/models`,
      {
        method: "GET",
        headers: { Authorization: `Bearer ${cfg.apiKey}` },
      },
      10_000
    );
    if (!res.ok) {
      const text = await res.text();
      return {
        ok: false,
        message: `OpenAI API-Test fehlgeschlagen: ${extractApiError(text, res.status)}`,
        latencyMs: Date.now() - started,
      };
    }
    return {
      ok: true,
      message: `OpenAI / ChatGPT API verbunden (Modell „${model}“ konfiguriert).`,
      latencyMs: Date.now() - started,
    };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : "Unbekannter Verbindungsfehler";
    const hint =
      cfg.provider === "ollama"
        ? " Hinweis: Läuft Ollama auf dem Host? Für Docker/OrbStack bitte `http://host.docker.internal:11434` nutzen und sicherstellen, dass Ollama auf 0.0.0.0 lauscht."
        : "";
    return {
      ok: false,
      message: `${rawMsg}.${hint}`,
      latencyMs: Date.now() - started,
    };
  }
}

export async function runAiCompletion(
  cfg: AiRuntimeConfig,
  systemPrompt: string,
  userPrompt: string
): Promise<AiChatResponse> {
  const baseUrl = normalizeBaseUrl(cfg.provider, cfg.baseUrl);
  const model = cfg.model.trim() || AI_PROVIDER_PRESETS[cfg.provider].defaultModel;

  if (cfg.provider === "ollama") {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/chat`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          stream: false,
          format: "json",
          options: {
            temperature: 0.2,
            num_ctx: 16384,
          },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
      },
      180_000
    );
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Ollama-Fehler: ${extractApiError(text, res.status)}`);
    }
    const data = (await res.json()) as {
      model?: string;
      message?: { content?: string };
      prompt_eval_count?: number;
      eval_count?: number;
    };
    const content = data.message?.content?.trim();
    if (!content) {
      throw new Error("Ollama hat eine leere Antwort zurückgegeben.");
    }
    return {
      content,
      modelUsed: data.model || model,
      usage: {
        inputTokens: data.prompt_eval_count,
        outputTokens: data.eval_count,
      },
    };
  }

  if (!cfg.apiKey) {
    throw new Error(
      `Kein API-Key für ${AI_PROVIDER_PRESETS[cfg.provider].shortLabel} hinterlegt. Bitte in den Einstellungen eintragen.`
    );
  }

  if (cfg.provider === "gemini") {
    const res = await fetchWithTimeout(
      `${baseUrl}/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": cfg.apiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemPrompt }],
          },
          contents: [
            {
              role: "user",
              parts: [{ text: userPrompt }],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
            maxOutputTokens: 4096,
          },
        }),
      },
      90_000
    );
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Gemini-Fehler: ${extractApiError(text, res.status)}`);
    }
    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
      usageMetadata?: {
        promptTokenCount?: number;
        candidatesTokenCount?: number;
      };
    };
    const content = data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim();
    if (!content) {
      throw new Error("Gemini hat eine leere Antwort zurückgegeben.");
    }
    return {
      content,
      modelUsed: model,
      usage: {
        inputTokens: data.usageMetadata?.promptTokenCount,
        outputTokens: data.usageMetadata?.candidatesTokenCount,
      },
    };
  }

  if (cfg.provider === "anthropic") {
    const res = await fetchWithTimeout(
      `${baseUrl}/v1/messages`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": cfg.apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model,
          max_tokens: 4096,
          temperature: 0.2,
          system: systemPrompt,
          messages: [{ role: "user", content: userPrompt }],
        }),
      },
      90_000
    );
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Anthropic-Fehler: ${extractApiError(text, res.status)}`);
    }
    const data = (await res.json()) as {
      model?: string;
      content?: Array<{ type: string; text?: string }>;
      usage?: { input_tokens?: number; output_tokens?: number };
    };
    const content = (data.content ?? [])
      .filter((b) => b.type === "text" && b.text)
      .map((b) => b.text)
      .join("\n")
      .trim();
    if (!content) {
      throw new Error("Anthropic hat eine leere Antwort zurückgegeben.");
    }
    return {
      content,
      modelUsed: data.model || model,
      usage: {
        inputTokens: data.usage?.input_tokens,
        outputTokens: data.usage?.output_tokens,
      },
    };
  }

  // OpenAI / ChatGPT (inkl. Reasoning-Modelle o1/o3/o4 ohne temperature)
  const isReasoningModel = /^o[1-9]/.test(model);
  const body: Record<string, unknown> = {
    model,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    response_format: { type: "json_object" },
  };
  if (!isReasoningModel) {
    body.temperature = 0.2;
  }

  const res = await fetchWithTimeout(
    `${baseUrl}/chat/completions`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify(body),
    },
    90_000
  );
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`OpenAI-Fehler: ${extractApiError(text, res.status)}`);
  }
  const data = (await res.json()) as {
    model?: string;
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error("OpenAI hat eine leere Antwort zurückgegeben.");
  }
  return {
    content,
    modelUsed: data.model || model,
    usage: {
      inputTokens: data.usage?.prompt_tokens,
      outputTokens: data.usage?.completion_tokens,
    },
  };
}
