import type { InterviewCvSnapshot, InterviewLanguage } from "@lamarin/db";
import {
  executeWithGeminiClient,
  type GeminiClientLike,
  getGeminiFlashModel,
} from "../provider/gemini";
import { isTimeoutOrAbortError, markKeyCooldown, parseKeyList, pickRotatedKeys } from "./key-pool";

export const MAX_INTERVIEW_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB (~2 min WebM/MP4/WAV)
export const MIN_INTERVIEW_AUDIO_BYTES = 1024; // Reject empty/header-only container fragments

export class InterviewInvalidAudioError extends Error {
  public readonly code = "INVALID_AUDIO" as const;
  constructor(message = "Rekaman suara kosong atau rusak.") {
    super(message);
    this.name = "InterviewInvalidAudioError";
  }
}

export function isMalformedMediaError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error ?? "");
  return /media data is empty|corrupted, or malformed|invalid_argument.*media|empty, corrupted/i.test(
    msg,
  );
}

const FILLER_PATTERNS: ReadonlyArray<{ label: string; regex: RegExp }> = [
  { label: "eee", regex: /\b(?:e{2,}|eh+|ee+)\b/gi },
  { label: "emm", regex: /\b(?:em{2,}|hmm+|hm+|uh+|um+)\b/gi },
  { label: "anu", regex: /\banu\b/gi },
  { label: "kayak", regex: /\bkayak(?:nya)?\b/gi },
  { label: "apa namanya", regex: /\bapa\s+namanya\b/gi },
  { label: "ya kan", regex: /\bya\s+kan\b/gi },
  { label: "gitu sih", regex: /\bgitu\s+sih\b/gi },
  { label: "like", regex: /\blike\b/gi },
  { label: "you know", regex: /\byou\s+know\b/gi },
];

export interface TranscribeInterviewAudioInput {
  audioBuffer: Buffer;
  mimeType: string;
  language: InterviewLanguage;
  client?: GeminiClientLike;
  apiKey?: string;
  model?: string | null;
  timeoutMs?: number;
  deepgramKeys?: string[];
  fetchFn?: typeof fetch;
}

export interface TranscribeInterviewAudioResult {
  transcript: string;
  provider: "gemini_stt" | "deepgram_stt";
  fillerWords: Record<string, number>;
  wordCount: number;
}

export function normalizeInterviewAudioMimeType(rawMime: string): string {
  const base = rawMime.split(";")[0]?.trim().toLowerCase() ?? "";
  if (
    base === "audio/webm" ||
    base === "audio/wav" ||
    base === "audio/x-wav" ||
    base === "audio/mp4" ||
    base === "audio/m4a" ||
    base === "audio/mpeg" ||
    base === "audio/ogg"
  ) {
    return base === "audio/x-wav" ? "audio/wav" : base === "audio/m4a" ? "audio/mp4" : base;
  }
  if (base === "video/webm") {
    return "audio/webm";
  }
  return "audio/webm";
}

export function computeFillerWords(text: string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const pattern of FILLER_PATTERNS) {
    const matches = text.match(pattern.regex);
    if (matches && matches.length > 0) {
      counts[pattern.label] = matches.length;
    }
  }
  return counts;
}

export function computeSpeakingWpm(
  transcript: string,
  durationMs: number | null | undefined,
): number {
  const words = transcript.trim().split(/\s+/).filter(Boolean).length;
  if (words === 0 || !durationMs || durationMs < 2000) {
    return 0;
  }
  const minutes = durationMs / 60_000;
  return Math.max(0, Math.min(320, Math.round(words / minutes)));
}

export function resolveDeepgramApiKeys(override?: string[]): string[] {
  if (override) {
    return parseKeyList(...override);
  }
  return parseKeyList(process.env.DEEPGRAM_API_KEYS, process.env.DEEPGRAM_API_KEY);
}

