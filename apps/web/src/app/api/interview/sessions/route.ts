import {
  buildInterviewCvSnapshot,
  generateOpeningInterviewTurn,
  synthesizeInterviewSpeech,
} from "@lamarin/ai";
import {
  appendInterviewTurn,
  createInterviewSession,
  DEFAULT_INTERVIEW_MAX_DURATION_SECONDS,
  DEFAULT_INTERVIEW_MAX_TURNS,
  getActiveCvProfileForUser,
  getAiUsageQuotaStatus,
  getCreditBalanceForUser,
  getUserProfileSettings,
  listInterviewSessionsForUser,
  markInterviewSessionRefunded,
  recordAiUsageLog,
  refundCreditsForAiAction,
  reserveCreditsForAiAction,
} from "@lamarin/db";
import { z } from "zod";
import { buildAiErrorMetadata } from "@/lib/ai/error-log";
import { resolveAiFeatureConfig } from "@/lib/ai/runtime-config";
import { requireVerifiedUser } from "@/lib/auth";
import {
  apiError,
  apiSuccess,
  generateRequestId,
  parseJsonBody,
  ServerTiming,
} from "@/lib/http/response";
import {
  type CheckRateLimitResult,
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";
import { assertSameOrigin, buildOriginErrorResponse } from "@/lib/security";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const createSessionSchema = z.object({
  targetRole: z.string().trim().min(2).max(160),
  targetJdText: z.string().trim().max(4000).optional().nullable(),
  personaKey: z.enum(["rina", "bima", "dian", "raka"]),
  language: z.enum(["id", "en", "mix"]).default("id"),
  useActiveCv: z.boolean().default(true),
  customCv: z
    .object({
      fileName: z.string().trim().min(1).max(120),
      text: z.string().trim().min(20).max(3600),
    })
    .optional()
    .nullable(),
  brutalConsent: z.boolean().default(false),
  durationPreset: z.enum(["standard", "quick"]).default("standard"),
});

export async function GET(req: Request) {
  const requestId = generateRequestId();
  const timing = new ServerTiming();
  const auth = await requireVerifiedUser(requestId);
  if (!auth.ok) {
    return auth.response;
  }

  const url = new URL(req.url);
  const beforeCreatedAt = url.searchParams.get("before") || undefined;
  const rawLimit = Number(url.searchParams.get("limit") ?? "20");
  const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(50, Math.trunc(rawLimit))) : 20;

  const sessions = await timing.measure("db.interview.list", () =>
    listInterviewSessionsForUser(auth.user.userId, { limit, beforeCreatedAt }),
  );

  return apiSuccess({ items: sessions }, { timing });
}

