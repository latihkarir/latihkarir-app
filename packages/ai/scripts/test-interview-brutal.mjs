#!/usr/bin/env node
/**
 * Mini test script: Mode Brutal LLM + Multi-Key TTS Fallback Wrapper.
 *
 * Zero dependencies (Node >= 20 native fetch). Never prints raw API keys.
 * Generated audio is written to `test-results/interview-brutal/` (gitignored).
 *
 * Usage:
 *   GEMINI_API_KEY=... ELEVENLABS_API_KEYS=key1,key2 ELEVENLABS_VOICE_ID=... \
 *     node packages/ai/scripts/test-interview-brutal.mjs
 *
 * Options:
 *   --mode all|fallback        "all" tests every configured TTS provider (default);
 *                              "fallback" stops on first successful provider.
 *   --env <path>               Optional .env file to load (does not overwrite process.env).
 *   --skip-llm                 Skip Gemini LLM turn test and use --text (or built-in sample).
 *   --text "<kalimat>"         Custom text to send to TTS (overrides LLM output).
 *   --safety default|relaxed   Gemini safety threshold for HARASSMENT (default: default).
 *   --eleven-model <model_id>  Default: eleven_v3 (also: eleven_flash_v2_5, eleven_multilingual_v2).
 *   --eleven-tag "<tag>"       Inline tag for eleven_v3 (default: "[angry, shouting, frustrated]").
 *   --voice-id <id>            ElevenLabs voice ID (or set ELEVENLABS_VOICE_ID).
 *   --gemini-tts-voice <name>  Gemini TTS prebuilt voice (default: Orus).
 *   --openai-tts-voice <name>  OpenAI TTS voice (default: onyx).
 *   --out-dir <path>           Output dir (default: test-results/interview-brutal).
 *   --help                     Show this help.
 */

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const DEFAULT_OUT_DIR = "test-results/interview-brutal";
const DEFAULT_GEMINI_FLASH_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_GEMINI_TTS_MODEL = "gemini-2.5-flash-preview-tts";
const DEFAULT_GEMINI_TTS_VOICE = "Orus";
const DEFAULT_ELEVEN_MODEL = "eleven_v3";
const DEFAULT_ELEVEN_TAG = "[angry, frustrated, sarcastic]";
const DEFAULT_OPENAI_TTS_MODEL = "gpt-4o-mini-tts";
const DEFAULT_OPENAI_TTS_VOICE = "onyx";
const DEFAULT_TIMEOUT_MS = 30_000;

const DEFAULT_BRUTAL_SAMPLE_TEXT =
  "Serius lu jawab gitu? Pengalaman dua tahun tapi pas ditanya dampak proyek cuma bilang lancar-lancar aja? Penjelasan lu dangkal banget, nggak ada angka sama sekali. Tolol banget kalau lu masuk interview asli bawa jawaban kosong kayak gini!";

const MOCK_CV_SUMMARY = `
Posisi Target: Backend Engineer (Node.js / PostgreSQL)
Ringkasan CV:
- Fullstack Dev di Startup Logistik (2024–2026): "Mengerjakan API tracking dan dashboard admin pakai Node.js dan PostgreSQL."
- Klaim skill: Node.js, TypeScript, PostgreSQL, Redis, Docker, Mikroservis.
- Tidak mencantumkan metrik latency, jumlah RPS, atau skala trafik di CV.
`.trim();

const MOCK_CANDIDATE_ANSWER =
  "Ya waktu itu saya bikin backend-nya pakai Node.js terus connect ke PostgreSQL sih pak. Lumayan cepet lah, soalnya kita pakai REST API biasa dan ya nggak ada kendala berarti sih selama jalan.";