export function hasDeepgramApiKeys(override?: string[]): boolean {
  return resolveDeepgramApiKeys(override).length > 0;
}

const KEYTERM_NOISE_WORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "that",
  "this",
  "from",
  "your",
  "will",
  "have",
  "are",
  "you",
  "our",
  "who",
  "all",
  "can",
  "not",
  "but",
  "yang",
  "dan",
  "atau",
  "untuk",
  "dengan",
  "dari",
  "pada",
  "bisa",
  "akan",
  "juga",
  "kami",
  "saya",
  "kamu",
  "kita",
  "pt",
  "tbk",
  "cv",
  "inc",
  "ltd",
]);

function sanitizeKeyterm(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(/[\r\n\t,;]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned.length < 2 || cleaned.length > 40) return null;
  if (KEYTERM_NOISE_WORDS.has(cleaned.toLowerCase())) return null;
  return cleaned;
}

export const INTERVIEW_DOMAIN_KEYTERMS = [
  "STAR",
  "OKR",
  "KPI",
  "GMV",
  "CAC",
  "LTV",
  "SLA",
  "ROI",
  "QoQ",
  "YoY",
  "Sprint",
  "Scrum",
  "PRD",
  "UAT",
] as const;

export const DG_DELIVERY_META_KEYS = {
  pauseCount: "__dg_pause_count",
  longestPauseMs: "__dg_longest_pause_ms",
  clarityScore: "__dg_clarity_pct",
  lowConfidenceWords: "__dg_low_conf_words",
  responseLatencyMs: "__dg_response_latency_ms",
  pureWpm: "__dg_pure_wpm",
} as const;

export interface DeepgramDeliveryMeta {
  pauseCount: number;
  longestPauseMs: number;
  clarityScore: number | null;
  lowConfidenceWords: number;
  responseLatencyMs: number | null;
  pureWpm: number;
}

export function encodeDeliveryMetaIntoFillerJson(
  fillers: Record<string, number>,
  meta: Partial<DeepgramDeliveryMeta> | null | undefined,
): Record<string, number> {
  const out: Record<string, number> = { ...fillers };
  if (!meta) return out;
  if (typeof meta.pauseCount === "number" && Number.isFinite(meta.pauseCount)) {
    out[DG_DELIVERY_META_KEYS.pauseCount] = Math.max(0, Math.min(200, Math.round(meta.pauseCount)));
  }
  if (typeof meta.longestPauseMs === "number" && Number.isFinite(meta.longestPauseMs)) {
    out[DG_DELIVERY_META_KEYS.longestPauseMs] = Math.max(
      0,
      Math.min(120_000, Math.round(meta.longestPauseMs)),
    );
  }
  if (typeof meta.clarityScore === "number" && Number.isFinite(meta.clarityScore)) {
    out[DG_DELIVERY_META_KEYS.clarityScore] = Math.max(
      0,
      Math.min(100, Math.round(meta.clarityScore)),
    );
  }
  if (typeof meta.lowConfidenceWords === "number" && Number.isFinite(meta.lowConfidenceWords)) {
    out[DG_DELIVERY_META_KEYS.lowConfidenceWords] = Math.max(
      0,
      Math.min(500, Math.round(meta.lowConfidenceWords)),
    );
  }
  if (typeof meta.responseLatencyMs === "number" && Number.isFinite(meta.responseLatencyMs)) {
    out[DG_DELIVERY_META_KEYS.responseLatencyMs] = Math.max(
      0,
      Math.min(60_000, Math.round(meta.responseLatencyMs)),
    );
  }
  if (typeof meta.pureWpm === "number" && Number.isFinite(meta.pureWpm) && meta.pureWpm > 0) {
    out[DG_DELIVERY_META_KEYS.pureWpm] = Math.max(0, Math.min(320, Math.round(meta.pureWpm)));
  }
  return out;
}

