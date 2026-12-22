import {
  extractTextFromPdfBuffer,
  InvalidPdfError,
  MAX_CV_PDF_BYTES,
  PdfOcrUnavailableError,
  UnreadablePdfError,
} from "@lamarin/ai";
import { requireVerifiedUser } from "@/lib/auth";
import { apiError, apiSuccess, generateRequestId, ServerTiming } from "@/lib/http/response";
import {
  type CheckRateLimitResult,
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";
import { assertSameOrigin, buildOriginErrorResponse } from "@/lib/security";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const MAX_EXTRACTED_CHARS = 3200;
const ALLOWED_PDF_MIMES = new Set([
  "",
  "application/pdf",
  "application/x-pdf",
  "application/octet-stream",
]);

function sanitizePdfFileName(rawName: string | undefined): string {
  if (!rawName || typeof rawName !== "string") {
    return "cv.pdf";
  }
  const base = rawName.split(/[\\/]/).pop() ?? "";
  let cleaned = "";
  for (let i = 0; i < base.length; i += 1) {
    const code = base.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) continue;
    cleaned += base[i];
  }
  const trimmed = cleaned.trim().slice(0, 120);
  return trimmed.length > 0 ? trimmed : "cv.pdf";
}

export async function POST(req: Request) {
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

  let rl: CheckRateLimitResult;
  try {
    rl = await checkRateLimit({
      bucketKey: `api:interview:cv-extract:${auth.user.userId}`,
      limit: 12,
      windowSeconds: 60,
    });
  } catch {
    return apiError({
      code: "INTERNAL_ERROR",
      status: 503,
      message: "Pembatas permintaan sementara tidak tersedia. Silakan coba lagi.",
      requestId,
      timing,
    });
  }

  if (!rl.allowed) {
    return rateLimitExceededResponse(
      rl,
      "Terlalu sering mengunggah PDF. Tunggu sebentar lalu coba lagi.",
      requestId,
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return apiError({
      code: "VALIDATION_ERROR",
      status: 400,
      message: "Format upload tidak valid. Pilih file PDF CV.",
      requestId,
      timing,
    });
  }

  const entry = formData.get("file");
  if (!(entry instanceof File)) {
    return apiError({
      code: "VALIDATION_ERROR",
      status: 400,
      message: "Pilih file PDF CV terlebih dahulu.",
      requestId,
      timing,
    });
  }

  if (entry.size <= 0) {
    return apiError({
      code: "VALIDATION_ERROR",
      status: 400,
      message: "File PDF kosong.",
      requestId,
      timing,
    });
  }

  if (entry.size > MAX_CV_PDF_BYTES) {
    return apiError({
      code: "VALIDATION_ERROR",
      status: 400,
      message: "Ukuran file PDF maksimal 3 MB.",
      requestId,
      timing,
    });
  }

  const mime = entry.type.trim().toLowerCase();
  if (!ALLOWED_PDF_MIMES.has(mime)) {
    return apiError({
      code: "VALIDATION_ERROR",
      status: 400,
      message: "Hanya file PDF yang didukung.",
      requestId,
      timing,
    });
  }

  const fileName = sanitizePdfFileName(entry.name);

  try {
    const buffer = new Uint8Array(await entry.arrayBuffer());
    const extracted = await timing.measure("pdf.extract", () =>
      extractTextFromPdfBuffer(buffer, { maxChars: 12_000, allowGeminiOcr: false }),
    );
    const normalized = extracted.rawText.replace(/\s+/g, " ").trim().slice(0, MAX_EXTRACTED_CHARS);
    if (normalized.length < 20) {
      return apiError({
        code: "VALIDATION_ERROR",
        status: 400,
        message:
          "Teks pada PDF terlalu sedikit untuk dibaca. Pastikan PDF berisi teks (bukan foto buram).",
        requestId,
        timing,
      });
    }

    return apiSuccess(
      {
        fileName,
        text: normalized,
        charCount: normalized.length,
        pageCount: extracted.pageCount,
      },
      { timing, headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    if (err instanceof InvalidPdfError) {
      return apiError({
        code: "VALIDATION_ERROR",
        status: 400,
        message: err.message,
        requestId,
        timing,
      });
    }
    if (err instanceof UnreadablePdfError || err instanceof PdfOcrUnavailableError) {
      return apiError({
        code: "VALIDATION_ERROR",
        status: 422,
        message:
          "PDF ini tidak bisa dibaca otomatis (mungkin hasil scan gambar). Gunakan PDF berbasis teks atau lanjut tanpa CV.",
        requestId,
        timing,
      });
    }
    return apiError({
      code: "INTERNAL_ERROR",
      status: 500,
      message: "Gagal membaca file PDF CV. Silakan coba lagi.",
      requestId,
      timing,
    });
  }
}
