import type * as DbModule from "@lamarin/db";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as postForgotPassword } from "@/app/api/auth/forgot-password/route";
import { POST as postFeedback } from "@/app/api/feedback/route";
import type * as RateLimitModule from "@/lib/rate-limit";

const {
  checkRateLimitMock,
  getAuthSessionContextMock,
  resetPasswordForEmailMock,
  createServerSupabaseClientMock,
  dbInsertMock,
  dbValuesMock,
  dbReturningMock,
} = vi.hoisted(() => ({
  checkRateLimitMock: vi.fn(),
  getAuthSessionContextMock: vi.fn(),
  resetPasswordForEmailMock: vi.fn(),
  createServerSupabaseClientMock: vi.fn(),
  dbInsertMock: vi.fn(),
  dbValuesMock: vi.fn(),
  dbReturningMock: vi.fn(),
}));

vi.mock("@lamarin/db", async (importOriginal) => {
  const actual = await importOriginal<typeof DbModule>();
  return {
    ...actual,
    db: {
      insert: dbInsertMock,
    },
  };
});

vi.mock("@/lib/auth", () => ({
  getAuthSessionContext: getAuthSessionContextMock,
}));

vi.mock("@/lib/rate-limit", async (importOriginal) => {
  const actual = await importOriginal<typeof RateLimitModule>();
  return {
    ...actual,
    checkRateLimit: checkRateLimitMock,
  };
});

vi.mock("@/lib/supabase/server", () => ({
  hasSupabasePublicEnv: vi.fn(() => true),
  createServerSupabaseClient: createServerSupabaseClientMock,
}));

const ALLOWED_RL = {
  allowed: true,
  limit: 20,
  remaining: 19,
  resetAt: new Date("2026-12-16T12:15:00.000Z"),
  retryAfterSeconds: 0,
  headers: {
    "X-RateLimit-Limit": "20",
    "X-RateLimit-Remaining": "19",
    "X-RateLimit-Reset": "1797423300",
  },
};

describe("Turnstile production gating & POST /api/auth/forgot-password", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://lamarin.zidworks.my.id");
    vi.stubEnv("RATE_LIMIT_SALT", "test-turnstile-salt");
    vi.stubEnv("TURNSTILE_SECRET_KEY", "");

    checkRateLimitMock.mockResolvedValue({ ...ALLOWED_RL });
    getAuthSessionContextMock.mockResolvedValue(null);
    resetPasswordForEmailMock.mockResolvedValue({ error: null });
    createServerSupabaseClientMock.mockResolvedValue({
      auth: {
        resetPasswordForEmail: resetPasswordForEmailMock,
      },
    });

    dbReturningMock.mockResolvedValue([
      {
        id: "7a7b3d86-2f5a-4d7c-9981-63480b9a9999",
        createdAt: new Date("2026-12-16T12:00:00.000Z"),
      },
    ]);
    dbValuesMock.mockReturnValue({ returning: dbReturningMock });
    dbInsertMock.mockReturnValue({ values: dbValuesMock });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("forgot-password checks IP + emailHash rate limits and calls resetPasswordForEmail without forwarding captchaToken", async () => {
    const req = new Request("https://lamarin.zidworks.my.id/api/auth/forgot-password", {
      method: "POST",
      headers: {
        origin: "https://lamarin.zidworks.my.id",
        "content-type": "application/json",
        "x-real-ip": "203.0.113.5",
      },
      body: JSON.stringify({ email: "User@Example.com" }),
    });

    const res = await postForgotPassword(req);
    expect(res.status).toBe(200);
    expect(checkRateLimitMock).toHaveBeenCalledTimes(3);
    expect(checkRateLimitMock).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        bucketKey: expect.stringMatching(/^forgot-password:ip:[0-9a-f]{64}$/),
      }),
    );
    expect(checkRateLimitMock).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        bucketKey: expect.stringMatching(/^forgot-password:email:[0-9a-f]{64}$/),
        limit: 1,
        windowSeconds: 60,
      }),
    );
    expect(checkRateLimitMock).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({
        bucketKey: expect.stringMatching(/^forgot-password:email-hourly:[0-9a-f]{64}$/),
        limit: 5,
        windowSeconds: 3600,
      }),
    );
    expect(resetPasswordForEmailMock).toHaveBeenCalledWith("user@example.com", {
      redirectTo: "https://lamarin.zidworks.my.id/auth/confirm?type=recovery&next=/reset-password",
    });
  });

  it("forgot-password enforces Turnstile only when TURNSTILE_SECRET_KEY is configured and does not double-verify with GoTrue", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "ts-secret-prod");
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    const missingTokenRes = await postForgotPassword(
      new Request("https://lamarin.zidworks.my.id/api/auth/forgot-password", {
        method: "POST",
        headers: {
          origin: "https://lamarin.zidworks.my.id",
          "content-type": "application/json",
        },
        body: JSON.stringify({ email: "user@example.com" }),
      }),
    );
    expect(missingTokenRes.status).toBe(400);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(resetPasswordForEmailMock).not.toHaveBeenCalled();

    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const validRes = await postForgotPassword(
      new Request("https://lamarin.zidworks.my.id/api/auth/forgot-password", {
        method: "POST",
        headers: {
          origin: "https://lamarin.zidworks.my.id",
          "content-type": "application/json",
        },
        body: JSON.stringify({ email: "user@example.com", turnstileToken: "valid-ts-token" }),
      }),
    );
    expect(validRes.status).toBe(200);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(resetPasswordForEmailMock).toHaveBeenCalledWith("user@example.com", {
      redirectTo: "https://lamarin.zidworks.my.id/auth/confirm?type=recovery&next=/reset-password",
    });
  });

  it("POST /api/feedback verifies Turnstile token when TURNSTILE_SECRET_KEY is enabled", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "ts-secret-prod");
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ success: false }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const failedRes = await postFeedback(
      new Request("https://lamarin.zidworks.my.id/api/feedback", {
        method: "POST",
        headers: {
          origin: "https://lamarin.zidworks.my.id",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          visitorRole: "mahasiswa",
          ratingUsability: 5,
          ratingUi: 5,
          ratingBusinessValue: 5,
          turnstileToken: "bad-token",
        }),
      }),
    );
    expect(failedRes.status).toBe(400);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(dbInsertMock).not.toHaveBeenCalled();

    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const okRes = await postFeedback(
      new Request("https://lamarin.zidworks.my.id/api/feedback", {
        method: "POST",
        headers: {
          origin: "https://lamarin.zidworks.my.id",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          visitorRole: "mahasiswa",
          ratingUsability: 5,
          ratingUi: 5,
          ratingBusinessValue: 5,
          turnstileToken: "good-token",
        }),
      }),
    );
    expect(okRes.status).toBe(201);
    expect(dbInsertMock).toHaveBeenCalledTimes(1);
  });
});
