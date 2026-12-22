import { createHash } from "node:crypto";
import type { InterviewLanguage, InterviewPersonaKey, InterviewTtsProvider } from "@lamarin/db";
import { resolveGeminiApiKeys } from "../provider/gemini";
import { INTERVIEW_PERSONAS } from "./personas";

export const DEFAULT_GEMINI_TTS_MODEL = "gemini-2.5-flash-preview-tts" as const;
export const DEFAULT_ELEVENLABS_MODEL = "eleven_v3" as const;
export const DEFAULT_OPENAI_TTS_MODEL = "gpt-4o-mini-tts" as const;
const DEFAULT_TTS_TIMEOUT_MS = 12_000;
const DEFAULT_PROVIDER_BUDGET_MS = 34_000;
const ELEVENLABS_V3_TIMEOUT_MS = 26_000;
const ELEVENLABS_V3_PROVIDER_BUDGET_MS = 38_000;
const HTTP_402_COOLDOWN_MS = 30 * 60_000;
const MIN_SENTENCE_CHUNK_CHARS = 18;
const MAX_SPEECH_CHUNKS = 4;

export interface SynthesizedAudioChunk {
  index: number;
  text: string;
  audioBase64: string;
  mimeType: string;
  durationMs: number;
}

export interface SynthesizeInterviewSpeechInput {
  text: string;
  personaKey: InterviewPersonaKey;
  language?: InterviewLanguage;
  direction?: string | null;
  emotionTag?: string | null;
  timeoutMs?: number;
  preferredProvider?: InterviewTtsProvider | null;
  fetchFn?: typeof fetch;
  /** Optional overrides for testing */
  elevenLabsKeys?: string[];
  elevenLabsVoiceId?: string | null;
  elevenLabsModelId?: string | null;
  geminiKeys?: string[];
  geminiTtsModel?: string | null;
  openAiKey?: string | null;
}

export interface SynthesizeInterviewSpeechResult {
  provider: InterviewTtsProvider;
  model: string;
  mimeType: string;
  chunks: SynthesizedAudioChunk[];
  totalDurationMs: number;
  latencyMs: number;
  ttfaMs: number;
}

const keyCooldownUntil = new Map<string, number>();
const keyCursorByPool = new Map<string, number>();

export function resetTtsKeyCooldownsForTests(): void {
  keyCooldownUntil.clear();
  keyCursorByPool.clear();
}

function keyFingerprint(key: string): string {
  return createHash("sha256").update(key).digest("hex").slice(0, 8);
}

function parseKeyList(...rawSources: Array<string | undefined>): string[] {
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

function pickRotatedKeys(poolName: string, keys: readonly string[]): string[] {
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

function isTimeoutOrAbortError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const name = "name" in err ? String((err as { name?: unknown }).name ?? "") : "";
  const msg = "message" in err ? String((err as { message?: unknown }).message ?? "") : "";
  return name === "TimeoutError" || name === "AbortError" || /timeout|timed out|aborted/i.test(msg);
}

function markKeyCooldown(
  poolName: string,
  key: string,
  status: number | undefined,
  timedOut: boolean,
): void {
  const id = `${poolName}:${keyFingerprint(key)}`;
  if (status === 401 || status === 403) {
    keyCooldownUntil.set(id, Date.now() + 5 * 60_000);
  } else if (status === 402) {
    // Out of credits or paid_plan_required (e.g. free key hitting library voice) — avoid burning round-trips.
    keyCooldownUntil.set(id, Date.now() + HTTP_402_COOLDOWN_MS);
  } else if (status === 429) {
    keyCooldownUntil.set(id, Date.now() + 60_000);
  } else if (timedOut) {
    keyCooldownUntil.set(id, Date.now() + 45_000);
  } else if (typeof status === "number" && status >= 500) {
    keyCooldownUntil.set(id, Date.now() + 30_000);
  }
}

export function pcm16MonoToWavBuffer(pcmBuffer: Buffer, sampleRate = 24_000): Buffer {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);

  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcmBuffer.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcmBuffer.length, 40);

  return Buffer.concat([header, pcmBuffer]);
}

/**
 * Splits spoken dialogue into 1..MAX_SPEECH_CHUNKS natural sentence chunks
 * so chunk #1 can be synthesized and played in parallel (~44% faster TTFA).
 */
