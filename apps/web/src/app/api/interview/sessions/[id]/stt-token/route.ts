import {
  buildDeepgramStreamUrl,
  extractInterviewKeyterms,
  extractInterviewSttProvider,
  hasDeepgramApiKeys,
  mintDeepgramTemporaryToken,
} from "@lamarin/ai";
import { getInterviewSessionForUser, listInterviewSessionsForUser } from "@lamarin/db";
import { resolveAiFeatureConfig } from "@/lib/ai/runtime-config";
import { requireVerifiedUser } from "@/lib/auth";
import { apiError, apiSuccess, generateRequestId, ServerTiming } from "@/lib/http/response";
import {
  type CheckRateLimitResult,
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";
import { assertSameOrigin, buildOriginErrorResponse } from "@/lib/security";

export const dynamic = "force-dynamic";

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

  let rl: CheckRateLimitResult;
  try {
    rl = await checkRateLimit({
      bucketKey: `api:interview:stt-token:${userId}`,
      limit: 20,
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
      "Terlalu cepat meminta token suara. Tunggu sebentar.",
      requestId,
    );
  }

  const runtimeConfig = await resolveAiFeatureConfig("interview");
  if (extractInterviewSttProvider(runtimeConfig.configJson) !== "deepgram") {
    return apiError({
      code: "CONFLICT",
      status: 409,
      message: "Mode suara Deepgram sedang dinonaktifkan di pengaturan admin.",
      requestId,
      timing,
    });
  }

  if (!hasDeepgramApiKeys()) {
    return apiError({
      code: "AI_UNAVAILABLE",
      status: 503,
      message: "Layanan suara real-time Deepgram belum diaktifkan di lingkungan ini.",
      requestId,
      timing,
    });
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
  if (session.status !== "active") {
    return apiError({
      code: "CONFLICT",
      status: 409,
      message: "Sesi wawancara ini sudah selesai atau tidak aktif.",
      requestId,
      timing,
    });
  }

  try {
    const { accessToken, expiresIn } = await timing.measure("ai.interview.sttToken", () =>
      mintDeepgramTemporaryToken({ ttlSeconds: 30 }),
    );
    const recentSessions = await listInterviewSessionsForUser(userId, { limit: 3 }).catch(() => []);
    const historyTerms = recentSessions
      .map((s) => s.targetRole)
      .filter((r): r is string => Boolean(r && r.trim().length > 0));
    const keyterms = extractInterviewKeyterms({
      targetRole: session.targetRole,
      cvSnapshot: session.cvSnapshot,
      targetJdText: session.targetJdText,
      historyTerms,
      maxTerms: 35,
    });
    const wsUrl = buildDeepgramStreamUrl({
      language: session.language,
      keyterms,
      endpointingMs: 800,
      utteranceEndMs: 1000,
    });

    const res = apiSuccess(
      {
        token: accessToken,
        expiresIn,
        wsUrl,
        keytermCount: keyterms.length,
      },
      { timing },
    );
    res.headers.set("Cache-Control", "no-store");
    return res;
  } catch {
    return apiError({
      code: "AI_UNAVAILABLE",
      status: 503,
      message: "Gagal menyiapkan koneksi suara real-time. Silakan coba lagi.",
      requestId,
      timing,
    });
  }
}