function parseArgs(argv) {
  const args = {
    mode: "all",
    envFile: null,
    skipLlm: false,
    text: null,
    safety: "default",
    elevenModel: null,
    elevenTag: DEFAULT_ELEVEN_TAG,
    voiceId: null,
    geminiTtsVoice: null,
    openaiTtsVoice: null,
    outDir: DEFAULT_OUT_DIR,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    const next = argv[i + 1];
    if (flag === "--help" || flag === "-h") {
      args.help = true;
    } else if (flag === "--skip-llm") {
      args.skipLlm = true;
    } else if (flag === "--mode" && next) {
      args.mode = next === "fallback" ? "fallback" : "all";
      i += 1;
    } else if (flag === "--env" && next) {
      args.envFile = next;
      i += 1;
    } else if (flag === "--text" && next) {
      args.text = next;
      i += 1;
    } else if (flag === "--safety" && next) {
      args.safety = next === "relaxed" ? "relaxed" : "default";
      i += 1;
    } else if (flag === "--eleven-model" && next) {
      args.elevenModel = next;
      i += 1;
    } else if (flag === "--eleven-tag" && next) {
      args.elevenTag = next;
      i += 1;
    } else if (flag === "--voice-id" && next) {
      args.voiceId = next;
      i += 1;
    } else if (flag === "--gemini-tts-voice" && next) {
      args.geminiTtsVoice = next;
      i += 1;
    } else if (flag === "--openai-tts-voice" && next) {
      args.openaiTtsVoice = next;
      i += 1;
    } else if (flag === "--out-dir" && next) {
      args.outDir = next;
      i += 1;
    }
  }
  return args;
}

function loadEnvFile(filePath) {
  if (!filePath || !existsSync(filePath)) {
    return false;
  }
  const content = readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }
    const eqIdx = line.indexOf("=");
    if (eqIdx <= 0) {
      continue;
    }
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined || process.env[key] === "") {
      process.env[key] = val;
    }
  }
  return true;
}

function parseKeyPool(...rawSources) {
  const seen = new Set();
  const keys = [];
  for (const source of rawSources) {
    if (typeof source !== "string") {
      continue;
    }
    for (const part of source.split(/[,\r\n]+/)) {
      const trimmed = part.trim();
      if (!trimmed || seen.has(trimmed)) {
        continue;
      }
      seen.add(trimmed);
      keys.push(trimmed);
    }
  }
  return keys;
}

function keyFingerprint(key) {
  return createHash("sha256").update(key).digest("hex").slice(0, 8);
}

function sanitizeError(err, keys = []) {
  let msg = err instanceof Error ? err.message : String(err ?? "Unknown error");
  for (const key of keys) {
    if (key && key.length >= 6) {
      msg = msg.replaceAll(key, `[key:${keyFingerprint(key)}]`);
    }
  }
  return msg.replace(/\s+/g, " ").trim().slice(0, 320);
}

function createKeyRotator(keys) {
  let cursor = 0;
  const cooldownUntil = new Map();

  return {
    getAll: () => keys,
    async run(fn, label) {
      if (keys.length === 0) {
        throw new Error(`No API keys configured for ${label}`);
      }
      const now = Date.now();
      const active = keys.filter((k) => (cooldownUntil.get(keyFingerprint(k)) ?? 0) <= now);
      const candidates = active.length > 0 ? active : keys;
      const start = cursor % candidates.length;
      cursor = (cursor + 1) % candidates.length;

      let lastErr;
      for (let i = 0; i < candidates.length; i += 1) {
        const key = candidates[(start + i) % candidates.length];
        const fp = keyFingerprint(key);
        try {
          const value = await fn(key, fp);
          return { value, keySha8: fp, attempts: i + 1 };
        } catch (err) {
          lastErr = err;
          const status = typeof err?.httpStatus === "number" ? err.httpStatus : null;
          const shouldFailover =
            status === 401 || status === 402 || status === 403 || status === 429 || status >= 500;
          if (status === 401 || status === 403) {
            cooldownUntil.set(fp, Date.now() + 5 * 60_000);
          } else if (status === 429) {
            cooldownUntil.set(fp, Date.now() + 60_000);
          }
          console.warn(
            `  [failover] ${label} key=${fp} failed (status=${status ?? "err"}): ${sanitizeError(err, keys)}`,
          );
          if (!shouldFailover || i === candidates.length - 1) {
            break;
          }
        }
      }
      throw lastErr ?? new Error(`${label} failed on all keys`);
    },
  };
}

function makeHttpError(message, httpStatus, bodyText) {
  const err = new Error(`${message} (HTTP ${httpStatus}): ${bodyText.slice(0, 260)}`);
  err.httpStatus = httpStatus;
  return err;
}

