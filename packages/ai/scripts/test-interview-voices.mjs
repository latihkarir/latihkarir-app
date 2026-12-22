#!/usr/bin/env node
/**
 * Gemini TTS Voice Casting & Sentence-Splitting Latency Benchmark.
 *
 * Tests multiple prebuilt voices mapped to LatihKarir interview personas,
 * and measures latency difference between full-text synthesis vs
 * first-sentence-split parallel synthesis.
 *
 * Never prints raw API keys. Outputs playable WAV files to
 * `test-results/interview-voices/` (gitignored).
 */

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const DEFAULT_MODEL = "gemini-2.5-flash-preview-tts";
const DEFAULT_OUT_DIR = "test-results/interview-voices";
const DEFAULT_TIMEOUT_MS = 30_000;

const CASTING_SAMPLES = [
  {
    id: "profesional-kore",
    persona: "Profesional (Rina - HRD)",
    voice: "Kore",
    direction:
      "Ramah, hangat, profesional, santai seperti HRD muda Indonesia yang membuka panggilan video Zoom.",
    text: "Halo, selamat siang! Suaraku kedengeran jelas kan ya? Oh iya, sekarang lagi di rumah atau di luar? Gimana nih cuaca di sana?",
  },
  {
    id: "profesional-aoede",
    persona: "Profesional (Rina - Alt)",
    voice: "Aoede",
    direction: "Hangat, artikulatif, tenang, profesional seperti recruiter startup Indonesia.",
    text: "Halo, selamat siang! Suaraku kedengeran jelas kan ya? Oh iya, sekarang lagi di rumah atau di luar? Gimana nih cuaca di sana?",
  },
  {
    id: "kritis-charon",
    persona: "Kritis (Bima - Hiring Manager)",
    voice: "Charon",
    direction:
      "Serius, tenang, berwibawa, skeptis, nada agak rendah seperti engineering manager senior yang mengejar detail angka.",
    text: "Oke, saya lihat di CV kamu tulis Redis dan mikroservis. Coba jelaskan langsung: masalah bottleneck apa yang paling parah, dan turun berapa persen latency-nya setelah kamu sentuh?",
  },
  {
    id: "nyebelin-leda",
    persona: "Nyebelin (Dian - Pasif-Agresif)",
    voice: "Leda",
    direction:
      "Judes, bosan, sarkas, pasif-agresif, sedikit menghela napas seperti atasan yang nggak terkesan sama jawaban kandidat.",
    text: "Hmm... oke, jadi itu doang? Maksudnya, dua tahun kerja dan kontribusi paling besar yang bisa kamu ceritain cuma rapihin tampilan form? Serius?",
  },
  {
    id: "nyebelin-puck",
    persona: "Nyebelin (Alt - Cepat & Sarkas)",
    voice: "Puck",
    direction:
      "Sarkas, cepat, agak ketus dan meremehkan tapi terdengar santai seperti pewawancara menyebalkan.",
    text: "Waduh, panjang banget ceritanya tapi intinya nggak dapet. Boleh nggak langsung ke poinnya aja? Aku cuma punya waktu sepuluh menit nih.",
  },
  {
    id: "brutal-fenrir",
    persona: "Brutal (Stress-Test - Marah)",
    voice: "Fenrir",
    direction:
      "Sangat marah, ngegas, kecewa berat, emosi tinggi, tajam menekan tiap kata seperti bos galak yang memarahi jawaban dangkal.",
    text: "Anjing, jawaban lu goblok banget sumpah! Tolol, masa dua tahun ngoding cuma bilang lancar-lancar aja tanpa satu pun angka performa? Sebutin metriknya sekarang!",
  },
];

const SPLIT_BENCHMARK_TEXT =
  "Jawaban macam apa ini, tolol? 'Lumayan cepet' itu bukan metrik teknis, itu cuma bacot kosong! Sebutin angka pastinya: berapa RPS dan berapa milidetik latency query lu?";
const SPLIT_BENCHMARK_VOICE = "Fenrir";
const SPLIT_BENCHMARK_DIRECTION =
  "Marah, ngegas, kesal berat, nada tinggi tajam menekan kata-kata.";

