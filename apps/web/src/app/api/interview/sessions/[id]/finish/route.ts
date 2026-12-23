import {
  generateInterviewDebrief,
  type InterviewDeliveryInsights,
  splitDeliveryMetaFromFillerJson,
} from "@lamarin/ai";
import {
  getInterviewSessionForUser,
  recordAiUsageLog,
  saveInterviewSessionDebrief,
  updateInterviewSessionProgress,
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
import { assertSameOrigin, buildOriginErrorResponse } from "@/lib/security";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const finishSchema = z.object({
  elapsedSeconds: z.number().min(0).max(3600).optional(),
  cameraMetrics: z
    .object({
      eyeContactPercent: z.number().min(0).max(100).nullable(),
      framingScore: z.number().min(0).max(100).nullable(),
      lightingScore: z.number().min(0).max(100).nullable(),
      cameraEnabledSeconds: z.number().min(0).max(3600),
      samplesCount: z.number().int().min(0).max(10000),
      lightingLabel: z.enum(["too_dark", "optimal", "too_bright", "unknown"]),
      framingLabel: z.enum(["centered", "off_center", "too_far", "unknown"]),
    })
    .optional()
    .nullable(),
});

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(req: Request, context: RouteContext) {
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
  const { id: sessionId } = await context.params;

  const parsedBody = await parseJsonBody(req, finishSchema, { requestId });
  if (!parsedBody.ok) {
    return parsedBody.response;
  }

  const session = await getInterviewSessionForUser(sessionId, userId);
  if (!session) {
    return apiError({
      code: "NOT_FOUND",
      status: 404,
      message: "Sesi wawancara tidak ditemukan.",
      requestId,
      timing,
    });
  }

  // Idempotent: return permanently saved report without extra LLM charge.
  if (session.status === "completed" && session.report) {
    return apiSuccess({ session }, { timing });
  }

  const runtimeConfig = await resolveAiFeatureConfig("interview");
  const startedAt = Date.now();

  try {
    await updateInterviewSessionProgress({
      sessionId: session.id,
      userId,
      currentTurnIndex: session.currentTurnIndex,
      elapsedSeconds: parsedBody.data.elapsedSeconds ?? session.elapsedSeconds,
      cameraMetrics: parsedBody.data.cameraMetrics ?? session.cameraMetrics,
      status: "debriefing",
    });

    const fillerTotals: Record<string, number> = {};
    const wpmSamples: number[] = [];
    let totalPauseCount = 0;
    let longestPauseMs = 0;
    const claritySamples: number[] = [];
    let totalLowConfWords = 0;
    const latencySamples: number[] = [];
    let hasStreamDelivery = false;

    for (const turn of session.turns) {
      if (turn.speaker !== "user") {
        continue;
      }
      if (turn.wpm && turn.wpm > 0) {
        wpmSamples.push(turn.wpm);
      }
      if (turn.fillerWordsJson) {
        const { fillers, meta } = splitDeliveryMetaFromFillerJson(turn.fillerWordsJson);
        for (const [word, count] of Object.entries(fillers)) {
          fillerTotals[word] = (fillerTotals[word] ?? 0) + count;
        }
        if (
          meta.pauseCount !== undefined ||
          meta.longestPauseMs !== undefined ||
          meta.clarityScore !== undefined ||
          meta.responseLatencyMs !== undefined
        ) {
          hasStreamDelivery = true;
          totalPauseCount += meta.pauseCount ?? 0;
          longestPauseMs = Math.max(longestPauseMs, meta.longestPauseMs ?? 0);
          if (typeof meta.clarityScore === "number") claritySamples.push(meta.clarityScore);
          totalLowConfWords += meta.lowConfidenceWords ?? 0;
          if (typeof meta.responseLatencyMs === "number") {
            latencySamples.push(meta.responseLatencyMs);
          }
        }
      }
    }
    const avgWpm =
      wpmSamples.length > 0
        ? Math.round(wpmSamples.reduce((a, b) => a + b, 0) / wpmSamples.length)
        : 0;
    const deliveryInsights: InterviewDeliveryInsights | null = hasStreamDelivery
      ? {
          pauseCount: totalPauseCount,
          longestPauseMs,
          clarityScore:
            claritySamples.length > 0
              ? Math.round(claritySamples.reduce((a, b) => a + b, 0) / claritySamples.length)
              : null,
          lowConfidenceWords: totalLowConfWords,
          responseLatencyMs:
            latencySamples.length > 0
              ? Math.round(latencySamples.reduce((a, b) => a + b, 0) / latencySamples.length)
              : null,
        }
      : null;

    const finalCameraMetrics = parsedBody.data.cameraMetrics ?? session.cameraMetrics ?? null;
    let usedFallback = false;
    let fallbackReason: string | null = null;

    const report = await timing.measure("ai.interview.debrief", () =>
      generateInterviewDebrief({
        personaKey: session.personaKey,
        language: session.language,
        targetRole: session.targetRole,
        targetJdText: session.targetJdText,
        cvSnapshot: session.cvSnapshot,
        turns: session.turns.map((t) => ({
          phase: t.phase,
          speaker: t.speaker,
          transcriptText: t.transcriptText,
        })),
        fillerTotals,
        avgWpm,
        cameraMetrics: finalCameraMetrics,
        deliveryInsights,
        model: runtimeConfig.geminiModel,
        onFallback: (reason) => {
          usedFallback = true;
          fallbackReason = reason;
        },
      }),
    );

    const saved = await saveInterviewSessionDebrief({
      sessionId: session.id,
      userId,
      report,
      cameraMetrics: finalCameraMetrics,
      elapsedSeconds: parsedBody.data.elapsedSeconds ?? session.elapsedSeconds,
    });

    await recordAiUsageLog({
      userId,
      actionType: "interview",
      status: usedFallback ? "fallback" : "success",
      latencyMs: Date.now() - startedAt,
      metadataJson: {
        stage: "debrief",
        personaKey: session.personaKey,
        overallScore: report.executive.overallScore,
        verdict: report.executive.verdict,
        turnReviewsCount: report.turnReviews.length,
        ...(usedFallback ? { debriefFallback: true, debriefError: fallbackReason } : {}),
      },
    }).catch(() => undefined);

    return apiSuccess(
      { session: saved ?? { ...session, report, status: "completed" } },
      { timing },
    );
  } catch (err) {
    await updateInterviewSessionProgress({
      sessionId: session.id,
      userId,
      currentTurnIndex: session.currentTurnIndex,
      elapsedSeconds: session.elapsedSeconds,
      status: "active",
    }).catch(() => undefined);

    await recordAiUsageLog({
      userId,
      actionType: "interview",
      status: "error",
      metadataJson: buildAiErrorMetadata(err, { stage: "debrief", sessionId }),
    }).catch(() => undefined);

    return apiError({
      code: "AI_UNAVAILABLE",
      status: 503,
      message: "Gagal menyusun rapor wawancara. Silakan tekan coba lagi.",
      requestId,
      timing,
    });
  }
}