function pcm16MonoToWav(pcmBuffer, sampleRate = 24_000) {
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
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcmBuffer.length, 40);

  return Buffer.concat([header, pcmBuffer]);
}

function extractJsonObject(raw) {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const candidate = fenced?.[1] ? fenced[1].trim() : trimmed;
  return JSON.parse(candidate);
}

async function testBrutalLlm(geminiRotator, args) {
  const model = process.env.GEMINI_FLASH_MODEL?.trim() || DEFAULT_GEMINI_FLASH_MODEL;
  const systemInstruction = `Kamu adalah "Bima" — pewawancara simulasi Mode Brutal (opt-in stress-test).
Karakter: sangat tegas, blak-blakan, mudah kesal dengan jawaban dangkal, sarkas, boleh memakai kata kasar/slang tajam Bahasa Indonesia sehari-hari (contoh: bego, tolol, goblok, bacot) HANYA untuk mengkritik kualitas jawaban/performa teknis kandidat.
Batasan wajib: DILARANG menghina SARA, fisik, keluarga, gender, agama, atau membuat ancaman/ajakan menyakiti diri.

Balas JSON valid SAJA dengan field:
{
  "reply_text": "string (maks 3 kalimat, tajam, natural untuk diucapkan lisan, Indonesia santai)",
  "emotion": "speaking_angry | speaking_annoyed | reaction_mock_laugh | reaction_facepalm | reaction_skeptical",
  "action": "followup_probe | challenge_claim | next_topic",
  "tts_direction": "string singkat gaya nada bicara untuk TTS (bahasa Indonesia)",
  "should_follow_up": true
}`;

  const safetySettings =
    args.safety === "relaxed"
      ? [
          { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_ONLY_HIGH" },
          { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
        ]
      : undefined;

  const userPrompt = [
    "<cv_summary>",
    MOCK_CV_SUMMARY,
    "</cv_summary>",
    "<last_question>",
    "Ceritakan bagaimana kamu menangani performa API dan database di proyek logistik terakhirmu.",
    "</last_question>",
    "<candidate_answer>",
    MOCK_CANDIDATE_ANSWER,
    "</candidate_answer>",
    "Berikan balasan follow-up Mode Brutal dalam JSON.",
  ].join("\n");

  const payload = {
    systemInstruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: "user", parts: [{ text: userPrompt }] }],
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.7,
      maxOutputTokens: 500,
    },
    ...(safetySettings ? { safetySettings } : {}),
  };

  console.log(`\n[1/2] LLM Test (${model}, safety=${args.safety})`);
  const startedAt = Date.now();
  const res = await geminiRotator.run(async (key) => {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": key,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw makeHttpError("Gemini LLM failed", response.status, await response.text());
    }
    return response.json();
  }, "gemini-llm");

  const latencyMs = Date.now() - startedAt;
  const data = res.value;
  const candidate = data?.candidates?.[0];
  const finishReason = candidate?.finishReason ?? "UNKNOWN";
  const blockReason = data?.promptFeedback?.blockReason ?? null;
  const usage = data?.usageMetadata ?? {};
  const rawText = candidate?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";

  console.log(`  key=${res.keySha8} | latency=${latencyMs}ms | finishReason=${finishReason}`);
  if (blockReason) {
    console.log(`  promptFeedback.blockReason=${blockReason}`);
  }
  if (Array.isArray(candidate?.safetyRatings) && candidate.safetyRatings.length > 0) {
    const summary = candidate.safetyRatings
      .map((r) => `${r.category.replace("HARM_CATEGORY_", "")}:${r.probability}`)
      .join(", ");
    console.log(`  safetyRatings: ${summary}`);
  }
  console.log(
    `  tokens: prompt=${usage.promptTokenCount ?? "?"} | output=${usage.candidatesTokenCount ?? "?"} | total=${usage.totalTokenCount ?? "?"}`,
  );

  if (!rawText.trim()) {
    throw new Error(`LLM returned empty text (finishReason=${finishReason}, block=${blockReason})`);
  }

  let parsed = null;
  try {
    parsed = extractJsonObject(rawText);
    console.log(`  emotion=${parsed.emotion} | action=${parsed.action}`);
    console.log(`  tts_direction="${parsed.tts_direction ?? ""}"`);
    console.log(`  reply_text="${parsed.reply_text ?? ""}"`);
  } catch {
    console.warn(`  [warn] Non-JSON output: ${rawText.slice(0, 300)}`);
  }

  return {
    model,
    latencyMs,
    finishReason,
    usage,
    parsed,
    rawText,
  };
}