export function splitDeliveryMetaFromFillerJson(raw: Record<string, number> | null | undefined): {
  fillers: Record<string, number>;
  meta: Partial<DeepgramDeliveryMeta>;
} {
  const fillers: Record<string, number> = {};
  const meta: Partial<DeepgramDeliveryMeta> = {};
  if (!raw) return { fillers, meta };
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v !== "number" || !Number.isFinite(v)) continue;
    if (k === DG_DELIVERY_META_KEYS.pauseCount) meta.pauseCount = v;
    else if (k === DG_DELIVERY_META_KEYS.longestPauseMs) meta.longestPauseMs = v;
    else if (k === DG_DELIVERY_META_KEYS.clarityScore) meta.clarityScore = v;
    else if (k === DG_DELIVERY_META_KEYS.lowConfidenceWords) meta.lowConfidenceWords = v;
    else if (k === DG_DELIVERY_META_KEYS.responseLatencyMs) meta.responseLatencyMs = v;
    else if (k === DG_DELIVERY_META_KEYS.pureWpm) meta.pureWpm = v;
    else if (!k.startsWith("__dg_")) fillers[k] = v;
  }
  return { fillers, meta };
}

export interface ExtractInterviewKeytermsInput {
  targetRole?: string | null;
  cvSnapshot?: InterviewCvSnapshot | null;
  targetJdText?: string | null;
  historyTerms?: readonly string[];
  maxTerms?: number;
}

const MAX_KEYTERM_TOTAL_CHARS = 420;

