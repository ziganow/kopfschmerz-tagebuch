import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { aiConfigs } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { logActivity } from "@/lib/audit";
import { decryptSecret, encryptSecret, maskApiKey } from "@/lib/ai-crypto";
import {
  AI_PROVIDER_PRESETS,
  normalizeBaseUrl,
  type AiProviderId,
} from "@/lib/ai-providers";
import { getRequestLocale } from "@/lib/i18n/server";
import { translate } from "@/lib/i18n/types";

const updateConfigSchema = z.object({
  provider: z.enum(["ollama", "gemini", "anthropic", "openai"]),
  model: z.string().trim().min(1).max(120),
  baseUrl: z.string().trim().max(300).optional().nullable(),
  apiKey: z.string().trim().max(400).optional().nullable(),
  clearApiKey: z.boolean().optional(),
  anonymizeCloudData: z.boolean().optional(),
});

export async function GET(req: Request) {
  const locale = getRequestLocale(req);
  const me = await getCurrentUser();
  if (!me) {
    return NextResponse.json(
      { error: translate(locale, "Nicht angemeldet.", "Not signed in.") },
      { status: 401 }
    );
  }

  const db = await getDb();
  const [row] = await db
    .select()
    .from(aiConfigs)
    .where(eq(aiConfigs.userId, me.id))
    .limit(1);

  if (!row) {
    const preset = AI_PROVIDER_PRESETS.ollama;
    return NextResponse.json({
      configured: false,
      config: {
        provider: preset.id,
        model: preset.defaultModel,
        baseUrl: preset.defaultBaseUrl,
        anonymizeCloudData: true,
        hasApiKey: false,
        apiKeyPreview: null,
        updatedAt: null,
      },
    });
  }

  const decryptedKey = decryptSecret(row.apiKeyEncrypted);
  const preset = AI_PROVIDER_PRESETS[row.provider];
  const isReady = preset.requiresApiKey ? Boolean(decryptedKey) : true;

  return NextResponse.json({
    configured: isReady,
    config: {
      provider: row.provider,
      model: row.model,
      baseUrl: row.baseUrl || preset.defaultBaseUrl,
      anonymizeCloudData: row.anonymizeCloudData,
      hasApiKey: Boolean(decryptedKey),
      apiKeyPreview: maskApiKey(decryptedKey),
      updatedAt: row.updatedAt,
    },
  });
}

export async function PUT(req: Request) {
  const locale = getRequestLocale(req);
  const me = await getCurrentUser();
  if (!me) {
    return NextResponse.json(
      { error: translate(locale, "Nicht angemeldet.", "Not signed in.") },
      { status: 401 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = updateConfigSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          translate(locale, "Ungültige KI-Konfiguration.", "Invalid AI configuration."),
      },
      { status: 400 }
    );
  }

  const provider: AiProviderId = parsed.data.provider;
  let normalizedUrl: string;
  try {
    normalizedUrl = normalizeBaseUrl(provider, parsed.data.baseUrl, locale);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : translate(locale, "Ungültige Server-URL.", "Invalid server URL."),
      },
      { status: 400 }
    );
  }

  const db = await getDb();
  const [existing] = await db
    .select()
    .from(aiConfigs)
    .where(eq(aiConfigs.userId, me.id))
    .limit(1);

  let nextEncryptedKey = existing?.apiKeyEncrypted ?? null;
  if (parsed.data.clearApiKey) {
    nextEncryptedKey = null;
  } else if (parsed.data.apiKey && parsed.data.apiKey.length > 0) {
    nextEncryptedKey = encryptSecret(parsed.data.apiKey);
  }

  const now = new Date().toISOString();
  const anonymizeCloudData =
    parsed.data.anonymizeCloudData ?? existing?.anonymizeCloudData ?? true;

  if (existing) {
    await db
      .update(aiConfigs)
      .set({
        provider,
        model: parsed.data.model,
        baseUrl: normalizedUrl,
        apiKeyEncrypted: nextEncryptedKey,
        anonymizeCloudData,
        updatedAt: now,
      })
      .where(eq(aiConfigs.id, existing.id));
  } else {
    await db.insert(aiConfigs).values({
      id: crypto.randomUUID(),
      userId: me.id,
      provider,
      model: parsed.data.model,
      baseUrl: normalizedUrl,
      apiKeyEncrypted: nextEncryptedKey,
      anonymizeCloudData,
      updatedAt: now,
    });
  }

  await logActivity({
    req,
    ownerUserId: me.id,
    actorType: me.role,
    actorLabel: `${me.displayName} (${me.username})`,
    action: "ai.config.updated",
    severity: "security",
    summary: `KI-Agent konfiguriert: ${AI_PROVIDER_PRESETS[provider].shortLabel} (${parsed.data.model})`,
    details: {
      provider,
      model: parsed.data.model,
      anonymizeCloudData,
      keyUpdated: Boolean(parsed.data.apiKey || parsed.data.clearApiKey),
    },
  });

  const decryptedKey = decryptSecret(nextEncryptedKey);
  const preset = AI_PROVIDER_PRESETS[provider];

  return NextResponse.json({
    ok: true,
    configured: preset.requiresApiKey ? Boolean(decryptedKey) : true,
    config: {
      provider,
      model: parsed.data.model,
      baseUrl: normalizedUrl,
      anonymizeCloudData,
      hasApiKey: Boolean(decryptedKey),
      apiKeyPreview: maskApiKey(decryptedKey),
      updatedAt: now,
    },
  });
}
