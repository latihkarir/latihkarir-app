import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { InvalidCursorError } from "@lamarin/db";
import { getRateLimitSalt } from "@/lib/security";

export const MAX_GUEST_CATALOG_PAGES = 10 as const;
export const MAX_VERIFIED_CATALOG_PAGES = 25 as const;

const CURSOR_PREFIX = "v1" as const;
const HEX_SIG_PATTERN = /^[0-9a-f]{64}$/;

export class CatalogPaginationLimitError extends Error {
  readonly maxPages: number;

  constructor(maxPages: number) {
    super(
      `Batas maksimum penelusuran halaman katalog (${maxPages} halaman) tercapai. Gunakan filter pencarian untuk hasil yang lebih spesifik.`,
    );
    this.name = "CatalogPaginationLimitError";
    this.maxPages = maxPages;
  }
}

export function getMaxCatalogPages(isVerifiedUser: boolean): number {
  return isVerifiedUser ? MAX_VERIFIED_CATALOG_PAGES : MAX_GUEST_CATALOG_PAGES;
}

function signCursorPayload(depth: number, dbCursor: string, salt: string): string {
  return createHmac("sha256", salt)
    .update(`jobs-cursor:${CURSOR_PREFIX}:${depth}:${dbCursor}`)
    .digest("hex");
}

function verifyHexSignatureConstantTime(expectedHex: string, actualHex: string): boolean {
  if (!HEX_SIG_PATTERN.test(actualHex) || expectedHex.length !== actualHex.length) {
    return false;
  }
  return timingSafeEqual(Buffer.from(expectedHex, "utf8"), Buffer.from(actualHex, "utf8"));
}

export function unwrapCatalogCursor(
  rawCursorParam: string | null | undefined,
  options: { isVerifiedUser: boolean; requireSalt?: boolean },
): { depth: number; dbCursor: string | null } {
  const trimmed = rawCursorParam?.trim() ?? "";
  if (!trimmed) {
    return { depth: 1, dbCursor: null };
  }

  const maxPages = getMaxCatalogPages(options.isVerifiedUser);
  const parts = trimmed.split(".");
  if (parts.length !== 4 || parts[0] !== CURSOR_PREFIX) {
    throw new InvalidCursorError("Cursor katalog tidak valid atau tidak terverifikasi.");
  }

  const [, rawDepth, dbCursor, sigHex] = parts;
  if (!rawDepth || !/^\d+$/.test(rawDepth) || !dbCursor || !sigHex) {
    throw new InvalidCursorError("Format cursor katalog tidak valid.");
  }

  const depth = Number(rawDepth);
  if (!Number.isSafeInteger(depth) || depth < 2 || depth > MAX_VERIFIED_CATALOG_PAGES) {
    throw new InvalidCursorError("Nomor halaman cursor katalog tidak valid.");
  }

  let salt: string;
  try {
    salt = getRateLimitSalt();
  } catch (err) {
    if (options.requireSalt === false) {
      throw new InvalidCursorError("Konfigurasi cursor belum tersedia.");
    }
    throw err;
  }

  const expectedSig = signCursorPayload(depth, dbCursor, salt);
  if (!verifyHexSignatureConstantTime(expectedSig, sigHex.toLowerCase())) {
    throw new InvalidCursorError("Tanda tangan cursor katalog tidak valid.");
  }

  if (depth > maxPages) {
    throw new CatalogPaginationLimitError(maxPages);
  }

  return { depth, dbCursor };
}

export function wrapNextCatalogCursor(
  rawDbNextCursor: string | null | undefined,
  currentDepth: number,
  options: { isVerifiedUser: boolean; skipIfSaltMissing?: boolean },
): { nextCursor: string | null; hasNextPage: boolean; paginationCapped: boolean } {
  if (!rawDbNextCursor) {
    return { nextCursor: null, hasNextPage: false, paginationCapped: false };
  }

  const maxPages = getMaxCatalogPages(options.isVerifiedUser);
  if (currentDepth >= maxPages) {
    return { nextCursor: null, hasNextPage: false, paginationCapped: true };
  }

  let salt: string | null = null;
  try {
    salt = getRateLimitSalt();
  } catch (err) {
    if (!options.skipIfSaltMissing) {
      throw err;
    }
    return { nextCursor: rawDbNextCursor, hasNextPage: true, paginationCapped: false };
  }

  const nextDepth = currentDepth + 1;
  const sig = signCursorPayload(nextDepth, rawDbNextCursor, salt);
  return {
    nextCursor: `${CURSOR_PREFIX}.${nextDepth}.${rawDbNextCursor}.${sig}`,
    hasNextPage: true,
    paginationCapped: false,
  };
}