export function extractInterviewKeyterms(input: ExtractInterviewKeytermsInput): string[] {
  const maxTerms = Math.max(1, Math.min(45, input.maxTerms ?? 35));
  const seen = new Set<string>();
  const out: string[] = [];
  let totalChars = 0;

  const push = (raw: string | null | undefined) => {
    if (out.length >= maxTerms) return;
    const term = sanitizeKeyterm(raw);
    if (!term) return;
    const lower = term.toLowerCase();
    if (seen.has(lower)) return;
    if (totalChars + term.length + 1 > MAX_KEYTERM_TOTAL_CHARS) return;
    seen.add(lower);
    out.push(term);
    totalChars += term.length + 1;
  };

  push("Latih Karir");
  if (input.targetRole) {
    push(input.targetRole);
  }

  const cv = input.cvSnapshot;
  if (cv) {
    for (const skill of cv.skills ?? []) {
      push(skill);
    }
    for (const exp of cv.experiences ?? []) {
      push(exp.company);
      push(exp.role);
    }
    for (const edu of cv.educations ?? []) {
      push(edu.institution);
    }
  }

  if (input.targetJdText) {
    // Extract high-signal tech terms / acronyms (e.g. Next.js, CI/CD, PostgreSQL, KPI, SQL, AWS).
    const matches = input.targetJdText.match(/\b[A-Za-z][A-Za-z0-9.+#/-]{1,24}\b/g);
    if (matches) {
      for (const token of matches) {
        if (out.length >= maxTerms) break;
        const hasSignal = /[A-Z0-9.+#/-]/.test(token.slice(1)) || /^[A-Z]{2,6}$/.test(token);
        if (hasSignal) {
          push(token.replace(/\.+$/, ""));
        }
      }
    }
  }

  if (input.historyTerms) {
    for (const term of input.historyTerms) {
      push(term);
    }
  }

  for (const term of INTERVIEW_DOMAIN_KEYTERMS) {
    push(term);
  }

  return out;
}

export interface BuildDeepgramStreamUrlInput {
  language: InterviewLanguage;
  keyterms?: readonly string[];
  endpointingMs?: number;
  utteranceEndMs?: number;
}

export function buildDeepgramStreamUrl(input: BuildDeepgramStreamUrlInput): string {
  const params = new URLSearchParams();
  params.set("model", "nova-3");
  // Live-verified: language=multi handles Indonesian + English code-switching cleanly; en locks English-only sessions.
  params.set("language", input.language === "en" ? "en" : "multi");
  params.set("encoding", "linear16");
  params.set("sample_rate", "16000");
  params.set("channels", "1");
  params.set("interim_results", "true");
  params.set("endpointing", String(Math.max(100, Math.min(5000, input.endpointingMs ?? 800))));
  params.set(
    "utterance_end_ms",
    String(Math.max(1000, Math.min(5000, input.utteranceEndMs ?? 1000))),
  );
  params.set("vad_events", "true");
  params.set("smart_format", "true");
  params.set("filler_words", "true");

  const terms = input.keyterms ?? [];
  for (const term of terms.slice(0, 45)) {
    const cleaned = sanitizeKeyterm(term);
    if (cleaned) {
      params.append("keyterm", cleaned);
    }
  }

  return `wss://api.deepgram.com/v1/listen?${params.toString()}`;
}

export interface MintDeepgramTokenInput {
  ttlSeconds?: number;
  timeoutMs?: number;
  deepgramKeys?: string[];
  fetchFn?: typeof fetch;
}

export interface MintDeepgramTokenResult {
  accessToken: string;
  expiresIn: number;
}

export async function mintDeepgramTemporaryToken(
  input: MintDeepgramTokenInput = {},
): Promise<MintDeepgramTokenResult> {
  const keys = resolveDeepgramApiKeys(input.deepgramKeys);
  const candidates = pickRotatedKeys("deepgram_stt", keys);
  if (candidates.length === 0) {
    throw new Error("DEEPGRAM_API_KEYS is not configured.");
  }

  const ttlSeconds = Math.max(10, Math.min(120, Math.trunc(input.ttlSeconds ?? 30)));
  const timeoutMs = Math.max(2000, Math.min(15_000, input.timeoutMs ?? 8000));
  const fetchFn = input.fetchFn ?? fetch;

  let lastStatus: number | undefined;
  let lastError: string | undefined;

  for (const apiKey of candidates) {
    try {
      const response = await fetchFn("https://api.deepgram.com/v1/auth/grant", {
        method: "POST",
        headers: {
          Authorization: `Token ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ttl_seconds: ttlSeconds }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) {
        lastStatus = response.status;
        lastError = `Deepgram auth/grant returned HTTP ${response.status}`;
        markKeyCooldown("deepgram_stt", apiKey, response.status, false);
        continue;
      }
      const payload = (await response.json()) as {
        access_token?: string;
        expires_in?: number;
      };
      const accessToken = payload.access_token?.trim() ?? "";
      if (!accessToken) {
        lastError = "Deepgram auth/grant returned an empty access_token.";
        continue;
      }
      return {
        accessToken,
        expiresIn:
          typeof payload.expires_in === "number" && Number.isFinite(payload.expires_in)
            ? payload.expires_in
            : ttlSeconds,
      };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      markKeyCooldown("deepgram_stt", apiKey, undefined, isTimeoutOrAbortError(err));
    }
  }

  throw new Error(
    lastError || `Unable to mint Deepgram token (status=${lastStatus ?? "unknown"}).`,
  );
}

async function transcribeViaDeepgram(
  audioBuffer: Buffer,
  mimeType: string,
  language: InterviewLanguage,
  timeoutMs: number,
  deepgramKeys: string[],
  fetchFn: typeof fetch,
): Promise<string | null> {
  const candidates = pickRotatedKeys("deepgram_stt", deepgramKeys);
  if (candidates.length === 0) {
    return null;
  }
  const langParam = language === "en" ? "en" : "id";
  const url = `https://api.deepgram.com/v1/listen?model=nova-3&smart_format=true&filler_words=true&language=${langParam}`;

  for (const apiKey of candidates) {
    try {
      const response = await fetchFn(url, {
        method: "POST",
        headers: {
          Authorization: `Token ${apiKey}`,
          "Content-Type": mimeType,
        },
        body: new Uint8Array(audioBuffer),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) {
        markKeyCooldown("deepgram_stt", apiKey, response.status, false);
        continue;
      }
      const payload = (await response.json()) as {
        results?: { channels?: Array<{ alternatives?: Array<{ transcript?: string }> }> };
      };
      const transcript =
        payload?.results?.channels?.[0]?.alternatives?.[0]?.transcript?.trim() ?? "";
      if (transcript.length > 0) {
        return transcript;
      }
    } catch (err) {
      markKeyCooldown("deepgram_stt", apiKey, undefined, isTimeoutOrAbortError(err));
    }
  }
  return null;
}

export async function transcribeInterviewAudio(
  input: TranscribeInterviewAudioInput,
): Promise<TranscribeInterviewAudioResult> {
  if (input.audioBuffer.length === 0) {
    throw new InterviewInvalidAudioError("Audio buffer is empty.");
  }
  if (input.audioBuffer.length < MIN_INTERVIEW_AUDIO_BYTES) {
    throw new InterviewInvalidAudioError("Audio buffer is too short or incomplete.");
  }
  if (input.audioBuffer.length > MAX_INTERVIEW_AUDIO_BYTES) {
    throw new Error("Audio exceeds maximum allowed size (10MB).");
  }

  const mimeType = normalizeInterviewAudioMimeType(input.mimeType);
  const timeoutMs = input.timeoutMs ?? 25_000;
  const deepgramKeys = resolveDeepgramApiKeys(input.deepgramKeys);

  if (!input.client && deepgramKeys.length > 0) {
    try {
      const dg = await transcribeViaDeepgram(
        input.audioBuffer,
        mimeType,
        input.language,
        timeoutMs,
        deepgramKeys,
        input.fetchFn ?? fetch,
      );
      if (dg) {
        return {
          transcript: dg,
          provider: "deepgram_stt",
          fillerWords: computeFillerWords(dg),
          wordCount: dg.split(/\s+/).filter(Boolean).length,
        };
      }
    } catch {
      // Fall through cleanly to Gemini STT.
    }
  }

  const model = input.model?.trim() || getGeminiFlashModel();
  const langHint =
    input.language === "en"
      ? "English"
      : input.language === "mix"
        ? "Indonesian and English (code-switched)"
        : "Indonesian";

  let response: Awaited<ReturnType<typeof executeWithGeminiClient<{ text?: string }>>>;
  try {
    response = await executeWithGeminiClient(
      {
        client: input.client,
        apiKey: input.apiKey,
        telemetryContext: { model, operation: "interview_stt" },
      },
      (client) =>
        client.models.generateContent({
          model,
          contents: [
            {
              role: "user",
              parts: [
                {
                  inlineData: {
                    mimeType,
                    data: input.audioBuffer.toString("base64"),
                  },
                },
                {
                  text: `Transcribe this ${langHint} spoken interview answer verbatim word for word, including filler words such as "eee", "hmm", "anu", "kayak", "uh", or "um" if spoken. Return ONLY the transcript text with no commentary. If there is literally no intelligible speech, return an empty string.`,
                },
              ],
            },
          ],
          config: {
            temperature: 0.0,
            maxOutputTokens: 1200,
            httpOptions: { timeout: timeoutMs },
          },
        }),
    );
  } catch (err) {
    if (isMalformedMediaError(err)) {
      throw new InterviewInvalidAudioError(
        err instanceof Error ? err.message : "Audio media is empty or malformed.",
      );
    }
    throw err;
  }

  const rawText = (response.text ?? "").trim();
  const cleaned =
    rawText === "[SUNYI]" || rawText === "[EMPTY]" || rawText === '""'
      ? ""
      : rawText.replace(/^["']|["']$/g, "").trim();

  return {
    transcript: cleaned,
    provider: "gemini_stt",
    fillerWords: computeFillerWords(cleaned),
    wordCount: cleaned ? cleaned.split(/\s+/).filter(Boolean).length : 0,
  };
}
