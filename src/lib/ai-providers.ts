import { translate, type Locale } from "./i18n/types";

export type AiProviderId = "ollama" | "gemini" | "anthropic" | "openai";

export interface AiProviderPreset {
  id: AiProviderId;
  label: string;
  labelEn: string;
  shortLabel: string;
  shortLabelEn: string;
  isLocal: boolean;
  requiresApiKey: boolean;
  defaultBaseUrl: string;
  defaultModel: string;
  suggestedModels: Array<{ id: string; label: string; labelEn: string }>;
  keyPlaceholder: string;
  keyPlaceholderEn: string;
  docsHint: string;
  docsHintEn: string;
}

export const AI_PROVIDER_PRESETS: Record<AiProviderId, AiProviderPreset> = {
  ollama: {
    id: "ollama",
    label: "Ollama (Lokal · 100 % privat)",
    labelEn: "Ollama (local · 100 % private)",
    shortLabel: "Ollama (Lokal)",
    shortLabelEn: "Ollama (local)",
    isLocal: true,
    requiresApiKey: false,
    defaultBaseUrl: "http://host.docker.internal:11434",
    defaultModel: "qwen2.5:14b",
    suggestedModels: [
      {
        id: "qwen2.5:14b",
        label: "Qwen 2.5 14B (sehr gut auf Deutsch)",
        labelEn: "Qwen 2.5 14B (excellent for German)",
      },
      {
        id: "qwen2.5:7b",
        label: "Qwen 2.5 7B (schnell & präzise)",
        labelEn: "Qwen 2.5 7B (fast & accurate)",
      },
      { id: "gemma3:12b", label: "Gemma 3 12B", labelEn: "Gemma 3 12B" },
      { id: "llama3.1:8b", label: "Llama 3.1 8B", labelEn: "Llama 3.1 8B" },
      {
        id: "mistral-nemo:latest",
        label: "Mistral Nemo 12B",
        labelEn: "Mistral Nemo 12B",
      },
    ],
    keyPlaceholder: "Nicht erforderlich bei lokalem Ollama",
    keyPlaceholderEn: "Not required for local Ollama",
    docsHint:
      "Im Docker-/OrbStack-Container ist ein lokal auf dem Mac laufendes Ollama in der Regel über http://host.docker.internal:11434 erreichbar (Ollama mit OLLAMA_HOST=0.0.0.0 starten).",
    docsHintEn:
      "Inside the Docker/OrbStack container, an Ollama instance running locally on the Mac is usually reachable via http://host.docker.internal:11434 (start Ollama with OLLAMA_HOST=0.0.0.0).",
  },
  gemini: {
    id: "gemini",
    label: "Google Gemini API",
    labelEn: "Google Gemini API",
    shortLabel: "Gemini",
    shortLabelEn: "Gemini",
    isLocal: false,
    requiresApiKey: true,
    defaultBaseUrl: "https://generativelanguage.googleapis.com",
    defaultModel: "gemini-2.5-flash",
    suggestedModels: [
      {
        id: "gemini-2.5-flash",
        label: "Gemini 2.5 Flash (Empfohlen · schnell & stark)",
        labelEn: "Gemini 2.5 Flash (recommended · fast & strong)",
      },
      {
        id: "gemini-2.5-pro",
        label: "Gemini 2.5 Pro (tiefste Analyse)",
        labelEn: "Gemini 2.5 Pro (deepest analysis)",
      },
      { id: "gemini-2.0-flash", label: "Gemini 2.0 Flash", labelEn: "Gemini 2.0 Flash" },
    ],
    keyPlaceholder: "AIzaSy...",
    keyPlaceholderEn: "AIzaSy...",
    docsHint: "API-Key aus Google AI Studio (aistudio.google.com).",
    docsHintEn: "API key from Google AI Studio (aistudio.google.com).",
  },
  anthropic: {
    id: "anthropic",
    label: "Anthropic Claude API",
    labelEn: "Anthropic Claude API",
    shortLabel: "Anthropic Claude",
    shortLabelEn: "Anthropic Claude",
    isLocal: false,
    requiresApiKey: true,
    defaultBaseUrl: "https://api.anthropic.com",
    defaultModel: "claude-sonnet-4-5",
    suggestedModels: [
      {
        id: "claude-sonnet-4-5",
        label: "Claude Sonnet 4.5 (Empfohlen)",
        labelEn: "Claude Sonnet 4.5 (recommended)",
      },
      { id: "claude-3-7-sonnet-latest", label: "Claude 3.7 Sonnet", labelEn: "Claude 3.7 Sonnet" },
      {
        id: "claude-3-5-haiku-latest",
        label: "Claude 3.5 Haiku (schnell & günstig)",
        labelEn: "Claude 3.5 Haiku (fast & cheap)",
      },
    ],
    keyPlaceholder: "sk-ant-api03-...",
    keyPlaceholderEn: "sk-ant-api03-...",
    docsHint: "API-Key aus der Anthropic Console (console.anthropic.com).",
    docsHintEn: "API key from the Anthropic Console (console.anthropic.com).",
  },
  openai: {
    id: "openai",
    label: "OpenAI / ChatGPT API",
    labelEn: "OpenAI / ChatGPT API",
    shortLabel: "OpenAI / ChatGPT",
    shortLabelEn: "OpenAI / ChatGPT",
    isLocal: false,
    requiresApiKey: true,
    defaultBaseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4.1-mini",
    suggestedModels: [
      {
        id: "gpt-4.1-mini",
        label: "GPT-4.1 mini (Empfohlen · schnell & günstig)",
        labelEn: "GPT-4.1 mini (recommended · fast & cheap)",
      },
      { id: "gpt-4.1", label: "GPT-4.1 (sehr präzise)", labelEn: "GPT-4.1 (very precise)" },
      { id: "gpt-4o", label: "GPT-4o", labelEn: "GPT-4o" },
      { id: "o4-mini", label: "o4-mini (Reasoning)", labelEn: "o4-mini (reasoning)" },
    ],
    keyPlaceholder: "sk-proj-...",
    keyPlaceholderEn: "sk-proj-...",
    docsHint:
      "API-Key aus platform.openai.com (funktioniert über eigene Base-URL auch mit OpenAI-kompatiblen Servern wie LM Studio oder OpenRouter).",
    docsHintEn:
      "API key from platform.openai.com (with a custom base URL it also works with OpenAI-compatible servers such as LM Studio or OpenRouter).",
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

export function normalizeBaseUrl(
  provider: AiProviderId,
  rawUrl?: string | null,
  locale: Locale = "de"
): string {
  const fallback = AI_PROVIDER_PRESETS[provider].defaultBaseUrl;
  const trimmed = (rawUrl ?? "").trim();
  const candidate = trimmed || fallback;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error(
      translate(
        locale,
        "Ungültige Server-URL. Bitte vollständige URL mit http:// oder https:// angeben.",
        "Invalid server URL. Please provide a full URL with http:// or https://."
      )
    );
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(
      translate(
        locale,
        "Nur http:// und https:// URLs sind zulässig.",
        "Only http:// and https:// URLs are allowed."
      )
    );
  }
  return candidate.replace(/\/+$/, "");
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  locale: Locale
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(
        translate(
          locale,
          `Zeitüberschreitung nach ${Math.round(timeoutMs / 1000)} Sekunden. Prüfe Server-Erreichbarkeit oder wähle ein schnelleres Modell.`,
          `Timeout after ${Math.round(timeoutMs / 1000)} seconds. Check server reachability or choose a faster model.`
        )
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
  cfg: AiRuntimeConfig,
  locale: Locale = "de"
): Promise<AiConnectionTestResult> {
  const started = Date.now();
  const baseUrl = normalizeBaseUrl(cfg.provider, cfg.baseUrl, locale);
  const model = cfg.model.trim() || AI_PROVIDER_PRESETS[cfg.provider].defaultModel;

  try {
    if (cfg.provider === "ollama") {
      const res = await fetchWithTimeout(`${baseUrl}/api/tags`, { method: "GET" }, 8_000, locale);
      if (!res.ok) {
        const text = await res.text();
        return {
          ok: false,
          message: `${translate(locale, "Ollama antwortet mit Fehler", "Ollama responded with an error")}: ${extractApiError(text, res.status)}`,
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
            ? translate(
                locale,
                "Ollama ist erreichbar, aber es sind noch keine Modelle installiert (z. B. `ollama pull qwen2.5:14b`).",
                "Ollama is reachable, but no models are installed yet (e.g. `ollama pull qwen2.5:14b`)."
              )
            : hasSelected
            ? translate(
                locale,
                `Ollama verbunden (${models.length} Modelle gefunden · „${model}“ bereit).`,
                `Ollama connected (${models.length} models found · "${model}" ready).`
              )
            : translate(
                locale,
                `Ollama verbunden (${models.length} Modelle gefunden). Bitte eines der installierten Modelle auswählen.`,
                `Ollama connected (${models.length} models found). Please select one of the installed models.`
              ),
      };
    }

    if (!cfg.apiKey) {
      return {
        ok: false,
        message: translate(
          locale,
          "Bitte zuerst einen gültigen API-Key eingeben.",
          "Please enter a valid API key first."
        ),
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
        10_000,
        locale
      );
      if (!res.ok) {
        const text = await res.text();
        return {
          ok: false,
          message: `${translate(locale, "Gemini API-Test fehlgeschlagen", "Gemini API test failed")}: ${extractApiError(text, res.status)}`,
          latencyMs: Date.now() - started,
        };
      }
      return {
        ok: true,
        message: translate(
          locale,
          `Google Gemini API verbunden (Modell „${model}“ verfügbar).`,
          `Google Gemini API connected (model "${model}" available).`
        ),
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
            messages: [
              {
                role: "user",
                content: translate(locale, "Antworte nur mit OK.", "Reply with OK only."),
              },
            ],
          }),
        },
        15_000,
        locale
      );
      if (!res.ok) {
        const text = await res.text();
        return {
          ok: false,
          message: `${translate(locale, "Anthropic API-Test fehlgeschlagen", "Anthropic API test failed")}: ${extractApiError(text, res.status)}`,
          latencyMs: Date.now() - started,
        };
      }
      return {
        ok: true,
        message: translate(
          locale,
          `Anthropic Claude API verbunden (Modell „${model}“ bereit).`,
          `Anthropic Claude API connected (model "${model}" ready).`
        ),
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
      10_000,
      locale
    );
    if (!res.ok) {
      const text = await res.text();
      return {
        ok: false,
        message: `${translate(locale, "OpenAI API-Test fehlgeschlagen", "OpenAI API test failed")}: ${extractApiError(text, res.status)}`,
        latencyMs: Date.now() - started,
      };
    }
    return {
      ok: true,
      message: translate(
        locale,
        `OpenAI / ChatGPT API verbunden (Modell „${model}“ konfiguriert).`,
        `OpenAI / ChatGPT API connected (model "${model}" configured).`
      ),
      latencyMs: Date.now() - started,
    };
  } catch (err) {
    const rawMsg =
      err instanceof Error
        ? err.message
        : translate(locale, "Unbekannter Verbindungsfehler", "Unknown connection error");
    const hint =
      cfg.provider === "ollama"
        ? translate(
            locale,
            " Hinweis: Läuft Ollama auf dem Host? Für Docker/OrbStack bitte `http://host.docker.internal:11434` nutzen und sicherstellen, dass Ollama auf 0.0.0.0 lauscht.",
            " Note: Is Ollama running on the host? For Docker/OrbStack use `http://host.docker.internal:11434` and make sure Ollama listens on 0.0.0.0."
          )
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
  userPrompt: string,
  locale: Locale = "de"
): Promise<AiChatResponse> {
  const baseUrl = normalizeBaseUrl(cfg.provider, cfg.baseUrl, locale);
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
      180_000,
      locale
    );
    if (!res.ok) {
      const text = await res.text();
      throw new Error(
        `${translate(locale, "Ollama-Fehler", "Ollama error")}: ${extractApiError(text, res.status)}`
      );
    }
    const data = (await res.json()) as {
      model?: string;
      message?: { content?: string };
      prompt_eval_count?: number;
      eval_count?: number;
    };
    const content = data.message?.content?.trim();
    if (!content) {
      throw new Error(
        translate(locale, "Ollama hat eine leere Antwort zurückgegeben.", "Ollama returned an empty response.")
      );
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
    const preset = AI_PROVIDER_PRESETS[cfg.provider];
    const shortLabel = translate(locale, preset.shortLabel, preset.shortLabelEn);
    throw new Error(
      translate(
        locale,
        `Kein API-Key für ${shortLabel} hinterlegt. Bitte in den Einstellungen eintragen.`,
        `No API key stored for ${shortLabel}. Please enter it in the settings.`
      )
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
      90_000,
      locale
    );
    if (!res.ok) {
      const text = await res.text();
      throw new Error(
        `${translate(locale, "Gemini-Fehler", "Gemini error")}: ${extractApiError(text, res.status)}`
      );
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
      throw new Error(
        translate(locale, "Gemini hat eine leere Antwort zurückgegeben.", "Gemini returned an empty response.")
      );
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
      90_000,
      locale
    );
    if (!res.ok) {
      const text = await res.text();
      throw new Error(
        `${translate(locale, "Anthropic-Fehler", "Anthropic error")}: ${extractApiError(text, res.status)}`
      );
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
      throw new Error(
        translate(
          locale,
          "Anthropic hat eine leere Antwort zurückgegeben.",
          "Anthropic returned an empty response."
        )
      );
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
    90_000,
    locale
  );
  if (!res.ok) {
    const text = await res.text();
    throw new Error(
      `${translate(locale, "OpenAI-Fehler", "OpenAI error")}: ${extractApiError(text, res.status)}`
    );
  }
  const data = (await res.json()) as {
    model?: string;
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error(
      translate(locale, "OpenAI hat eine leere Antwort zurückgegeben.", "OpenAI returned an empty response.")
    );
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
