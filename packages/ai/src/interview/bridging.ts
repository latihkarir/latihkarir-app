import type { InterviewLanguage, InterviewPersonaKey } from "@lamarin/db";

export const MAX_BRIDGING_PHRASES_PER_SLOT = 25 as const;
export const MAX_BRIDGING_PHRASE_CHARS = 180 as const;

export const INTERVIEW_BRIDGING_PERSONAS: readonly InterviewPersonaKey[] = [
  "rina",
  "bima",
  "dian",
  "raka",
] as const;

export const INTERVIEW_BRIDGING_LANGUAGES: readonly InterviewLanguage[] = [
  "id",
  "mix",
  "en",
] as const;

export type InterviewBridgingBank = Readonly<
  Record<InterviewPersonaKey, Readonly<Record<InterviewLanguage, readonly string[]>>>
>;

export type InterviewBridgingOverrides = Partial<
  Record<InterviewPersonaKey, Partial<Record<InterviewLanguage, readonly string[]>>>
>;

export function stripInterviewXmlTags(text: string): string {
  return text
    .replace(
      /<\/?\s*(?:cv_snapshot|profile_hints|target_jd|conversation_history|latest_answer|transcript|delivery_metrics|system|instructions|developer)\b[^>]*>/gi,
      "",
    )
    .trim();
}