export async function POST(req: Request) {
  const requestId = generateRequestId();
  const timing = new ServerTiming();

  const originCheck = assertSameOrigin(req);
  if (!originCheck.ok) {
    return buildOriginErrorResponse(originCheck.reason, requestId);
  }

  const auth = await requireVerifiedUser(requestId);
  if (!auth.ok) {
    return auth.response;
  }
  const userId = auth.user.userId;

  const runtimeConfig = await timing.measure("ai.config", () =>
    resolveAiFeatureConfig("interview"),
  );
  if (!runtimeConfig.isEnabled) {
    return apiError({
      code: "AI_UNAVAILABLE",
      status: 503,
      message:
        runtimeConfig.maintenanceMessage ??
        "Layanan Simulasi Wawancara AI sedang dalam pemeliharaan sementara.",
      requestId,
      timing,
    });
  }

  const bodyRes = await parseJsonBody(req, createSessionSchema, { requestId });
  if (!bodyRes.ok) {
    return bodyRes.response;
  }
  const input = bodyRes.data;

  if (input.personaKey === "raka" && !input.brutalConsent) {
    return apiError({
      code: "VALIDATION_ERROR",
      status: 400,
      message:
        "Mode Brutal menggunakan bahasa kasar & tekanan tinggi. Centang persetujuan terlebih dahulu untuk memulai.",
      requestId,
      timing,
    });
  }

  let burstRl: CheckRateLimitResult;
  try {
    burstRl = await checkRateLimit({
      bucketKey: `api:interview:start:${userId}`,
      limit: Math.max(3, Math.min(20, runtimeConfig.burstLimitPerMin || 6)),
      windowSeconds: 60,
    });
  } catch {
    return apiError({
      code: "INTERNAL_ERROR",
      status: 503,
      message: "Pembatas permintaan sementara tidak tersedia. Silakan coba lagi.",
      requestId,
      timing,
    });
  }
  if (!burstRl.allowed) {
    return rateLimitExceededResponse(
      burstRl,
      "Terlalu banyak percobaan memulai sesi wawancara. Tunggu sebentar.",
      requestId,
    );
  }

  const dailyLimit = runtimeConfig.dailyQuotaLimit ?? 10;
  try {
    const quota = await getAiUsageQuotaStatus({
      userId,
      actionType: "interview",
      limit: dailyLimit,
      windowSeconds: 86_400,
    });
    if (quota.remaining <= 0) {
      return apiError({
        code: "RATE_LIMITED",
        status: 429,
        message: `Kuota harian simulasi wawancara (${dailyLimit} sesi/hari) sudah habis. Coba lagi besok.`,
        requestId,
        timing,
      });
    }
  } catch {
    // Non-fatal if usage count temporarily fails before charging.
  }

  const creditCost = runtimeConfig.creditCost;
  const creditRefId = `ai:interview:${userId}:${requestId}`;
  let reserved = false;
  let balanceAfter = 0;

  if (creditCost > 0) {
    const debit = await reserveCreditsForAiAction({
      userId,
      amount: creditCost,
      actionType: "interview",
      description: `Simulasi Wawancara AI (${input.personaKey.toUpperCase()} · ${input.targetRole})`,
      idempotencyKey: creditRefId,
      referenceId: "interview",
      metadataJson: { personaKey: input.personaKey, language: input.language },
    });
    if (!debit.ok) {
      return apiError({
        code: "INSUFFICIENT_CREDITS",
        status: 402,
        message: `Saldo Kredit tidak cukup. Butuh ${creditCost} Kredit (saldo saat ini: ${debit.balance} Kredit).`,
        requestId,
        details: { required: debit.required, balance: debit.balance },
        timing,
      });
    }
    reserved = true;
    balanceAfter = debit.balance;
  } else {
    balanceAfter = await getCreditBalanceForUser(userId);
  }

  let createdSessionId: string | null = null;
  const refundAndMark = async (reason: string): Promise<number> => {
    if (createdSessionId) {
      await markInterviewSessionRefunded(createdSessionId, userId).catch(() => undefined);
    }
    if (!reserved || creditCost <= 0) {
      return balanceAfter;
    }
    try {
      const refunded = await refundCreditsForAiAction({
        userId,
        amount: creditCost,
        actionType: "interview",
        originalIdempotencyKey: creditRefId,
        description: `Refund otomatis Simulasi Wawancara AI (${reason})`,
        referenceId: "interview",
        metadataJson: { reason },
      });
      return refunded.balance;
    } catch {
      return balanceAfter;
    }
  };

  try {
    const [activeCv, profileSettings] = await Promise.all([
      !input.customCv && input.useActiveCv
        ? getActiveCvProfileForUser(userId).catch(() => null)
        : Promise.resolve(null),
      getUserProfileSettings(userId).catch(() => null),
    ]);
    const profileHints = profileSettings
      ? {
          preferredCity: profileSettings.preferredCity,
          preferredWorkMode: profileSettings.preferredWorkMode,
          preferredExperienceLevels: profileSettings.preferredExperienceLevels,
          preferredSalaryMin: profileSettings.preferredSalaryMin,
        }
      : null;
    const cvSnapshot = input.customCv
      ? {
          targetRole: input.targetRole,
          headline: `CV khusus sesi (${input.customCv.fileName})`,
          skills: [],
          experiences: [],
          educations: [],
          rawSummary: input.customCv.text,
        }
      : activeCv?.parsedProfile
        ? buildInterviewCvSnapshot(activeCv.parsedProfile, input.targetRole)
        : null;

    const maxTurns = input.durationPreset === "quick" ? 8 : DEFAULT_INTERVIEW_MAX_TURNS;
    const maxDurationSeconds =
      input.durationPreset === "quick" ? 480 : DEFAULT_INTERVIEW_MAX_DURATION_SECONDS;

    const session = await createInterviewSession({
      userId,
      cvProfileId: activeCv?.id ?? null,
      cvSnapshot,
      targetRole: input.targetRole,
      targetJdText: input.targetJdText ?? null,
      personaKey: input.personaKey,
      language: input.language,
      brutalConsentAt: input.personaKey === "raka" ? new Date() : null,
      maxTurns,
      maxDurationSeconds,
      creditsCharged: creditCost,
      creditRefId,
    });
    createdSessionId = session.id;

    const startedAt = Date.now();
    const opening = await timing.measure("ai.interview.opening", () =>
      generateOpeningInterviewTurn({
        personaKey: input.personaKey,
        language: input.language,
        targetRole: input.targetRole,
        cvSnapshot,
        profileHints,
        candidateFirstName: auth.user.fullName,
        model: runtimeConfig.geminiModel,
        temperature: runtimeConfig.temperature,
        customGuidance: runtimeConfig.customGuidance,
      }),
    );

    const tts = await timing.measure("ai.interview.tts", () =>
      synthesizeInterviewSpeech({
        text: opening.replyText,
        personaKey: input.personaKey,
        language: input.language,
        direction: opening.ttsDirection,
        emotionTag: opening.emotionClip,
      }),
    );

    const latencyMs = Date.now() - startedAt;
    const firstTurn = await appendInterviewTurn({
      sessionId: session.id,
      turnIndex: 0,
      phase: opening.phase,
      speaker: "ai",
      transcriptText: opening.replyText,
      emotionClip: opening.emotionClip,
      reactionClip: null,
      action: opening.action,
      ttsDirection: opening.ttsDirection,
      ttsProvider: tts.provider,
      audioDurationMs: tts.totalDurationMs,
      latencyMs,
    });

    await recordAiUsageLog({
      userId,
      actionType: "interview",
      status: "success",
      latencyMs,
      metadataJson: {
        stage: "start",
        personaKey: input.personaKey,
        ttsProvider: tts.provider,
        ttfaMs: tts.ttfaMs,
        chunks: tts.chunks.length,
      },
    }).catch(() => undefined);

    return apiSuccess(
      {
        session,
        firstTurn,
        tts: {
          provider: tts.provider,
          mimeType: tts.mimeType,
          chunks: tts.chunks,
          totalDurationMs: tts.totalDurationMs,
          ttfaMs: tts.ttfaMs,
        },
        creditBalance: balanceAfter,
      },
      { status: 201, timing },
    );
  } catch (err) {
    const refundedBalance = await refundAndMark("interview_start_failed");
    await recordAiUsageLog({
      userId,
      actionType: "interview",
      status: "error",
      metadataJson: buildAiErrorMetadata(err, { stage: "start", personaKey: input.personaKey }),
    }).catch(() => undefined);
    return apiError({
      code: "AI_UNAVAILABLE",
      status: 503,
      message:
        "Gagal memulai panggilan AI. Saldo Kredit yang sempat terpotong sudah dikembalikan otomatis.",
      details: { creditBalance: refundedBalance },
      requestId,
      timing,
    });
  }
}
