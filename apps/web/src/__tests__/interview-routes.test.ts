import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireVerifiedUser: vi.fn(),
  assertSameOrigin: vi.fn(),
  checkRateLimit: vi.fn(),
  resolveAiFeatureConfig: vi.fn(),
  getAiUsageQuotaStatus: vi.fn(),
  reserveCreditsForAiAction: vi.fn(),
  refundCreditsForAiAction: vi.fn(),
  getCreditBalanceForUser: vi.fn(),
  getActiveCvProfileForUser: vi.fn(),
  getUserProfileSettings: vi.fn(async () => null),
  createInterviewSession: vi.fn(),
  appendInterviewTurn: vi.fn(),
  markInterviewSessionRefunded: vi.fn(),
  getInterviewSessionForUser: vi.fn(),
  listInterviewSessionsForUser: vi.fn(),
  deleteInterviewSessionForUser: vi.fn(),
  updateInterviewSessionProgress: vi.fn(),
  saveInterviewSessionDebrief: vi.fn(),
  recordAiUsageLog: vi.fn(),
  generateOpeningInterviewTurn: vi.fn(),
  synthesizeInterviewSpeech: vi.fn(),
  generateInterviewDebrief: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ requireVerifiedUser: mocks.requireVerifiedUser }));
vi.mock("@/lib/security", () => ({
  assertSameOrigin: mocks.assertSameOrigin,
  buildOriginErrorResponse: vi.fn(() => new Response("bad origin", { status: 403 })),
}));
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: mocks.checkRateLimit,
  rateLimitExceededResponse: vi.fn(() => new Response("rate limited", { status: 429 })),
  acquireInFlightLock: vi.fn(async () => "lock-1"),
  releaseInFlightLock: vi.fn(async () => undefined),
}));
vi.mock("@/lib/ai/runtime-config", () => ({
  resolveAiFeatureConfig: mocks.resolveAiFeatureConfig,
}));
vi.mock("@lamarin/db", () => ({
  DEFAULT_INTERVIEW_MAX_TURNS: 14,
  DEFAULT_INTERVIEW_MAX_DURATION_SECONDS: 720,
  getAiUsageQuotaStatus: mocks.getAiUsageQuotaStatus,
  reserveCreditsForAiAction: mocks.reserveCreditsForAiAction,
  refundCreditsForAiAction: mocks.refundCreditsForAiAction,
  getCreditBalanceForUser: mocks.getCreditBalanceForUser,
  getActiveCvProfileForUser: mocks.getActiveCvProfileForUser,
  getUserProfileSettings: mocks.getUserProfileSettings,
  createInterviewSession: mocks.createInterviewSession,
  appendInterviewTurn: mocks.appendInterviewTurn,
  markInterviewSessionRefunded: mocks.markInterviewSessionRefunded,
  getInterviewSessionForUser: mocks.getInterviewSessionForUser,
  listInterviewSessionsForUser: mocks.listInterviewSessionsForUser,
  deleteInterviewSessionForUser: mocks.deleteInterviewSessionForUser,
  updateInterviewSessionProgress: mocks.updateInterviewSessionProgress,
  saveInterviewSessionDebrief: mocks.saveInterviewSessionDebrief,
  recordAiUsageLog: mocks.recordAiUsageLog,
}));
vi.mock("@lamarin/ai", () => ({
  buildInterviewCvSnapshot: vi.fn(() => null),
  generateOpeningInterviewTurn: mocks.generateOpeningInterviewTurn,
  synthesizeInterviewSpeech: mocks.synthesizeInterviewSpeech,
  generateInterviewDebrief: mocks.generateInterviewDebrief,
  extractSafeErrorDetails: vi.fn((err: unknown) => ({
    message: err instanceof Error ? err.message : String(err),
  })),
  MAX_INTERVIEW_AUDIO_BYTES: 10 * 1024 * 1024,
}));

import { POST as finishPost } from "@/app/api/interview/sessions/[id]/finish/route";
import { GET as detailGet } from "@/app/api/interview/sessions/[id]/route";
import { POST as createPost } from "@/app/api/interview/sessions/route";

