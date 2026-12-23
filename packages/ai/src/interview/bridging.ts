import type { InterviewLanguage, InterviewPersonaKey } from "@lamarin/db";

export const MAX_BRIDGING_PHRASES_PER_SLOT = 40 as const;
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
      "Oh gitu, oke aku ngerti konteksnya. Lanjut dikit ya...",
      "Makasih udah jelasin dengan rapi. Nah, dari sisi tim gimana...",
      "Keren juga pengalamanmu di situ. Sekarang aku mau tanya yang agak beda...",
      "Oke, masuk akal banget. Kalau boleh tahu lebih lanjut...",
      "Aha, kebayang tantangannya. Nah, berikutnya aku pengen gali...",
      "Oke, makasih insight-nya. Aku pindah ke topik selanjutnya ya...",
      "Sip, aku sudah catat poin pentingnya. Sekarang coba ceritain...",
      "Oke, itu clear banget. Boleh kita bahas sedikit tentang...",
      "Wah, lumayan menantang ya kondisinya. Kalau begitu gimana soal...",
      "Oke, terima kasih udah terbuka. Selanjutnya aku penasaran...",
      "Baik, cukup jelas untuk bagian itu. Mari kita lanjut ke...",
      "Oke, aku suka cara kamu ngejelasinnya. Geser sedikit ya ke...",
      "Noted, menarik juga pertimbangannya. Sekarang aku mau tanya...",
      "Siap, aku ikutin ceritanya kok. Berikutnya, bisa ceritain...",
      "Oke, kita simpen dulu cerita itu. Poin selanjutnya yang mau aku cek...",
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
      "Oh I see, kebayang tantangannya. Lanjut ya ke...",
      "Thanks udah breakdown dengan rapi. Dari sisi collaboration gimana...",
      "Solid banget pengalamannya. Sekarang let's move slightly ke...",
      "Got it, relatable banget sih. Next aku pengen denger soal...",
      "Aha, tough situation juga ya. Building on that, gimana...",
      "Oke, appreciate the honesty. Kita geser ke topik lain ya...",
      "Sip, aku udah note key points-nya. Now tell me about...",
      "Clear banget, no doubt. Boleh kita zoom in sedikit ke...",
      "Wah, interesting learning-nya. Selanjutnya let's check...",
      "Oke, thanks for walking me through that. Sekarang...",
      "Baik, that covers it nicely. Let's continue ke...",
      "Oke, aku suka structure ceritamu. Pivot dikit ke...",
      "Noted, good perspective juga. Next aku penasaran...",
      "Siap, I follow completely. Sekarang coba share soal...",
      "Oke, we'll park that first. Topik berikutnya yang mau aku cek...",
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
      "I see what you mean. Let's look at another angle...",
      "Thanks for walking me through that. How about when...",
      "That sounds like a great learning moment. Next, tell me about...",
      "Okay, I'm following you completely. Let's move forward to...",
      "Appreciate the honesty there. Shifting focus slightly to...",
      "Got the main takeaway—thank you. Let's switch over to...",
      "Nice, that paints a clear picture. For the next question...",
      "Totally makes sense. I'd love to explore one more thing...",
      "Okay, we've got that covered. Let's turn to...",
      "Really thoughtful answer. Next, I'm wondering about...",
      "Fair enough, I noted the key points. Let's talk about...",
      "Glad you mentioned that. Zooming out a little...",
      "Sounds like quite the challenge. Moving right along to...",
      "Okay, thanks for the detail. One more area I'd like to touch on...",
      "Great—we'll park that for now. Next up is...",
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
      "Oke, logikanya nyambung. Sekarang gue tantang asumsinya...",
      "Cukup clear. Gue mau geser ke risiko dan kegagalan...",
      "Sip, konteksnya masuk. Gimana kalau situasinya dibalik...",
      "Noted, itu dari sisi teori. Sekarang realita di lapangannya...",
      "Oke, gue denger versi lu. Coba pindah ke sisi prioritas...",
      "Gue simpan poin itu dulu. Lanjut ke pertanyaan teknisnya...",
      "Lumayan solid, walau belum bulletproof. Geser ke...",
      "Oke, cukup di bagian itu. Sekarang bahas dampak langsungnya...",
      "Gue nggak bakal berlama-lama di sini. Pindah ke...",
      "Oke, itu satu perspektif. Gue mau lihat cara lu mikir waktu...",
      "Boleh lah, kebayang trade-off-nya. Next...",
      "Oke, gue tarik kesimpulan singkat dulu—terus lanjut ke...",
      "Poin lu masuk. Sekarang coba jawab skenario tekanan ini...",
      "Oke, clear soal scope-nya. Pertanyaan berikutnya...",
      "Kita park dulu soal itu. Gue mau tau pendekatan lu soal...",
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
      "Logic-nya nyambung, tapi let's pressure-test...",
      "Oke clear. Sekarang pivot ke failure mode dan risk...",
      "Sip, I get the context. Now flip the constraint...",
      "Noted, itu ideal case-nya. Di production real-nya gimana...",
      "Oke, gue denger argument lu. Next, soal prioritization...",
      "Park dulu poin itu. Let's go deeper ke...",
      "Decent baseline, walau belum bulletproof. Moving to...",
      "Enough on that. Sekarang langsung ke business impact...",
      "Nggak usah berlama-lama di situ. Next topic...",
      "One perspective—okay. Gue mau test judgment lu waktu...",
      "Fair enough, trade-off-nya kebayang. Next...",
      "Oke, gue lock assumption itu. Sekarang lanjut ke...",
      "Got the gist. Sekarang real-world constraint...",
      "Oke, scope-nya clear. Pertanyaan tajam berikutnya...",
      "Let's park that thread. Gue penasaran approach lu buat...",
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
      "The logic holds—let's see if it survives real constraints...",
      "Clear enough. Now let's talk failure modes and risk...",
      "Fair context. Let's flip the scenario around...",
      "That's the happy path. What happens in reality when...",
      "I hear your reasoning. Moving over to prioritization...",
      "Let's park that for a second and go straight to...",
      "Decent framing, though still untested. Next...",
      "We've spent enough time there. Shifting to measurable impact...",
      "Let's keep the pace tight. Moving on to...",
      "Okay, that's one angle. I want to see how you think when...",
      "Reasonable trade-off. Next question...",
      "Got the assumption locked in. Let's push forward to...",
      "Understood. Now here's a concrete constraint...",
      "Scope is clear. Moving to a harder test...",
      "Let's leave that topic there and look at...",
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
      "Oke, nggak bikin kaget sih, tapi lanjut aja...",
      "Yah, gitu doang ya ternyata. Oke pindah ke...",
      "Noted, kedengeran kayak artikel LinkedIn sih, tapi lanjut...",
      "Hmm ya udah deh, aku nggak mau debat panjang. Next...",
      "Oke, lumayan panjang ya penjelasannya. Intinya geser ke...",
      "Sip, jawaban textbook lain lagi. Sekarang coba jawab...",
      "Oke aku skip dulu yang itu, daripada muter terus...",
      "Ya sudah lah ya, minimal ada usahanya. Lanjut ke...",
      "Hmm, agak kurang nampol sih. Coba kita tes yang lain...",
      "Oke, anggap aja aku percaya dulu. Berikutnya...",
      "Cukup jelas—atau ya cukup aman lah. Sekarang...",
      "Oke, next aja deh sebelum aku bosen duluan...",
      "Noted, semoga di kerjaan asli nggak selambat ini ya. Lanjut...",
      "Oke, kita lewatin dulu. Coba jawab satu ini...",
      "Ya udah, cukup dulu buat itu. Sekarang giliran...",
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
      "Not exactly shocking, tapi ya udah lanjut...",
      "Oh... okay, just that? Moving right along ke...",
      "Sounds like a LinkedIn post, tapi fine. Next...",
      "Hmm, I won't push it too hard. Sekarang pindah ke...",
      "Long answer buat poin pendek ya. Next question...",
      "Another safe answer nih. Coba prove it di...",
      "Skip dulu bagian itu daripada muter-muter. Next...",
      "Well, at least you tried. Lanjut ke...",
      "Agak underwhelming sih. Let's test something else...",
      "Okay, I'll pretend I'm convinced for now. Next...",
      "Very corporate-safe jawabannya. Sekarang...",
      "Next aja deh before I zone out. Tell me about...",
      "Noted—hopefully eksekusinya lebih cepet dari ceritanya. Next...",
      "Let's skip ahead. Coba jawab satu ini...",
      "Fine, we'll leave that there. Sekarang giliran...",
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
      "Didn't exactly blow me away, but okay. Moving on...",
      "Right... is that really it? Alright, next...",
      "Sounds like something straight off LinkedIn, but fine. Next...",
      "Okay, I'm not going to argue that all day. Shifting to...",
      "Lots of words for a pretty small point. Let's move to...",
      "Another nicely rehearsed answer. Try this one instead...",
      "Let's skip past that before we go in circles...",
      "Well, points for confidence, I suppose. Next...",
      "A little underwhelming, honestly. Let's try another angle...",
      "Sure, I'll pretend I buy that for now. Next question...",
      "Very polished, very safe. Now give me something real on...",
      "Let's move along before I lose track. Tell me about...",
      "Noted—hopefully you work faster than you summarize. Next...",
      "Let's gloss over that for now. Quick question...",
      "Fine, enough of that one. Moving over to...",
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
      "Udah, jangan diulang-ulang. Pindah langsung ke...",
      "Oke, gua tahan dulu komentar gua. Jawab ini—",
      "Berisik banget tapi tipis isinya. Next question—",
      "Fine, gua anggap kelar dulu yang tadi. Sekarang...",
      "Nggak usah sok halus, langsung aja jawab soal...",
      "Gua nggak punya seharian buat denger curhat lu. Pindah ke...",
      "Oke, ada dikit isinya lah—tapi belum cukup. Lanjut—",
      "Stop muter-muter, gua butuh fakta. Sekarang—",
      "Yaudah, itu nanti kelihatan di hasil akhir. Next—",
      "Cukup, lu udah ngomong banyak tapi poinnya dikit. Pindah ke...",
      "Gua catat dulu bualannya—eh, klaimnya. Sekarang jelasin...",
      "Oke lewat! Jangan buang napas di topik itu lagi. Next—",
      "Lumayan daripada tadi, walau masih lemah. Sekarang uji...",
      "Gua potong aja ya, kepanjangan. Pertanyaan berikutnya—",
      "Udah cukup alasan. Kasih gua jawaban beneran soal...",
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
      "Udah, stop repeating yourself. Moving straight ke...",
      "Gua tahan dulu komen gua. Answer this—",
      "Lots of noise, thin substance. Next question—",
      "Fine, anggap done dulu yang tadi. Sekarang...",
      "No sugarcoating, langsung jawab soal...",
      "Gua nggak punya all day buat denger excuse. Pindah ke...",
      "Oke ada dikit dagingnya, tapi masih kurang. Next—",
      "Stop spinning, gua butuh real facts. Sekarang—",
      "Whatever, nanti kelihatan juga di debrief. Next—",
      "Enough, banyak ngomong dikit bukti. Pindah ke...",
      "Gua note klaim lu dulu. Let's see how you handle...",
      "Lewat! Jangan waste breath di situ lagi. Next—",
      "Marginally better dari tadi, masih lemah. Now...",
      "Gua cut aja, terlalu panjang. Next question—",
      "Enough excuses. Give me a straight answer soal...",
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
      "Stop repeating yourself. Let's jump straight to...",
      "I'm holding my judgment for now. Answer this—",
      "Lots of noise, barely any substance. Next question—",
      "Fine, consider that closed for now. Next—",
      "Don't dress it up—just give me the truth on...",
      "I don't have all day for a bedtime story. Moving on to...",
      "Okay, a tiny bit of substance there—still not enough. Next—",
      "Quit dodging and give me hard facts. Now—",
      "Whatever, it'll show up in your score anyway. Next—",
      "Enough talking around it. Show me what you actually did on...",
      "Noted the big claims. Let's see if you can survive this one—",
      "Moving right past that. Don't waste another breath on it—",
      "Marginally better than before, still weak. Now explain...",
      "Cutting you off there—way too long. Next question—",
      "Done with excuses. Give me a real answer on...",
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

export const INTERVIEW_STT_PROVIDER_MODES = ["web_speech", "deepgram"] as const;
export type InterviewSttProviderMode = (typeof INTERVIEW_STT_PROVIDER_MODES)[number];
export const DEFAULT_INTERVIEW_STT_PROVIDER: InterviewSttProviderMode = "web_speech";

export function extractInterviewSttProvider(
  configJson: Record<string, unknown> | null | undefined,
): InterviewSttProviderMode {
  if (!configJson || typeof configJson !== "object") {
    return DEFAULT_INTERVIEW_STT_PROVIDER;
  }
  return configJson.sttProvider === "deepgram" ? "deepgram" : "web_speech";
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