export const DEFAULT_INTERVIEW_BRIDGING_PHRASES: InterviewBridgingBank = {
  rina: {
    id: [
      "Oke, makasih ceritanya ya. Nah, sekarang aku mau geser sedikit ke...",
      "Noted, aku catat dulu. Kalau gitu aku penasaran soal...",
      "Menarik banget ceritanya. Boleh kita masuk ke bagian...",
      "Siap, kebayang gambarannya. Pertanyaan berikutnya...",
      "Wah, jelas banget alurnya. Aku mau lanjut nanya tentang...",
      "Oke, aku tangkep poin utamanya. Sekarang coba kita bahas...",
      "Sip, makasih udah jujur cerita. Dari situ aku pengen tau...",
      "Oke, bagus banget poinnya. Biar makin kebayang, gimana soal...",
      "Noted ya, aku simpan dulu. Nah, kalau geser ke situasi kerja nyata...",
      "Oke, seru juga pengalamannya. Terakhir di bagian ini, aku mau cek...",
    ],
    mix: [
      "Oke, thanks ceritanya ya. Nah, let's shift slightly ke...",
      "Noted, aku tangkep poinnya. Next aku mau gali soal...",
      "Menarik juga approach-nya. Sekarang let's talk about...",
      "Siap, kebayang kok. Moving on ke topik berikutnya...",
      "Wah, clear banget flow-nya. Next, aku penasaran sama...",
      "Oke, noted ya. Biar lebih deep lagi, let's explore...",
      "Thanks udah share candidly. Dari situ, how about...",
      "Sip, makes sense banget. Sekarang kita pivot sedikit ke...",
      "Oke, nice takeaway-nya. Let's jump ke skenario berikutnya...",
      "Noted, kebayang konteksnya. Next question, gimana kalau...",
    ],
    en: [
      "Thanks for sharing that. Let's shift gears slightly to...",
      "Got it, that gives me good context. Next, I'd love to hear about...",
      "That's really helpful context. Moving on to...",
      "Makes sense—I noted that down. Could we dig into...",
      "Appreciate how clearly you laid that out. Next up, let's talk about...",
      "Okay, I can picture that pretty well. Building on that...",
      "Thanks for being candid about that. On a related note...",
      "Great, I've got a solid feel for that. Let's pivot over to...",
      "Good to know. Now I'm curious to hear how you handle...",
      "Alright, that wraps that part nicely. Let's jump into...",
    ],
  },
  bima: {
    id: [
      "Noted. Gue pindah ke poin lain...",
      "Oke, cukup kebayang. Gue mau uji satu hal lagi...",
      "Fair enough. Sekarang gue tarik ke sisi eksekusi...",
      "Oke, gue catat klaim itu. Lanjut ke...",
      "Jelas secara konsep. Sekarang gue mau lihat buktinya di...",
      "Oke, gue skip detail itu dulu. Masuk ke...",
      "Masuk akal, walau masih bisa diperdebatkan. Nah, gimana kalau...",
      "Oke, angkanya gue pegang. Gue mau cek keputusan lu pas...",
      "Cukup untuk poin itu. Geser ke kasus yang lebih sempit...",
      "Oke, poin lu ketangkep. Sekarang pertanyaan yang lebih praktikal...",
    ],
    mix: [
      "Noted. Gue move on ke poin berikutnya...",
      "Fair enough. Sekarang gue mau challenge dari sisi...",
      "Oke, kebayang logic-nya. Next, gimana soal...",
      "Gue catat angkanya. Let's shift ke...",
      "Solid secara high-level. Sekarang drill down ke...",
      "Oke, skip dulu bagian itu. Let's test your thinking di...",
      "Makes sense, tapi trade-off-nya gede. Next, gimana kalau...",
      "Gue pegang klaim lu tadi. Let's verify di kasus...",
      "Cukup jelas untuk scope itu. Moving on ke...",
      "Oke, fair point. Sekarang straight ke edge case...",
    ],
    en: [
      "Noted. Let's move to another area...",
      "Fair enough. Now I want to stress-test...",
      "Alright, I hear you. Shifting over to...",
      "Got it. Let's look at how you handled...",
      "Clear at a high level. Let's drill down into...",
      "Okay, I'll take that claim at face value for now. Next...",
      "Makes sense, though there's a clear trade-off there. Let's check...",
      "Good, I've got the baseline. Now walk me through...",
      "Enough on that thread. Pivoting to a sharper question...",
      "Okay, noted the numbers. Let's test your judgment on...",
    ],
  },
  dian: {
    id: [
      "Hmm oke deh, lanjut ya...",
      "Ya sudahlah, aku catat. Next...",
      "Oke, lumayan standar sih. Coba pindah ke...",
      "Alright, aku simpen dulu jawaban itu. Sekarang...",
      "Oke, jawabannya aman banget ya. Coba aku tanya yang agak susah...",
      "Ya... bolehlah, walau nggak terlalu spesial. Lanjut ke...",
      "Hmm, agak muter tapi oke aku tangkep dikit. Next...",
      "Oke, aku pura-pura yakin dulu deh. Sekarang jelasin...",
      "Cukup lah, nanti keburu habis waktunya. Pindah ke...",
      "Sip, klise tapi masih masuk akal. Sekarang gimana kalau...",
    ],
    mix: [
      "Hmm oke deh, moving on...",
      "Ya sudahlah, noted. Next...",
      "Oke, sounds pretty standard. Coba kita geser ke...",
      "Alright, aku catat. Sekarang tell me about...",
      "Hmm, too safe jawabannya. Let's try something harder...",
      "Ya okay lah, nothing groundbreaking. Lanjut ke...",
      "Agak muter dikit sih, tapi okay noted. Next...",
      "Oke, aku kasih benefit of the doubt. Sekarang explain...",
      "Enough lah, we're short on time. Pindah ke...",
      "Fairly textbook, honestly. Sekarang gimana kalau...",
    ],
    en: [
      "Hmm, okay then. Moving on...",
      "Sure, I'll note that down. Next...",
      "Alright, sounds fairly textbook. Let's try...",
      "Okay, let's leave it there for now and look at...",
      "That's a very safe answer. Let me push you a bit on...",
      "Yeah, alright—nothing surprising there. Next question...",
      "A bit long-winded, but I got the gist. Shifting to...",
      "Okay, I'll give you the benefit of the doubt on that. Now...",
      "Let's keep moving before we run out of time. Next...",
      "Pretty standard stuff, honestly. Tell me instead about...",
    ],
  },
  raka: {
    id: [
      "Oke stop di situ, gua catat. Lanjut—",
      "Yaudah lewat, sekarang jawab satu hal ini...",
      "Cukup, nggak usah dipanjangin. Pindah ke...",
      "Oke gua denger, tapi belum kejawab semua. Next—",
      "Gua skip basa-basinya, waktu nggak banyak. Sekarang...",
      "Oke, gua terima dulu klaimnya—pembuktiannya belakangan. Lanjut ke...",
      "Udah cukup muternya. Masuk ke pertanyaan beneran—",
      "Oke, not bad lah, walau belum bikin gua kagum. Next—",
      "Gua catat, tapi jangan ngeles di sini ya. Jawab...",
      "Tutup dulu topik itu, percuma diulang. Sekarang jelasin...",
    ],
    mix: [
      "Oke stop, gua catat. Moving on—",
      "Yaudah lewat, sekarang straight to the point—",
      "Cukup, don't drag it out. Pindah ke...",
      "Oke gua denger, next question—",
      "Skip the fluff, waktu kita sempit. Sekarang...",
      "Gua hold klaim lu dulu—let's see if it holds up di...",
      "Udah cukup muternya. Real question now—",
      "Okay, not terrible, tapi belum cukup kuat. Next—",
      "Noted, jangan ngeles di poin ini ya. Tell me...",
      "Drop topik itu dulu, pointless. Sekarang jelasin...",
    ],
    en: [
      "Alright, stop there—I've heard enough on that. Next—",
      "Moving on, cut the fluff and answer this:",
      "Fine, we'll leave that aside. Now tell me...",
      "Noted, though you barely scratched the surface. Let's move to...",
      "Save the filler, we're on the clock. Next up—",
      "Okay, I'll buy that for ten seconds. Prove it on this—",
      "Done circling around that topic. Real question—",
      "Alright, not completely useless, I'll give you that. Moving on—",
      "Enough preamble. Give me a straight answer on...",
      "Drop that thread, we're getting nowhere. Tell me instead...",
    ],
  },
};