function makeReq(url: string, body?: unknown) {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe("interview API routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.assertSameOrigin.mockReturnValue({ ok: true });
    mocks.requireVerifiedUser.mockResolvedValue({
      ok: true,
      user: { userId: "11111111-1111-4111-8111-111111111111", fullName: "Budi" },
    });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 10, resetAt: 0 });
    mocks.getAiUsageQuotaStatus.mockResolvedValue({ remaining: 9, used: 1, limit: 10 });
    mocks.resolveAiFeatureConfig.mockResolvedValue({
      featureKey: "interview",
      isEnabled: true,
      creditCost: 40,
      geminiModel: null,
      temperature: 0.65,
      maxOutputTokens: 500,
      burstLimitPerMin: 12,
      dailyQuotaLimit: 10,
      maintenanceMessage: null,
      customGuidance: null,
    });
    mocks.getActiveCvProfileForUser.mockResolvedValue(null);
    mocks.recordAiUsageLog.mockResolvedValue(undefined);
    mocks.markInterviewSessionRefunded.mockResolvedValue(undefined);
  });

  it("rejects Mode Brutal (raka) without explicit brutalConsent", async () => {
    const res = await createPost(
      makeReq("http://localhost:3000/api/interview/sessions", {
        targetRole: "Backend Engineer",
        personaKey: "raka",
        brutalConsent: false,
      }),
    );
    expect(res.status).toBe(400);
    expect(mocks.reserveCreditsForAiAction).not.toHaveBeenCalled();
  });

  it("returns 402 when user credits are below 40", async () => {
    mocks.reserveCreditsForAiAction.mockResolvedValue({
      ok: false,
      reason: "INSUFFICIENT_CREDITS",
      balance: 25,
      required: 40,
    });
    const res = await createPost(
      makeReq("http://localhost:3000/api/interview/sessions", {
        targetRole: "Backend Engineer",
        personaKey: "rina",
      }),
    );
    expect(res.status).toBe(402);
  });

  it("auto-refunds 40 credits when opening TTS fails", async () => {
    mocks.reserveCreditsForAiAction.mockResolvedValue({
      ok: true,
      alreadyReserved: false,
      balance: 60,
      transactionId: "tx-1",
    });
    mocks.createInterviewSession.mockResolvedValue({
      id: "22222222-2222-4222-8222-222222222222",
      targetRole: "Backend Engineer",
      personaKey: "rina",
      language: "id",
      status: "active",
      currentTurnIndex: 0,
      maxTurns: 14,
      elapsedSeconds: 0,
      creditsCharged: 40,
    });
    mocks.generateOpeningInterviewTurn.mockResolvedValue({
      replyText: "Halo!",
      emotionClip: "speaking_warm",
      reactionClip: null,
      action: "small_talk",
      ttsDirection: "Ramah",
      phase: "small_talk",
      shouldEnd: false,
    });
    mocks.synthesizeInterviewSpeech.mockRejectedValue(new Error("TTS down"));
    mocks.refundCreditsForAiAction.mockResolvedValue({
      ok: true,
      alreadyRefunded: false,
      balance: 100,
      transactionId: "tx-refund",
    });

    const res = await createPost(
      makeReq("http://localhost:3000/api/interview/sessions", {
        targetRole: "Backend Engineer",
        personaKey: "rina",
      }),
    );

    expect(res.status).toBe(503);
    expect(mocks.refundCreditsForAiAction).toHaveBeenCalledTimes(1);
    expect(mocks.markInterviewSessionRefunded).toHaveBeenCalledTimes(1);
  });

  it("returns 404 when session is missing or belongs to another user", async () => {
    mocks.getInterviewSessionForUser.mockResolvedValue(null);
    const res = await detailGet(
      new Request("http://localhost:3000/api/interview/sessions/missing"),
      { params: Promise.resolve({ id: "missing" }) },
    );
    expect(res.status).toBe(404);
  });

  it("returns saved report idempotently on finish without calling LLM again", async () => {
    const fakeReport = { executive: { overallScore: 84, verdict: "hire" } };
    mocks.getInterviewSessionForUser.mockResolvedValue({
      id: "22222222-2222-4222-8222-222222222222",
      status: "completed",
      report: fakeReport,
      turns: [],
    });

    const res = await finishPost(
      makeReq(
        "http://localhost:3000/api/interview/sessions/22222222-2222-4222-8222-222222222222/finish",
        {},
      ),
      { params: Promise.resolve({ id: "22222222-2222-4222-8222-222222222222" }) },
    );
    expect(res.status).toBe(200);
    expect(mocks.generateInterviewDebrief).not.toHaveBeenCalled();
  });
});