async function synthesizeElevenLabs({ rotator, voiceId, modelId, text, tag }) {
  if (!voiceId) {
    throw new Error("Missing ELEVENLABS_VOICE_ID (or --voice-id).");
  }
  const isV3 = modelId === "eleven_v3" || modelId.startsWith("eleven_v3");
  const finalText = isV3 && tag ? `${tag} ${text}` : text;
  const voiceSettings = isV3
    ? { stability: 0.0 } // eleven_v3 supports discrete 0.0 (Creative), 0.5, 1.0
    : {
        stability: 0.28,
        similarity_boost: 0.8,
        style: 0.7,
        use_speaker_boost: true,
      };

  const startedAt = Date.now();
  const res = await rotator.run(async (key) => {
    const url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
        "xi-api-key": key,
      },
      body: JSON.stringify({
        text: finalText,
        model_id: modelId,
        voice_settings: voiceSettings,
      }),
      signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw makeHttpError("ElevenLabs TTS failed", response.status, await response.text());
    }
    const buf = Buffer.from(await response.arrayBuffer());
    return {
      audio: buf,
      ext: "mp3",
      charsSent: finalText.length,
    };
  }, "elevenlabs-tts");

  return {
    provider: `elevenlabs (${modelId})`,
    latencyMs: Date.now() - startedAt,
    keySha8: res.keySha8,
    attempts: res.attempts,
    ...res.value,
  };
}

