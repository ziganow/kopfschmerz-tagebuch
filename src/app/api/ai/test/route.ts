import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { aiConfigs } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { decryptSecret } from "@/lib/ai-crypto";
import {
  AI_PROVIDER_PRESETS,
  testAiProviderConnection,
  type AiProviderId,
} from "@/lib/ai-providers";
import { getRequestLocale } from "@/lib/i18n/server";
import { translate } from "@/lib/i18n/types";

const testSchema = z.object({
  provider: z.enum(["ollama", "gemini", "anthropic", "openai"]).optional(),
  model: z.string().trim().max(120).optional(),
  baseUrl: z.string().trim().max(300).optional().nullable(),
  apiKey: z.string().trim().max(400).optional().nullable(),
});

export async function POST(req: Request) {
  const locale = getRequestLocale(req);
  const me = await getCurrentUser();
  if (!me) {
    return NextResponse.json(
      { error: translate(locale, "Nicht angemeldet.", "Not signed in.") },
      { status: 401 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const parsed = testSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          translate(locale, "Ungültige Testdaten.", "Invalid test data."),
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

  const provider: AiProviderId =
    parsed.data.provider ?? existing?.provider ?? "ollama";
  const preset = AI_PROVIDER_PRESETS[provider];
  const model =
    parsed.data.model?.trim() || existing?.model || preset.defaultModel;
  const baseUrl =
    parsed.data.baseUrl?.trim() ||
    (existing?.provider === provider ? existing.baseUrl : null) ||
    preset.defaultBaseUrl;

  // Wenn kein neuer Key im Formular steht, gespeicherten verschlüsselten Key des Users verwenden
  const apiKey =
    parsed.data.apiKey?.trim() ||
    (existing && existing.provider === provider
      ? decryptSecret(existing.apiKeyEncrypted)
      : null);

  const result = await testAiProviderConnection(
    {
      provider,
      model,
      baseUrl,
      apiKey,
    },
    locale
  );

  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