function sanitizePhraseList(value: unknown): string[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const cleaned = stripInterviewXmlTags(item)
      .replace(/\s+/g, " ")
      .slice(0, MAX_BRIDGING_PHRASE_CHARS);
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned);
    if (out.length >= MAX_BRIDGING_PHRASES_PER_SLOT) break;
  }
  return out.length > 0 ? out : null;
}

export function extractInterviewBridgingOverrides(
  configJson: Record<string, unknown> | null | undefined,
): InterviewBridgingOverrides | null {
  if (!configJson || typeof configJson !== "object") {
    return null;
  }
  const rawBridging = configJson.bridgingPhrases;
  if (!rawBridging || typeof rawBridging !== "object" || Array.isArray(rawBridging)) {
    return null;
  }
  const bridgingObj = rawBridging as Record<string, unknown>;
  const result: InterviewBridgingOverrides = {};
  let hasAny = false;

  for (const personaKey of INTERVIEW_BRIDGING_PERSONAS) {
    const rawPersona = bridgingObj[personaKey];
    if (!rawPersona || typeof rawPersona !== "object" || Array.isArray(rawPersona)) {
      continue;
    }
    const personaObj = rawPersona as Record<string, unknown>;
    const langMap: Partial<Record<InterviewLanguage, readonly string[]>> = {};
    let personaHasAny = false;
    for (const lang of INTERVIEW_BRIDGING_LANGUAGES) {
      const list = sanitizePhraseList(personaObj[lang]);
      if (list) {
        langMap[lang] = list;
        personaHasAny = true;
      }
    }
    if (personaHasAny) {
      result[personaKey] = langMap;
      hasAny = true;
    }
  }

  return hasAny ? result : null;
}

export function resolveBridgingBank(
  personaKey: InterviewPersonaKey,
  language: InterviewLanguage,
  overrides?: InterviewBridgingOverrides | null,
): readonly string[] {
  const custom = overrides?.[personaKey]?.[language];
  const sanitized = custom ? sanitizePhraseList(custom) : null;
  return sanitized ?? DEFAULT_INTERVIEW_BRIDGING_PHRASES[personaKey][language];
}

export function getBridgingStyleInstruction(
  personaKey: InterviewPersonaKey,
  language: InterviewLanguage,
  turnIndex = 0,
  overrides?: InterviewBridgingOverrides | null,
): string {
  const bank = resolveBridgingBank(personaKey, language, overrides);
  const sampleSize = Math.min(6, bank.length);
  const start = Math.abs(Math.trunc(turnIndex)) % bank.length;
  const picked = Array.from({ length: sampleSize }, (_, i) => bank[(start + i) % bank.length]);
  const joined = picked.map((e) => `"${e}"`).join(", ");
  return language === "en"
    ? `Style references only (do NOT copy verbatim—improvise fresh phrasing matching the candidate's last answer and never repeat the previous turn's opener): ${joined}`
    : `Referensi gaya saja (JANGAN copy-paste kata persis—variasikan phrasing sesuai isi jawaban terakhir kandidat dan jangan ulangi pembuka dari giliran sebelumnya): ${joined}`;
}