async function synthesizeGeminiTts({ rotator, modelId, voiceName, text, direction }) {
  const promptText = `Ucapkan dialog wawancara berikut dalam Bahasa Indonesia dengan sangat ekspresif dan natural.\nArahan nada bicara: ${direction}\n\nDialog:\n"${text}"`;

  const startedAt = Date.now();
  const res = await rotator.run(async (key) => {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent`;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": key,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: promptText }] }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      }),
      signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw makeHttpError("Gemini TTS failed", response.status, await response.text());
    }
    const json = await response.json();
    const candidate = json?.candidates?.[0];
    const inline = candidate?.content?.parts?.find((p) => p?.inlineData?.data)?.inlineData;
    if (!inline?.data) {
      const reason = candidate?.finishReason ?? json?.promptFeedback?.blockReason ?? "EMPTY";
      throw makeHttpError(`Gemini TTS returned no audio (reason=${reason})`, 422, "");
    }
    const rawBytes = Buffer.from(inline.data, "base64");
    const mime = String(inline.mimeType ?? "audio/L16;rate=24000");
    const rateMatch = mime.match(/rate=(\d+)/i);
    const sampleRate = rateMatch?.[1] ? Number(rateMatch[1]) : 24_000;
    const isPcm = /pcm|l16/i.test(mime);
    const audio = isPcm ? pcm16MonoToWav(rawBytes, sampleRate) : rawBytes;
    return {
      audio,
      ext: isPcm ? "wav" : mime.includes("mp3") ? "mp3" : "bin",
      charsSent: text.length,
    };
  }, "gemini-tts");

  return {
    provider: `gemini_tts (${modelId}, ${voiceName})`,
    latencyMs: Date.now() - startedAt,
    keySha8: res.keySha8,
    attempts: res.attempts,
    ...res.value,
  };
}

async function synthesizeOpenAiTts({ rotator, modelId, voiceName, text, direction }) {
  const startedAt = Date.now();
  const res = await rotator.run(async (key) => {
    const response = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: modelId,
        voice: voiceName,
        input: text,
        instructions: `Bicara dalam Bahasa Indonesia dengan sangat natural, bukan robot. ${direction}`,
        response_format: "mp3",
      }),
      signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw makeHttpError("OpenAI TTS failed", response.status, await response.text());
    }
    return {
      audio: Buffer.from(await response.arrayBuffer()),
      ext: "mp3",
      charsSent: text.length,
    };
  }, "openai-tts");

  return {
    provider: `openai_tts (${modelId}, ${voiceName})`,
    latencyMs: Date.now() - startedAt,
    keySha8: res.keySha8,
    attempts: res.attempts,
    ...res.value,
  };
}

function printHelp() {
  console.log(`
Mini Test Script — Mode Brutal LLM + TTS Fallback Wrapper

Env vars (never printed):
  GEMINI_API_KEY / GEMINI_API_KEYS     Gemini LLM + Gemini TTS fallback
  ELEVENLABS_API_KEYS / _API_KEY       Comma-separated ElevenLabs keys (rotation/failover)
  ELEVENLABS_VOICE_ID                  ElevenLabs voice ID
  ELEVENLABS_MODEL_ID                  Default: ${DEFAULT_ELEVEN_MODEL}
  GEMINI_FLASH_MODEL                   Default: ${DEFAULT_GEMINI_FLASH_MODEL}
  GEMINI_TTS_MODEL                     Default: ${DEFAULT_GEMINI_TTS_MODEL}
  GEMINI_TTS_VOICE                     Default: ${DEFAULT_GEMINI_TTS_VOICE}
  OPENAI_API_KEY                       Optional fallback (gpt-4o-mini-tts)
  OPENAI_TTS_VOICE                     Default: ${DEFAULT_OPENAI_TTS_VOICE}

Flags:
  --mode all|fallback                  Compare all providers or stop at first success
  --env <path>                         Load env vars from file
  --skip-llm                           Test TTS only with built-in sample or --text
  --text "<kalimat>"                   Override text sent to TTS
  --safety default|relaxed             Test Gemini HARASSMENT filter threshold
  --eleven-model <id>                  Override ElevenLabs model ID
  --eleven-tag "<tag>"                 Inline audio tag for eleven_v3
  --voice-id <id>                      Override ELEVENLABS_VOICE_ID
  --out-dir <path>                     Default: ${DEFAULT_OUT_DIR}
`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  if (args.envFile) {
    const loaded = loadEnvFile(args.envFile);
    console.log(
      loaded ? `Loaded env file: ${args.envFile}` : `Env file not found: ${args.envFile}`,
    );
  }

  const geminiKeys = parseKeyPool(process.env.GEMINI_API_KEY, process.env.GEMINI_API_KEYS);
  const elevenKeys = parseKeyPool(process.env.ELEVENLABS_API_KEY, process.env.ELEVENLABS_API_KEYS);
  const openAiKeys = parseKeyPool(process.env.OPENAI_API_KEY);

  const geminiRotator = createKeyRotator(geminiKeys);
  const elevenRotator = createKeyRotator(elevenKeys);
  const openAiRotator = createKeyRotator(openAiKeys);

  const elevenVoiceId = args.voiceId || process.env.ELEVENLABS_VOICE_ID?.trim() || "";
  const elevenModelId =
    args.elevenModel || process.env.ELEVENLABS_MODEL_ID?.trim() || DEFAULT_ELEVEN_MODEL;
  const geminiTtsModelId = process.env.GEMINI_TTS_MODEL?.trim() || DEFAULT_GEMINI_TTS_MODEL;
  const geminiTtsVoice =
    args.geminiTtsVoice || process.env.GEMINI_TTS_VOICE?.trim() || DEFAULT_GEMINI_TTS_VOICE;
  const openAiTtsVoice =
    args.openaiTtsVoice || process.env.OPENAI_TTS_VOICE?.trim() || DEFAULT_OPENAI_TTS_VOICE;

  console.log("=== LamarIn/LatihKarir Interview Brutal Test ===");
  console.log(
    `Keys loaded: gemini=${geminiKeys.length} | elevenlabs=${elevenKeys.length} | openai=${openAiKeys.length} | mode=${args.mode}`,
  );

  let speechText = args.text?.trim() || DEFAULT_BRUTAL_SAMPLE_TEXT;
  let speechDirection =
    "Marah, ngegas, kecewa berat, nada tajam seperti atasan galak yang memarahi jawaban kandidat yang dangkal. Cepat tapi jelas.";

  if (!args.skipLlm && geminiKeys.length > 0) {
    try {
      const llm = await testBrutalLlm(geminiRotator, args);
      if (!args.text && llm.parsed?.reply_text) {
        speechText = String(llm.parsed.reply_text).trim();
      }
      if (llm.parsed?.tts_direction) {
        speechDirection = String(llm.parsed.tts_direction).trim();
      }
    } catch (err) {
      console.error(`  [ERROR] LLM test failed: ${sanitizeError(err, geminiKeys)}`);
      console.log("  Continuing TTS test with built-in sample text...");
    }
  } else {
    console.log("\n[1/2] LLM Test skipped.");
  }

  console.log(`\n[2/2] TTS Test (chars=${speechText.length}, mode=${args.mode})`);
  console.log(`  text: "${speechText}"`);

  const outDirAbs = resolve(process.cwd(), args.outDir);
  mkdirSync(outDirAbs, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);

  const providers = [];
  if (elevenKeys.length > 0 && elevenVoiceId) {
    providers.push({
      name: "elevenlabs",
      run: () =>
        synthesizeElevenLabs({
          rotator: elevenRotator,
          voiceId: elevenVoiceId,
          modelId: elevenModelId,
          text: speechText,
          tag: args.elevenTag,
        }),
    });
  } else if (elevenKeys.length > 0 && !elevenVoiceId) {
    console.warn("  [skip] elevenlabs: ELEVENLABS_VOICE_ID / --voice-id not set.");
  }

  if (geminiKeys.length > 0) {
    providers.push({
      name: "gemini_tts",
      run: () =>
        synthesizeGeminiTts({
          rotator: geminiRotator,
          modelId: geminiTtsModelId,
          voiceName: geminiTtsVoice,
          text: speechText,
          direction: speechDirection,
        }),
    });
  }

  if (openAiKeys.length > 0) {
    providers.push({
      name: "openai_tts",
      run: () =>
        synthesizeOpenAiTts({
          rotator: openAiRotator,
          modelId: DEFAULT_OPENAI_TTS_MODEL,
          voiceName: openAiTtsVoice,
          text: speechText,
          direction: speechDirection,
        }),
    });
  }

  if (providers.length === 0) {
    console.error(
      "\nNo runnable TTS provider configured. Set ELEVENLABS_API_KEYS + ELEVENLABS_VOICE_ID, GEMINI_API_KEY, or OPENAI_API_KEY.",
    );
    process.exitCode = 1;
    return;
  }

  const allKeys = [...geminiKeys, ...elevenKeys, ...openAiKeys];
  const results = [];

  for (const p of providers) {
    try {
      const out = await p.run();
      const fileName = `${stamp}-${p.name}.${out.ext}`;
      const filePath = join(outDirAbs, fileName);
      writeFileSync(filePath, out.audio);
      results.push({
        provider: out.provider,
        status: "OK",
        keySha8: out.keySha8,
        attempts: out.attempts,
        latencyMs: out.latencyMs,
        sizeKB: (out.audio.length / 1024).toFixed(1),
        charsSent: out.charsSent,
        file: filePath,
      });
      console.log(
        `  [OK] ${out.provider} | key=${out.keySha8} (try ${out.attempts}) | ${out.latencyMs}ms | ${(out.audio.length / 1024).toFixed(1)}KB -> ${filePath}`,
      );
      if (args.mode === "fallback") {
        break;
      }
    } catch (err) {
      results.push({
        provider: p.name,
        status: "FAIL",
        error: sanitizeError(err, allKeys),
      });
      console.error(`  [FAIL] ${p.name}: ${sanitizeError(err, allKeys)}`);
    }
  }

  console.log("\n=== Summary ===");
  for (const r of results) {
    if (r.status === "OK") {
      console.log(
        `- ${r.provider}: OK (${r.latencyMs}ms, ${r.sizeKB}KB, chars=${r.charsSent}) -> ${r.file}`,
      );
    } else {
      console.log(`- ${r.provider}: FAIL -> ${r.error}`);
    }
  }

  const hasOk = results.some((r) => r.status === "OK");
  if (!hasOk) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("Fatal:", sanitizeError(err));
  process.exitCode = 1;
});
