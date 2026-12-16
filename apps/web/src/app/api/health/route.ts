import net from "node:net";
import { checkDbHealth } from "@lamarin/db";
import { apiError, apiSuccess, generateRequestId, ServerTiming } from "@/lib/http/response";
import {
  type CheckRateLimitResult,
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";
import { clientIpHash } from "@/lib/security";

export const dynamic = "force-dynamic";

const HEALTH_RATE_LIMIT = 60 as const;
const HEALTH_RATE_WINDOW_SECONDS = 60 as const;
const REDIS_PING_TIMEOUT_MS = 1500 as const;

interface RedisHealthResult {
  configured: boolean;
  ok: boolean;
  latencyMs?: number;
  error?: string;
}

function encodeRespCommand(parts: readonly string[]): string {
  return `*${parts.length}\r\n${parts.map((part) => `$${Buffer.byteLength(part)}\r\n${part}\r\n`).join("")}`;
}

async function checkRedisHealth(): Promise<RedisHealthResult> {
  const rawUrl = process.env.REDIS_URL?.trim();
  if (!rawUrl) {
    return { configured: false, ok: true };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { configured: true, ok: false, error: "Invalid REDIS_URL format" };
  }

  const host = parsed.hostname || "127.0.0.1";
  const port = parsed.port ? Number(parsed.port) : 6379;
  const password = parsed.password ? decodeURIComponent(parsed.password) : "";
  const start = performance.now();

  return await new Promise<RedisHealthResult>((resolve) => {
    let settled = false;
    const finish = (res: RedisHealthResult) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(res);
    };

    const socket = net.createConnection({ host, port });
    socket.setTimeout(REDIS_PING_TIMEOUT_MS);

    let buffer = "";
    socket.once("connect", () => {
      const payload = password
        ? `${encodeRespCommand(["AUTH", password])}${encodeRespCommand(["PING"])}`
        : encodeRespCommand(["PING"]);
      socket.write(payload);
    });

    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf8");
      if (buffer.includes("-ERR") || buffer.includes("-NOAUTH") || buffer.includes("-WRONGPASS")) {
        finish({
          configured: true,
          ok: false,
          latencyMs: Math.round(performance.now() - start),
          error: "Redis authentication or protocol error",
        });
        return;
      }
      if (buffer.includes("+PONG")) {
        finish({
          configured: true,
          ok: true,
          latencyMs: Math.round(performance.now() - start),
        });
      }
    });

    socket.once("timeout", () => {
      finish({
        configured: true,
        ok: false,
        latencyMs: Math.round(performance.now() - start),
        error: "Redis ping timed out",
      });
    });

    socket.once("error", (err) => {
      finish({
        configured: true,
        ok: false,
        latencyMs: Math.round(performance.now() - start),
        error: err.message,
      });
    });
  });
}

export async function GET(req: Request) {
  const requestId = generateRequestId();
  const timing = new ServerTiming();

  let rl: CheckRateLimitResult | null = null;
  try {
    const ipHash = clientIpHash(req);
    rl = await timing.measure("ratelimit", () =>
      checkRateLimit({
        bucketKey: `api:health:ip:${ipHash}`,
        limit: HEALTH_RATE_LIMIT,
        windowSeconds: HEALTH_RATE_WINDOW_SECONDS,
      }),
    );
  } catch {
    // Allow health check to proceed so a database outage still returns structured 503 health telemetry.
    rl = null;
  }

  if (rl && !rl.allowed) {
    return rateLimitExceededResponse(
      rl,
      "Terlalu banyak permintaan pemeriksaan kesehatan. Silakan tunggu sebentar.",
      requestId,
    );
  }

  const [health, redisHealth] = await Promise.all([
    timing.measure("db_health", () => checkDbHealth(), "PostgreSQL & pgvector"),
    timing.measure("redis_health", () => checkRedisHealth(), "Redis cache"),
  ]);

  const isProduction = process.env.NODE_ENV === "production";
  const sanitizedError =
    !isProduction && health.error
      ? health.error.replace(/postgres(?:ql)?:\/\/[^\s]+/gi, "[redacted]")
      : undefined;

  const safeDb = isProduction
    ? {
        ok: health.ok,
        latencyMs: health.latencyMs,
      }
    : {
        ok: health.ok,
        pgvectorVersion: health.pgvectorVersion,
        supportsIterativeScan: health.supportsIterativeScan,
        latencyMs: health.latencyMs,
        ...(sanitizedError ? { error: sanitizedError } : {}),
      };

  const safeRedis = redisHealth.configured
    ? isProduction
      ? { ok: redisHealth.ok, latencyMs: redisHealth.latencyMs }
      : {
          ok: redisHealth.ok,
          latencyMs: redisHealth.latencyMs,
          ...(redisHealth.error ? { error: redisHealth.error } : {}),
        }
    : undefined;

  const timestamp = new Date().toISOString();
  const overallOk = health.ok && (!redisHealth.configured || redisHealth.ok);

  if (!overallOk) {
    return apiError({
      code: "INTERNAL_ERROR",
      status: 503,
      message: !health.ok ? "Koneksi basis data tidak tersedia." : "Koneksi Redis tidak tersedia.",
      requestId,
      timing,
      route: "/api/health",
      cause: !health.ok ? health.error : redisHealth.error,
      details: {
        ok: false,
        db: safeDb,
        ...(safeRedis ? { redis: safeRedis } : {}),
        timestamp,
      },
    });
  }

  return apiSuccess(
    {
      ok: true,
      db: safeDb,
      ...(safeRedis ? { redis: safeRedis } : {}),
      timestamp,
    },
    {
      status: 200,
      requestId,
      timing,
      headers: {
        ...(rl ? rl.headers : {}),
        "Cache-Control": "no-store",
      },
    },
  );
}