export function splitIntoSpeechChunks(
  rawText: string,
  maxChunks: number = MAX_SPEECH_CHUNKS,
): string[] {
  const cleaned = rawText.replace(/\s+/g, " ").trim();
  if (!cleaned) {
    return [];
  }

  const rawSentences = (cleaned.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) ?? [cleaned])
    .map((s) => s.trim())
    .filter(Boolean);

  const merged: string[] = [];
  for (const sentence of rawSentences) {
    const prev = merged[merged.length - 1];
    if (
      prev &&
      (sentence.length < MIN_SENTENCE_CHUNK_CHARS || prev.length < MIN_SENTENCE_CHUNK_CHARS)
    ) {
      merged[merged.length - 1] = `${prev} ${sentence}`;
    } else {
      merged.push(sentence);
    }
  }

  if (merged.length <= maxChunks) {
    return merged;
  }

  const head = merged.slice(0, maxChunks - 1);
  const tail = merged.slice(maxChunks - 1).join(" ");
  return [...head, tail];
}

function estimateDurationMsFromText(text: string): number {
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1200, Math.round((words / 2.4) * 1000));
}

function mapEmotionToElevenTag(
  emotionTag: string | null | undefined,
  personaKey: InterviewPersonaKey,
): string {
  if (emotionTag === "speaking_angry" || personaKey === "raka") {
    return "[angry, frustrated, sharp]";
  }
  if (
    emotionTag === "speaking_annoyed" ||
    emotionTag === "reaction_bored" ||
    personaKey === "dian"
  ) {
    return "[sarcastic, annoyed, unimpressed]";
  }
  if (emotionTag === "speaking_warm" || personaKey === "rina") {
    return "[warm, friendly, smiling]";
  }
  if (emotionTag === "reaction_mock_laugh") {
    return "[laughs sarcastically]";
  }
  return "[focused, serious]";
}

async function synthChunkElevenLabs(params: {
  key: string;
  voiceId: string;
  modelId: string;
  text: string;
  emotionTag?: string | null;
  personaKey: InterviewPersonaKey;
  timeoutMs: number;
  fetchFn: typeof fetch;
}): Promise<{ buffer: Buffer; mimeType: string; durationMs: number }> {
  const isV3 = params.modelId === "eleven_v3" || params.modelId.startsWith("eleven_v3");
  const tag = isV3 ? mapEmotionToElevenTag(params.emotionTag, params.personaKey) : "";
  const finalText = isV3 && tag ? `${tag} ${params.text}` : params.text;
  const voiceSettings = isV3
    ? { stability: params.personaKey === "raka" ? 0.0 : 0.5 }
    : {
        stability: params.personaKey === "raka" ? 0.25 : params.personaKey === "dian" ? 0.35 : 0.55,
        similarity_boost: 0.78,
        style: params.personaKey === "raka" ? 0.72 : params.personaKey === "dian" ? 0.45 : 0.15,
        use_speaker_boost: true,
      };

  const response = await params.fetchFn(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(params.voiceId)}?output_format=mp3_44100_128`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
        "xi-api-key": params.key,
      },
      body: JSON.stringify({
        text: finalText,
        model_id: params.modelId,
        voice_settings: voiceSettings,
      }),
      signal: AbortSignal.timeout(params.timeoutMs),
    },
  );
  if (!response.ok) {
    const err = new Error(`ElevenLabs HTTP ${response.status}`);
    (err as Error & { status?: number }).status = response.status;
    throw err;
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  return {
    buffer,
    mimeType: "audio/mpeg",
    durationMs: estimateDurationMsFromText(params.text),
  };
}

async function synthChunkGemini(params: {
  key: string;
  modelId: string;
  voiceName: string;
  language?: InterviewLanguage;
  text: string;
  direction: string;
  timeoutMs: number;
  fetchFn: typeof fetch;
}): Promise<{ buffer: Buffer; mimeType: string; durationMs: number }> {
  const promptText =
    params.language === "en"
      ? `Speak this interview dialogue very expressively and naturally.\nTone direction: ${params.direction}\n\nDialogue:\n"${params.text}"`
      : `Ucapkan dialog wawancara berikut dengan sangat ekspresif dan natural.\nArahan nada bicara: ${params.direction}\n\nDialog:\n"${params.text}"`;
  const response = await params.fetchFn(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(params.modelId)}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": params.key,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: promptText }] }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: params.voiceName },
            },
          },
        },
      }),
      signal: AbortSignal.timeout(params.timeoutMs),
    },
  );
  if (!response.ok) {
    const err = new Error(`Gemini TTS HTTP ${response.status}`);
    (err as Error & { status?: number }).status = response.status;
    throw err;
  }
  const payload = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> };
    }>;
  };
  const inline = payload?.candidates?.[0]?.content?.parts?.find(
    (p) => p?.inlineData?.data,
  )?.inlineData;
  if (!inline?.data) {
    const err = new Error("Gemini TTS returned empty audio payload.");
    (err as Error & { status?: number }).status = 422;
    throw err;
  }
  const raw = Buffer.from(inline.data, "base64");
  const mime = String(inline.mimeType ?? "audio/L16;rate=24000");
  const rateMatch = mime.match(/rate=(\d+)/i);
  const sampleRate = rateMatch?.[1] ? Number(rateMatch[1]) : 24_000;
  const isPcm = /pcm|l16/i.test(mime);
  const durationMs = isPcm
    ? Math.max(400, Math.round((raw.length / (sampleRate * 2)) * 1000))
    : estimateDurationMsFromText(params.text);

  return {
    buffer: isPcm ? pcm16MonoToWavBuffer(raw, sampleRate) : raw,
    mimeType: isPcm ? "audio/wav" : mime.includes("mp3") ? "audio/mpeg" : "audio/wav",
    durationMs,
  };
}

async function synthChunkOpenAi(params: {
  key: string;
  voice: string;
  text: string;
  direction: string;
  timeoutMs: number;
  fetchFn: typeof fetch;
}): Promise<{ buffer: Buffer; mimeType: string; durationMs: number }> {
  const response = await params.fetchFn("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${params.key}`,
    },
    body: JSON.stringify({
      model: DEFAULT_OPENAI_TTS_MODEL,
      voice: params.voice,
      input: params.text,
      instructions: `Ucapkan secara sangat natural seperti manusia asli (bukan robot). ${params.direction}`,
      response_format: "mp3",
    }),
    signal: AbortSignal.timeout(params.timeoutMs),
  });
  if (!response.ok) {
    const err = new Error(`OpenAI TTS HTTP ${response.status}`);
    (err as Error & { status?: number }).status = response.status;
    throw err;
  }
  return {
    buffer: Buffer.from(await response.arrayBuffer()),
    mimeType: "audio/mpeg",
    durationMs: estimateDurationMsFromText(params.text),
  };
}

