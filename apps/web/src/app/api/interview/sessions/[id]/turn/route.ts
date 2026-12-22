import {
  computeFillerWords,
  computeSpeakingWpm,
  type DeepgramDeliveryMeta,
  encodeDeliveryMetaIntoFillerJson,
  extractInterviewBridgingOverrides,
  generateNextInterviewTurn,
  type InterviewInterruptReason,
  streamNextInterviewTurn,
  synthesizeInterviewSentence,
  synthesizeInterviewSpeech,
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

const deliveryMetaSchema = z
  .object({
    pauseCount: z.number().int().min(0).max(200).optional(),
    longestPauseMs: z.number().min(0).max(120_000).optional(),
    clarityScore: z.number().min(0).max(100).nullable().optional(),
    lowConfidenceWords: z.number().int().min(0).max(500).optional(),
    responseLatencyMs: z.number().min(0).max(60_000).nullable().optional(),
    pureWpm: z.number().min(0).max(320).optional(),
  })
  .optional()
  .nullable();

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(req: Request, context: RouteContext) {
  const requestId = generateRequestId();
  const timing = new ServerTiming();
  const wantsStream = new URL(req.url).searchParams.get("stream") === "1";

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
  let streamStarted = false;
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
    const rawTranscript = formData.get("transcript");
    const transcript = typeof rawTranscript === "string" ? rawTranscript.trim().slice(0, 4000) : "";

    if (transcript.length < 2) {
      return apiError({
        code: "VALIDATION_ERROR",
        status: 422,
        message: "Transkrip suara belum tertangkap. Coba bicara lebih jelas minimal 1 detik.",
        requestId,
        timing,
      });
    }

    const rawSttProvider = formData.get("sttProvider");
    const sttProvider: "deepgram_stream" | "web_speech" =
      rawSttProvider === "deepgram_stream" ? "deepgram_stream" : "web_speech";

    const audioDurationMsRaw = Number(formData.get("audioDurationMs") ?? "0");
    const audioDurationMs = Number.isFinite(audioDurationMsRaw)
      ? Math.max(0, Math.min(130_000, Math.trunc(audioDurationMsRaw)))
      : 0;
    audioDebugMeta = {
      sttProvider,
      transcriptChars: transcript.length,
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

    let deliveryMeta: Partial<DeepgramDeliveryMeta> | null = null;
    const rawDelivery = formData.get("deliveryMeta");
    if (typeof rawDelivery === "string" && rawDelivery.trim().length > 0) {
      try {
        const parsed = deliveryMetaSchema.safeParse(JSON.parse(rawDelivery));
        if (parsed.success && parsed.data) {
          deliveryMeta = parsed.data;
        }
      } catch {
        // Ignore malformed optional delivery metrics.
      }
    }

    const interruptedByAi = formData.get("interruptedByAi") === "true";
    const rawInterruptReason = formData.get("interruptReason");
    const interruptReason: InterviewInterruptReason | null =
      rawInterruptReason === "stalling"
        ? "stalling"
        : rawInterruptReason === "rambling"
          ? "rambling"
          : null;

    const startedAt = Date.now();
    const stt = {
      transcript,
      provider: sttProvider,
      fillerWords: computeFillerWords(transcript),
      wordCount: transcript.split(/\s+/).filter(Boolean).length,
    };

    const wpm =
      deliveryMeta?.pureWpm && deliveryMeta.pureWpm > 0
        ? Math.round(deliveryMeta.pureWpm)
        : computeSpeakingWpm(stt.transcript, audioDurationMs);
    const currentTurnIdx = session.currentTurnIndex;
    const lastAiPhase = session.turns[session.turns.length - 1]?.phase ?? "core";

    const userTurn = await appendInterviewTurn({
      sessionId: session.id,
      turnIndex: currentTurnIdx,
      phase: lastAiPhase,
      speaker: "user",
      transcriptText: stt.transcript || "(suara tidak terdengar jelas)",
      audioDurationMs,
      fillerWordsJson: encodeDeliveryMetaIntoFillerJson(stt.fillerWords, deliveryMeta),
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

    const turnInput = {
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
      interruptedByAi,
      interruptReason,
      model: runtimeConfig.geminiModel,
      temperature: runtimeConfig.temperature,
      maxOutputTokens: runtimeConfig.maxOutputTokens,
      customGuidance: runtimeConfig.customGuidance,
      bridgingOverrides: extractInterviewBridgingOverrides(runtimeConfig.configJson),
    };

    if (wantsStream) {
      const encoder = new TextEncoder();
      const heldLockToken = lockToken;
      // Release happens inside the stream finally block below.
      const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
          const emit = (payload: Record<string, unknown>) => {
            controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
          };
          let ttsProvider: "elevenlabs" | "gemini_tts" | "openai_tts" | null = null;
          let ttsDegraded = false;
          let ttsFallbackReason: string | null = null;
          let totalDurationMs = 0;
          let firstAudioMs = 0;
          let emittedChunks = 0;
          let currentEmotion = "speaking_normal";
          let currentDirection = "";

          try {
            emit({ type: "user_turn", userTurn });

            let ttsQueue = Promise.resolve();
            const pendingTasks: Promise<void>[] = [];
            let finalResult: Awaited<ReturnType<typeof generateNextInterviewTurn>> | null = null;

            for await (const ev of streamNextInterviewTurn(turnInput)) {
              if (ev.type === "meta") {
                currentEmotion = ev.emotionClip;
                currentDirection = ev.ttsDirection;
                emit({
                  type: "meta",
                  phase: ev.phase,
                  emotionClip: ev.emotionClip,
                  reactionClip: ev.reactionClip,
                  action: ev.action,
                  shouldEnd: ev.shouldEnd || timeExpired,
                });
              } else if (ev.type === "sentence") {
                const synthPromise = synthesizeInterviewSentence({
                  index: ev.index,
                  text: ev.text,
                  personaKey: session.personaKey,
                  language: session.language,
                  direction: currentDirection,
                  emotionTag: currentEmotion,
                })
                  .then((res) => {
                    if (firstAudioMs === 0) {
                      firstAudioMs = Date.now() - startedAt;
                    }
                    return { ok: true as const, res, text: ev.text, index: ev.index };
                  })
                  .catch((ttsErr) => {
                    ttsDegraded = true;
                    ttsFallbackReason =
                      ttsErr instanceof Error ? ttsErr.message.slice(0, 240) : String(ttsErr);
                    return { ok: false as const, text: ev.text, index: ev.index };
                  });

                const chained = ttsQueue.then(async () => {
                  const outcome = await synthPromise;
                  if (outcome.ok) {
                    ttsProvider = outcome.res.provider;
                    totalDurationMs += outcome.res.chunk.durationMs;
                    emittedChunks += 1;
                    emit({
                      type: "chunk",
                      chunk: outcome.res.chunk,
                      provider: outcome.res.provider,
                    });
                  } else {
                    emit({
                      type: "text_only",
                      index: outcome.index,
                      text: outcome.text,
                    });
                  }
                });
                ttsQueue = chained;
                pendingTasks.push(chained);
              } else if (ev.type === "done") {
                finalResult = ev.result;
              }
            }

            await Promise.all(pendingTasks);

            if (!finalResult) {
              throw new Error("Stream ended without a final turn result.");
            }

            const latencyMs = Date.now() - startedAt;
            const nextTurnIndex = currentTurnIdx + 1;
            const aiTurn = await appendInterviewTurn({
              sessionId: session.id,
              turnIndex: nextTurnIndex,
              phase: finalResult.phase,
              speaker: "ai",
              transcriptText: finalResult.replyText,
              emotionClip: finalResult.emotionClip,
              reactionClip: finalResult.reactionClip,
              action: finalResult.action,
              ttsDirection: finalResult.ttsDirection,
              ttsProvider,
              audioDurationMs: totalDurationMs,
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
                stage: "turn_stream",
                personaKey: session.personaKey,
                turnIndex: nextTurnIndex,
                sttProvider: stt.provider,
                ttsProvider,
                ttfaMs: firstAudioMs,
                chunks: emittedChunks,
                interruptedByAi,
                ...(ttsDegraded ? { ttsDegraded: true, ttsError: ttsFallbackReason } : {}),
              },
            }).catch(() => undefined);

            emit({
              type: "done",
              userTurn,
              aiTurn,
              shouldEnd: finalResult.shouldEnd || timeExpired,
              turnsRemaining: Math.max(0, session.maxTurns - (aiTurnsDone + 1)),
              ttsDegraded,
              ttsProvider,
              elapsedSeconds,
            });
          } catch (streamErr) {
            await recordAiUsageLog({
              userId,
              actionType: "interview",
              status: "error",
              metadataJson: buildAiErrorMetadata(streamErr, {
                stage: "turn_stream",
                sessionId,
                ...audioDebugMeta,
              }),
            }).catch(() => undefined);
            emit({
              type: "error",
              message: "Gagal memproses jawaban suara. Silakan coba ulangi jawabanmu.",
            });
          } finally {
            await releaseInFlightLock(lockKey, heldLockToken).catch(() => undefined);
            controller.close();
          }
        },
      });

      streamStarted = true;
      return new Response(stream, {
        status: 200,
        headers: {
          "Content-Type": "application/x-ndjson; charset=utf-8",
          "Cache-Control": "no-store, no-transform",
          "X-Accel-Buffering": "no",
        },
      });
    }

    const nextAi = await timing.measure("ai.interview.nextTurn", () =>
      generateNextInterviewTurn(turnInput),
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
    await recordAiUsageLog({
      userId,
      actionType: "interview",
      status: "error",
      metadataJson: buildAiErrorMetadata(err, {
        stage: "turn",
        sessionId,
        ...audioDebugMeta,
      }),
    }).catch(() => undefined);
    return apiError({
      code: "AI_UNAVAILABLE",
      status: 503,
      message: "Gagal memproses jawaban suara. Silakan coba ulangi jawabanmu.",
      requestId,
      timing,
    });
  } finally {
    if (!streamStarted) {
      await releaseInFlightLock(lockKey, lockToken).catch(() => undefined);
    }
  }
}
