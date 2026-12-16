import "server-only";

import { isIP } from "node:net";
import { apiError, type ServerTiming } from "@/lib/http/response";

const TURNSTILE_SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const TURNSTILE_VERIFY_TIMEOUT_MS = 5000 as const;

export interface VerifyTurnstileResult {
  ok: boolean;
  reason?: "missing_token" | "verification_failed" | "service_unavailable";
}

export function isTurnstileServerEnabled(): boolean {
  return Boolean(process.env.TURNSTILE_SECRET_KEY?.trim());
}

/**
 * Verifies a single-use Cloudflare Turnstile token via Cloudflare's `siteverify` endpoint.
 * Note: Login/Register must NOT call this in Next.js when GoTrue native captcha is enabled,
 * because Turnstile tokens can only be consumed once.
 */
export async function verifyTurnstileToken(input: {
  token?: string | null;
  remoteIp?: string | null;
}): Promise<VerifyTurnstileResult> {
  const secretKey = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secretKey) {
    return { ok: true };
  }

  const trimmedToken = input.token?.trim();
  if (!trimmedToken) {
    return { ok: false, reason: "missing_token" };
  }

  const body = new URLSearchParams();
  body.set("secret", secretKey);
  body.set("response", trimmedToken);

  const remoteIp = input.remoteIp?.trim();
  if (remoteIp && isIP(remoteIp) !== 0) {
    body.set("remoteip", remoteIp);
  }

  try {
    const response = await fetch(TURNSTILE_SITEVERIFY_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
      signal: AbortSignal.timeout(TURNSTILE_VERIFY_TIMEOUT_MS),
      cache: "no-store",
    });

    if (!response.ok) {
      return { ok: false, reason: "service_unavailable" };
    }

    const parsed = (await response.json()) as { success?: unknown };
    return parsed.success === true ? { ok: true } : { ok: false, reason: "verification_failed" };
  } catch {
    return { ok: false, reason: "service_unavailable" };
  }
}

export async function guardTurnstileRequest(input: {
  token?: string | null;
  remoteIp?: string | null;
  requestId: string;
  timing?: ServerTiming;
}) {
  if (!isTurnstileServerEnabled()) {
    return null;
  }

  const verification = await verifyTurnstileToken({
    token: input.token,
    remoteIp: input.remoteIp,
  });
  if (verification.ok) {
    return null;
  }

  if (verification.reason === "service_unavailable") {
    return apiError({
      code: "INTERNAL_ERROR",
      status: 503,
      message: "Verifikasi keamanan sementara tidak dapat dijangkau. Coba lagi sebentar.",
      requestId: input.requestId,
      timing: input.timing,
    });
  }

  return apiError({
    code: "VALIDATION_ERROR",
    status: 400,
    message: "Verifikasi keamanan gagal atau kedaluwarsa. Muat ulang tantangan lalu coba lagi.",
    requestId: input.requestId,
    timing: input.timing,
  });
}