export async function synthesizeInterviewSpeech(
  input: SynthesizeInterviewSpeechInput,
): Promise<SynthesizeInterviewSpeechResult> {
  const chunksText = splitIntoSpeechChunks(input.text);
  if (chunksText.length === 0) {
    throw new Error("synthesizeInterviewSpeech requires non-empty text.");
  }

  const persona = INTERVIEW_PERSONAS[input.personaKey];
  const direction = input.direction?.trim() || persona.defaultTtsDirection;
  const timeoutMs = input.timeoutMs ?? DEFAULT_TTS_TIMEOUT_MS;
  const fetchFn = input.fetchFn ?? fetch;

  const elevenKeys =
    input.elevenLabsKeys ??
    parseKeyList(process.env.ELEVENLABS_API_KEYS, process.env.ELEVENLABS_API_KEY);
  const elevenVoiceId =
    input.elevenLabsVoiceId !== undefined
      ? input.elevenLabsVoiceId?.trim() || ""
      : process.env[persona.elevenLabsEnvVar]?.trim() ||
        process.env.ELEVENLABS_VOICE_ID?.trim() ||
        "";
  const elevenModelId =
    input.elevenLabsModelId?.trim() ||
    process.env.ELEVENLABS_MODEL_ID?.trim() ||
    DEFAULT_ELEVENLABS_MODEL;

  let geminiKeys: string[] = [];
  if (input.geminiKeys !== undefined) {
    geminiKeys = input.geminiKeys;
  } else {
    try {
      geminiKeys = resolveGeminiApiKeys();
    } catch {
      geminiKeys = [];
    }
  }
  const geminiTtsModel =
    input.geminiTtsModel?.trim() ||
    process.env.GEMINI_TTS_MODEL?.trim() ||
    DEFAULT_GEMINI_TTS_MODEL;

  const openAiKey =
    input.openAiKey !== undefined
      ? input.openAiKey?.trim() || ""
      : process.env.OPENAI_TTS_API_KEY?.trim() || "";

  const providerOrder: InterviewTtsProvider[] = [];
  if (elevenKeys.length > 0 && elevenVoiceId) {
    providerOrder.push("elevenlabs");
  }
  if (geminiKeys.length > 0) {
    providerOrder.push("gemini_tts");
  }
  if (openAiKey) {
    providerOrder.push("openai_tts");
  }

  if (input.preferredProvider && providerOrder.includes(input.preferredProvider)) {
    const rest = providerOrder.filter((p) => p !== input.preferredProvider);
    providerOrder.splice(0, providerOrder.length, input.preferredProvider, ...rest);
  }

  if (providerOrder.length === 0) {
    throw new Error("No TTS provider keys configured (ElevenLabs, Gemini TTS, or OpenAI TTS).");
  }

  const errors: string[] = [];
  for (const provider of providerOrder) {
    const startedAt = Date.now();
    let firstReadyMs: number | null = null;
    try {
      const poolName = provider;
      const pool =
        provider === "elevenlabs"
          ? pickRotatedKeys(poolName, elevenKeys)
          : provider === "gemini_tts"
            ? pickRotatedKeys(poolName, geminiKeys)
            : [openAiKey];

      const isElevenLabsV3 =
        provider === "elevenlabs" &&
        (elevenModelId === "eleven_v3" || elevenModelId.startsWith("eleven_v3"));
      const effectiveTimeoutMs =
        input.timeoutMs ?? (isElevenLabsV3 ? ELEVENLABS_V3_TIMEOUT_MS : timeoutMs);
      const effectiveBudgetMs = isElevenLabsV3
        ? ELEVENLABS_V3_PROVIDER_BUDGET_MS
        : DEFAULT_PROVIDER_BUDGET_MS;

      const maxKeyAttempts = Math.min(pool.length, 5);
      const providerDeadline = startedAt + effectiveBudgetMs;

      const rendered = await Promise.all(
        chunksText.map(async (sentence, idx) => {
          let lastErr: unknown;
          for (let attempt = 0; attempt < maxKeyAttempts; attempt += 1) {
            const remainingBudgetMs = providerDeadline - Date.now();
            if (remainingBudgetMs < 1500) {
              break;
            }
            const attemptTimeoutMs = Math.min(effectiveTimeoutMs, remainingBudgetMs);
            const key = pool[(idx + attempt) % pool.length] as string;
            try {
              const out =
                provider === "elevenlabs"
                  ? await synthChunkElevenLabs({
                      key,
                      voiceId: elevenVoiceId,
                      modelId: elevenModelId,
                      text: sentence,
                      emotionTag: input.emotionTag,
                      personaKey: input.personaKey,
                      timeoutMs: attemptTimeoutMs,
                      fetchFn,
                    })
                  : provider === "gemini_tts"
                    ? await synthChunkGemini({
                        key,
                        modelId: geminiTtsModel,
                        voiceName: persona.geminiVoice,
                        language: input.language,
                        text: sentence,
                        direction,
                        timeoutMs: attemptTimeoutMs,
                        fetchFn,
                      })
                    : await synthChunkOpenAi({
                        key,
                        voice: persona.openAiVoice,
                        text: sentence,
                        direction,
                        timeoutMs: attemptTimeoutMs,
                        fetchFn,
                      });

              if (idx === 0 && firstReadyMs === null) {
                firstReadyMs = Date.now() - startedAt;
              }
              return {
                index: idx,
                text: sentence,
                audioBase64: out.buffer.toString("base64"),
                mimeType: out.mimeType,
                durationMs: out.durationMs,
              } satisfies SynthesizedAudioChunk;
            } catch (err) {
              lastErr = err;
              const status = (err as Error & { status?: number })?.status;
              markKeyCooldown(poolName, key, status, isTimeoutOrAbortError(err));
              if (status === 400 || status === 422) {
                break;
              }
            }
          }
          throw lastErr ?? new Error(`${provider} chunk ${idx} failed`);
        }),
      );

      rendered.sort((a, b) => a.index - b.index);
      const totalDurationMs = rendered.reduce((sum, c) => sum + c.durationMs, 0);
      const latencyMs = Date.now() - startedAt;

      return {
        provider,
        model:
          provider === "elevenlabs"
            ? elevenModelId
            : provider === "gemini_tts"
              ? geminiTtsModel
              : DEFAULT_OPENAI_TTS_MODEL,
        mimeType: rendered[0]?.mimeType ?? "audio/wav",
        chunks: rendered,
        totalDurationMs,
        latencyMs,
        ttfaMs: firstReadyMs ?? latencyMs,
      };
    } catch (err) {
      errors.push(`${provider}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  throw new Error(`All TTS providers failed (${errors.join("; ")})`);
}
