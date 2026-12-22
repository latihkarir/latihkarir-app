import {
  computeFillerWords,
  computeSpeakingWpm,
  extractInterviewBridgingOverrides,
  generateNextInterviewTurn,
  InterviewInvalidAudioError,
  isMalformedMediaError,
  MAX_INTERVIEW_AUDIO_BYTES,
  MIN_INTERVIEW_AUDIO_BYTES,
  synthesizeInterviewSpeech,
  transcribeInterviewAudio,
} from "@lamarin/ai";
import {
  appendInterviewTurn,
  getInterviewSessionForUser,
  getUserProfileSettings,
  type InterviewCameraMetrics,
  recordAiUsageLog,
  updateInterviewSessionProgress,
} from "@lamarin/db";
import { z } from "zod";
import { buildAiErrorMetadata } from "@/lib/ai/error-log";
import { resolveAiFeatureConfig } from "@/lib/ai/runtime-config";
import { requireVerifiedUser } from "@/lib/auth";
import { apiError, apiSuccess, generateRequestId, ServerTiming } from "@/lib/http/response";
import {
  acquireInFlightLock,
  type CheckRateLimitResult,
  checkRateLimit,
  rateLimitExceededResponse,
  releaseInFlightLock,
} from "@/lib/rate-limit";
import { assertSameOrigin, buildOriginErrorResponse } from "@/lib/security";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const cameraMetricsSchema = z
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
  .nullable();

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

  const runtimeConfig = await resolveAiFeatureConfig("interview");
  let rl: CheckRateLimitResult;
  try {
    rl = await checkRateLimit({
      bucketKey: `api:interview:turn:${userId}`,
      limit: Math.max(6, Math.min(30, runtimeConfig.burstLimitPerMin || 12)),
      windowSeconds: 60,
    });
  } catch {
    return apiError({
      code: "INTERNAL_ERROR",
      status: 503,
      message: "Pembatas permintaan sementara tidak tersedia.",
      requestId,
      timing,
    });
  }
  if (!rl.allowed) {
    return rateLimitExceededResponse(
      rl,
      "Terlalu cepat mengirim giliran. Tunggu sebentar.",
      requestId,
    );
  }

  const lockKey = `inflight:interview-turn:${sessionId}`;
  const lockToken = await acquireInFlightLock(lockKey, 45).catch(() => null);
  if (!lockToken) {
    return apiError({
      code: "ANALYSIS_IN_PROGRESS",
      status: 409,
      message: "Pewawancara sedang merespons giliran sebelumnya. Mohon tunggu sebentar.",
      requestId,
      timing,
    });
  }

  let audioDebugMeta: Record<string, unknown> = {};
  try {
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
    if (session.status !== "active") {
      return apiError({
        code: "CONFLICT",
        status: 409,
        message: "Sesi wawancara ini sudah selesai atau tidak aktif.",
        requestId,
        timing,
      });
    }

    const aiTurnsDone = session.turns.filter((t) => t.speaker === "ai").length;
    if (aiTurnsDone >= session.maxTurns) {
      return apiError({
        code: "CONFLICT",
        status: 409,
        message: "Batas giliran sesi telah tercapai. Akhiri sesi untuk melihat rapor.",
        requestId,
        timing,
      });
    }

    const formData = await req.formData();
    const rawFastTranscript = formData.get("transcript");
    const fastTranscript =
      typeof rawFastTranscript === "string" ? rawFastTranscript.trim().slice(0, 4000) : "";
    const hasFastTranscript = fastTranscript.length >= 2;

    const audioEntry = formData.get("audio");
    if (!hasFastTranscript) {
      if (!(audioEntry instanceof File) || audioEntry.size === 0) {
        return apiError({
          code: "VALIDATION_ERROR",
          status: 400,
          message: "File rekaman suara wajib dikirim.",
          requestId,
          timing,
        });
      }
      if (audioEntry.size > MAX_INTERVIEW_AUDIO_BYTES) {
        return apiError({
          code: "VALIDATION_ERROR",
          status: 400,
          message: "Durasi/ukuran rekaman melebihi batas (maks 10MB / 120 detik).",
          requestId,
          timing,
        });
      }
      if (audioEntry.size < MIN_INTERVIEW_AUDIO_BYTES) {
        return apiError({
          code: "VALIDATION_ERROR",
          status: 422,
          message: "Rekaman suara terlalu singkat atau kosong. Coba bicara minimal 1 detik ya.",
          requestId,
          timing,
        });
      }
    }

    const audioDurationMsRaw = Number(formData.get("audioDurationMs") ?? "0");
    const audioDurationMs = Number.isFinite(audioDurationMsRaw)
      ? Math.max(0, Math.min(130_000, Math.trunc(audioDurationMsRaw)))
      : 0;
    audioDebugMeta = hasFastTranscript
      ? {
          sttFastPath: "web_speech",
          transcriptChars: fastTranscript.length,
          audioDurationMs,
        }
      : {
          audioBytes: audioEntry instanceof File ? audioEntry.size : 0,
          audioMimeType: audioEntry instanceof File ? audioEntry.type || "unknown" : "unknown",
          audioDurationMs,
        };
    const elapsedSecondsRaw = Number(
      formData.get("elapsedSeconds") ?? String(session.elapsedSeconds),
    );
    const elapsedSeconds = Number.isFinite(elapsedSecondsRaw)
      ? Math.max(
          session.elapsedSeconds,
          Math.min(session.maxDurationSeconds + 120, Math.trunc(elapsedSecondsRaw)),
        )
      : session.elapsedSeconds;

    let cameraMetrics: InterviewCameraMetrics | undefined;
    const rawCamera = formData.get("cameraMetrics");
    if (typeof rawCamera === "string" && rawCamera.trim().length > 0) {
      try {
        const parsed = cameraMetricsSchema.safeParse(JSON.parse(rawCamera));
        if (parsed.success && parsed.data) {
          cameraMetrics = parsed.data;
        }
      } catch {
        // Ignore malformed optional client camera metrics.
      }
    }

    const startedAt = Date.now();
    let stt: {
      transcript: string;
      provider: "web_speech" | "gemini_stt" | "deepgram_stt";
      fillerWords: Record<string, number>;
      wordCount: number;
    };
    if (hasFastTranscript) {
      stt = {
        transcript: fastTranscript,
        provider: "web_speech",
        fillerWords: computeFillerWords(fastTranscript),
        wordCount: fastTranscript.split(/\s+/).filter(Boolean).length,
      };
    } else {
      const audioFile = audioEntry as File;
      const audioBuffer = Buffer.from(await audioFile.arrayBuffer());
      stt = await timing.measure("ai.interview.stt", () =>
        transcribeInterviewAudio({
          audioBuffer,
          mimeType: audioFile.type || "audio/webm",
          language: session.language,
          model: runtimeConfig.geminiModel,
        }),
      );
    }

    const wpm = computeSpeakingWpm(stt.transcript, audioDurationMs);
    const currentTurnIdx = session.currentTurnIndex;
    const lastAiPhase = session.turns[session.turns.length - 1]?.phase ?? "core";

    const userTurn = await appendInterviewTurn({
      sessionId: session.id,
      turnIndex: currentTurnIdx,
      phase: lastAiPhase,
      speaker: "user",
      transcriptText: stt.transcript || "(suara tidak terdengar jelas)",
      audioDurationMs,
      fillerWordsJson: stt.fillerWords,
      wpm,
    });

    const history = [
      ...session.turns.map((t) => ({
        phase: t.phase,
        speaker: t.speaker,
        transcriptText: t.transcriptText,
      })),
      {
        phase: lastAiPhase,
        speaker: "user" as const,
        transcriptText: userTurn.transcriptText,
      },
    ];

    const timeExpired = elapsedSeconds >= session.maxDurationSeconds;
    const effectiveAiTurnsDone = timeExpired ? session.maxTurns - 1 : aiTurnsDone;

    const profileSettings = await getUserProfileSettings(userId).catch(() => null);
    const profileHints = profileSettings
      ? {
          preferredCity: profileSettings.preferredCity,
          preferredWorkMode: profileSettings.preferredWorkMode,
          preferredExperienceLevels: profileSettings.preferredExperienceLevels,
          preferredSalaryMin: profileSettings.preferredSalaryMin,
        }
      : null;

    const nextAi = await timing.measure("ai.interview.nextTurn", () =>
      generateNextInterviewTurn({
        personaKey: session.personaKey,
        language: session.language,
        targetRole: session.targetRole,
        targetJdText: session.targetJdText,
        cvSnapshot: session.cvSnapshot,
        profileHints,
        history,
        latestUserAnswer: userTurn.transcriptText,
        aiTurnsDone: effectiveAiTurnsDone,
        maxTurns: session.maxTurns,
        model: runtimeConfig.geminiModel,
        temperature: runtimeConfig.temperature,
        maxOutputTokens: runtimeConfig.maxOutputTokens,
        customGuidance: runtimeConfig.customGuidance,
        bridgingOverrides: extractInterviewBridgingOverrides(runtimeConfig.configJson),
      }),
    );

    let tts: {
      provider: "elevenlabs" | "gemini_tts" | "openai_tts" | null;
      mimeType: string;
      chunks: Array<{
        index: number;
        text: string;
        audioBase64: string;
        mimeType: string;
        durationMs: number;
      }>;
      totalDurationMs: number;
      ttfaMs: number;
      degraded?: boolean;
    };
    let ttsFallbackReason: string | null = null;
    try {
      const synthesized = await timing.measure("ai.interview.tts", () =>
        synthesizeInterviewSpeech({
          text: nextAi.replyText,
          personaKey: session.personaKey,
          language: session.language,
          direction: nextAi.ttsDirection,
          emotionTag: nextAi.emotionClip,
        }),
      );
      tts = {
        provider: synthesized.provider,
        mimeType: synthesized.mimeType,
        chunks: synthesized.chunks,
        totalDurationMs: synthesized.totalDurationMs,
        ttfaMs: synthesized.ttfaMs,
      };
    } catch (ttsErr) {
      // Graceful fallback: keep the session alive with subtitle/expression instead of returning 503.
      ttsFallbackReason = ttsErr instanceof Error ? ttsErr.message.slice(0, 240) : String(ttsErr);
      tts = {
        provider: null,
        mimeType: "audio/wav",
        chunks: [],
        totalDurationMs: 0,
        ttfaMs: 0,
        degraded: true,
      };
    }

    const latencyMs = Date.now() - startedAt;
    const nextTurnIndex = currentTurnIdx + 1;
    const aiTurn = await appendInterviewTurn({
      sessionId: session.id,
      turnIndex: nextTurnIndex,
      phase: nextAi.phase,
      speaker: "ai",
      transcriptText: nextAi.replyText,
      emotionClip: nextAi.emotionClip,
      reactionClip: nextAi.reactionClip,
      action: nextAi.action,
      ttsDirection: nextAi.ttsDirection,
      ttsProvider: tts.provider,
      audioDurationMs: tts.totalDurationMs,
      latencyMs,
    });

    await updateInterviewSessionProgress({
      sessionId: session.id,
      userId,
      currentTurnIndex: nextTurnIndex,
      elapsedSeconds,
      cameraMetrics,
    });

    await recordAiUsageLog({
      userId,
      actionType: "interview",
      status: "success",
      latencyMs,
      metadataJson: {
        stage: "turn",
        personaKey: session.personaKey,
        turnIndex: nextTurnIndex,
        sttProvider: stt.provider,
        ttsProvider: tts.provider,
        ttfaMs: tts.ttfaMs,
        chunks: tts.chunks.length,
        ...(ttsFallbackReason ? { ttsDegraded: true, ttsError: ttsFallbackReason } : {}),
      },
    }).catch(() => undefined);

    return apiSuccess(
      {
        userTurn,
        aiTurn,
        shouldEnd: nextAi.shouldEnd || timeExpired,
        tts,
        elapsedSeconds,
        turnsRemaining: Math.max(0, session.maxTurns - (aiTurnsDone + 1)),
      },
      { timing },
    );
  } catch (err) {
    const isBadAudio = err instanceof InterviewInvalidAudioError || isMalformedMediaError(err);
    await recordAiUsageLog({
      userId,
      actionType: "interview",
      status: "error",
      metadataJson: buildAiErrorMetadata(err, {
        stage: isBadAudio ? "stt_invalid_audio" : "turn",
        sessionId,
        ...audioDebugMeta,
      }),
    }).catch(() => undefined);
    if (isBadAudio) {
      return apiError({
        code: "VALIDATION_ERROR",
        status: 422,
        message:
          "Rekaman suara kosong atau kurang jelas. Coba tekan mikrofon dan bicara minimal 1–2 detik ya.",
        requestId,
        timing,
      });
    }
    return apiError({
      code: "AI_UNAVAILABLE",
      status: 503,
      message: "Gagal memproses jawaban suara. Silakan coba ulangi jawabanmu.",
      requestId,
      timing,
    });
  } finally {
    await releaseInFlightLock(lockKey, lockToken).catch(() => undefined);
  }
}
