import { createHash } from "node:crypto";

const HTTP_402_COOLDOWN_MS = 30 * 60_000;

const keyCooldownUntil = new Map<string, number>();
const keyCursorByPool = new Map<string, number>();

export function resetKeyCooldownsForTests(): void {
  keyCooldownUntil.clear();
  keyCursorByPool.clear();
}

function keyFingerprint(key: string): string {
  return createHash("sha256").update(key).digest("hex").slice(0, 8);
}

export function parseKeyList(...rawSources: Array<string | undefined>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const src of rawSources) {
    if (!src) {
      continue;
    }
    for (const part of src.split(/[,\r\n]+/)) {
      const trimmed = part.trim();
      if (!trimmed || seen.has(trimmed)) {
        continue;
      }
      seen.add(trimmed);
      out.push(trimmed);
    }
  }
  return out;
}

export function pickRotatedKeys(poolName: string, keys: readonly string[]): string[] {
  if (keys.length <= 1) {
    return [...keys];
  }
  const now = Date.now();
  const active = keys.filter(
    (k) => (keyCooldownUntil.get(`${poolName}:${keyFingerprint(k)}`) ?? 0) <= now,
  );
  const candidates = active.length > 0 ? active : [...keys];
  const cursor = keyCursorByPool.get(poolName) ?? 0;
  keyCursorByPool.set(poolName, (cursor + 1) % candidates.length);
  return candidates.map((_, i) => candidates[(cursor + i) % candidates.length] as string);
}

export function isTimeoutOrAbortError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const name = "name" in err ? String((err as { name?: unknown }).name ?? "") : "";
  const msg = "message" in err ? String((err as { message?: unknown }).message ?? "") : "";
  return name === "TimeoutError" || name === "AbortError" || /timeout|timed out|aborted/i.test(msg);
}

export function markKeyCooldown(
  poolName: string,
  key: string,
  status: number | undefined,
  timedOut: boolean,
): void {
  const id = `${poolName}:${keyFingerprint(key)}`;
  if (status === 401 || status === 403) {
    keyCooldownUntil.set(id, Date.now() + 5 * 60_000);
  } else if (status === 402) {
    // Out of credits or paid_plan_required — avoid burning round-trips.
    keyCooldownUntil.set(id, Date.now() + HTTP_402_COOLDOWN_MS);
  } else if (status === 429) {
    keyCooldownUntil.set(id, Date.now() + 60_000);
  } else if (timedOut) {
    keyCooldownUntil.set(id, Date.now() + 45_000);
  } else if (typeof status === "number" && status >= 500) {
    keyCooldownUntil.set(id, Date.now() + 30_000);
  }
}