function loadEnvFile(filePath) {
  if (!filePath || !existsSync(filePath)) return false;
  for (const rawLine of readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx <= 0) continue;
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

function parseKeys(...sources) {
  const seen = new Set();
  const out = [];
  for (const src of sources) {
    if (typeof src !== "string") continue;
    for (const part of src.split(/[,\r\n]+/)) {
      const t = part.trim();
      if (t && !seen.has(t)) {
        seen.add(t);
        out.push(t);
      }
    }
  }
  return out;
}

function fp(key) {
  return createHash("sha256").update(key).digest("hex").slice(0, 8);
}

function pcm16MonoToWav(pcmBuffer, sampleRate = 24_000) {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcmBuffer.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcmBuffer.length, 40);
  return Buffer.concat([header, pcmBuffer]);
}

function splitSentences(text) {
  const matches = text.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) ?? [text];
  return matches.map((s) => s.trim()).filter(Boolean);
}

async function synthGemini(key, { modelId, voiceName, text, direction }) {
  const promptText = `Ucapkan dialog wawancara berikut dalam Bahasa Indonesia dengan sangat ekspresif dan natural.\nArahan nada bicara: ${direction}\n\nDialog:\n"${text}"`;
  const startedAt = Date.now();
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent`,
    {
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
    },
  );
  if (!res.ok) {
    const body = (await res.text()).slice(0, 220);
    throw new Error(`HTTP ${res.status}: ${body}`);
  }
  const json = await res.json();
  const inline = json?.candidates?.[0]?.content?.parts?.find(
    (p) => p?.inlineData?.data,
  )?.inlineData;
  if (!inline?.data) {
    throw new Error(
      `No audio returned (finishReason=${json?.candidates?.[0]?.finishReason ?? "EMPTY"})`,
    );
  }
  const raw = Buffer.from(inline.data, "base64");
  const rateMatch = String(inline.mimeType ?? "").match(/rate=(\d+)/i);
  const sampleRate = rateMatch?.[1] ? Number(rateMatch[1]) : 24_000;
  return {
    pcm: raw,
    wav: pcm16MonoToWav(raw, sampleRate),
    latencyMs: Date.now() - startedAt,
    sampleRate,
    durationSec: Number((raw.length / (sampleRate * 2)).toFixed(2)),
    usage: json?.usageMetadata ?? {},
  };
}

async function main() {
  const envIdx = process.argv.indexOf("--env");
  const envFile = envIdx !== -1 ? process.argv[envIdx + 1] : ".env.production.local";
  if (envFile) {
    loadEnvFile(envFile);
  }

  const keys = parseKeys(process.env.GEMINI_API_KEY, process.env.GEMINI_API_KEYS);
  if (keys.length === 0) {
    console.error("Missing GEMINI_API_KEY(S).");
    process.exitCode = 1;
    return;
  }
  const modelId = process.env.GEMINI_TTS_MODEL?.trim() || DEFAULT_MODEL;
  const outDir = resolve(process.cwd(), DEFAULT_OUT_DIR);
  mkdirSync(outDir, { recursive: true });

  console.log(`=== Gemini TTS Casting & Latency Split Benchmark (${modelId}) ===`);
  console.log(`Keys loaded: ${keys.length} | Output: ${outDir}\n`);

  console.log("[1/2] Voice Casting (6 persona samples, parallel across key pool)...");
  const castingResults = await Promise.all(
    CASTING_SAMPLES.map(async (sample, idx) => {
      const key = keys[idx % keys.length];
      try {
        const res = await synthGemini(key, {
          modelId,
          voiceName: sample.voice,
          text: sample.text,
          direction: sample.direction,
        });
        const file = join(outDir, `cast-${sample.id}.wav`);
        writeFileSync(file, res.wav);
        return {
          ...sample,
          ok: true,
          keySha8: fp(key),
          latencyMs: res.latencyMs,
          durationSec: res.durationSec,
          file,
          sizeKB: (res.wav.length / 1024).toFixed(1),
        };
      } catch (err) {
        return {
          ...sample,
          ok: false,
          keySha8: fp(key),
          error: err instanceof Error ? err.message : String(err),
        };
      }
    }),
  );

  for (const r of castingResults) {
    if (r.ok) {
      console.log(
        `  [OK] ${r.persona} (${r.voice}) | ${r.latencyMs}ms | audio=${r.durationSec}s | ${r.sizeKB}KB | key=${r.keySha8}\n       ${r.file}`,
      );
    } else {
      console.log(`  [FAIL] ${r.persona} (${r.voice}) | key=${r.keySha8}: ${r.error}`);
    }
  }

  console.log("\n[2/2] Latency Benchmark: Full Paragraph vs Sentence-Split Parallel...");
  const sentences = splitSentences(SPLIT_BENCHMARK_TEXT);
  console.log(`  Split into ${sentences.length} sentences:`);
  for (const [i, s] of sentences.entries()) {
    console.log(`    [${i + 1}] (${s.length} chars) "${s}"`);
  }

  const tFullStart = Date.now();
  const fullPromise = synthGemini(keys[10 % keys.length], {
    modelId,
    voiceName: SPLIT_BENCHMARK_VOICE,
    text: SPLIT_BENCHMARK_TEXT,
    direction: SPLIT_BENCHMARK_DIRECTION,
  });

  const tSplitStart = Date.now();
  let firstChunkReadyMs = null;
  const splitPromises = sentences.map((sentence, idx) =>
    synthGemini(keys[(11 + idx) % keys.length], {
      modelId,
      voiceName: SPLIT_BENCHMARK_VOICE,
      text: sentence,
      direction: SPLIT_BENCHMARK_DIRECTION,
    }).then((res) => {
      if (idx === 0) {
        firstChunkReadyMs = Date.now() - tSplitStart;
      }
      return { idx, ...res };
    }),
  );

  const [fullRes, splitResList] = await Promise.all([fullPromise, Promise.all(splitPromises)]);
  const fullTotalMs = Date.now() - tFullStart;
  const splitTotalMs = Date.now() - tSplitStart;

  const fullFile = join(outDir, "bench-full.wav");
  writeFileSync(fullFile, fullRes.wav);

  const combinedPcm = Buffer.concat(splitResList.sort((a, b) => a.idx - b.idx).map((r) => r.pcm));
  const combinedWav = pcm16MonoToWav(combinedPcm, splitResList[0]?.sampleRate ?? 24_000);
  const splitFile = join(outDir, "bench-split-joined.wav");
  writeFileSync(splitFile, combinedWav);

  console.log(`\n  Full paragraph (1 call):`);
  console.log(
    `    TTFA (time-to-first-audio): ${fullTotalMs}ms | total: ${fullTotalMs}ms | audio: ${fullRes.durationSec}s`,
  );
  console.log(
    `    tokens: in=${fullRes.usage.promptTokenCount ?? "?"} out=${fullRes.usage.candidatesTokenCount ?? "?"}`,
  );
  console.log(`    file: ${fullFile}`);

  console.log(`\n  Sentence-split parallel (${sentences.length} calls):`);
  splitResList.forEach((r) => {
    console.log(`    chunk #${r.idx + 1}: ${r.latencyMs}ms | audio=${r.durationSec}s`);
  });
  console.log(
    `    TTFA (chunk #1 ready!): ${firstChunkReadyMs}ms | all done: ${splitTotalMs}ms | combined audio: ${(combinedPcm.length / (24_000 * 2)).toFixed(2)}s`,
  );
  console.log(`    file: ${splitFile}`);
  if (firstChunkReadyMs !== null && fullTotalMs > 0) {
    const savedMs = fullTotalMs - firstChunkReadyMs;
    const savedPct = Math.round((savedMs / fullTotalMs) * 100);
    console.log(`\n  >> Speedup to first audio: ${savedMs}ms faster (${savedPct}% lower wait!)`);
  }
}

main().catch((err) => {
  console.error("Fatal:", err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
