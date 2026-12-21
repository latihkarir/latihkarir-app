"use client";

import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Camera,
  CameraOff,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  HelpCircle,
  Keyboard,
  MessageSquare,
  Mic,
  MicOff,
  PhoneOff,
  RotateCcw,
  Send,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { buttonVariants } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";

type StageKey = "lobby" | "room" | "summary";
type PersonaKey = "hrd" | "manager" | "vp";
type LangKey = "id" | "en";
type RailTabKey = "chat" | "coach";

interface PersonaInfo {
  name: string;
  shortLabel: string;
  title: string;
  label: string;
  desc: string;
  avatarSrc: string;
}

interface QuestionItem {
  id: string;
  en: string;
  tips: readonly [string, string, string, string];
  sampleId: string;
  sampleEn: string;
}

interface TranscriptEntry {
  id: string;
  speaker: "ai" | "user";
  text: string;
  time: string;
}

const ROLE_PRESETS = [
  "UI/UX Designer",
  "Data Analyst",
  "Frontend Engineer",
  "Digital Marketing",
  "Product Manager",
] as const;

const PERSONA_INFO: Readonly<Record<PersonaKey, PersonaInfo>> = {
  hrd: {
    name: "Rina",
    shortLabel: "Rina · HRD",
    title: "AI HRD Recruiter",
    label: "Rina (AI HRD)",
    desc: "Fokus pada pengenalan diri, budaya kerja, dan alur cerita metode STAR.",
    avatarSrc: "/images/advisor-portrait.jpg",
  },
  manager: {
    name: "Bima",
    shortLabel: "Bima · Manager",
    title: "AI Hiring Manager",
    label: "Bima (Hiring Manager)",
    desc: "Fokus pada studi kasus proyek, pemecahan masalah, dan dampak metrik.",
    avatarSrc: "/images/user-avatar.jpg",
  },
  vp: {
    name: "Dian",
    shortLabel: "Dian · User Lead",
    title: "AI VP / User Lead",
    label: "Dian (User Lead)",
    desc: "Fokus pada pemikiran strategis, kolaborasi lintas tim, dan negosiasi gaji.",
    avatarSrc: "/images/advisor-portrait.jpg",
  },
};

const QUESTIONS_BY_PERSONA: Readonly<
  Record<PersonaKey, readonly [QuestionItem, ...QuestionItem[]]>
> = {
  hrd: [
    {
      id: "Halo, terima kasih sudah meluangkan waktu! Bisa ceritakan singkat latar belakangmu dan mengapa posisi {role} di perusahaan kami menarik perhatianmu?",
      en: "Hi, thanks for joining today! Could you briefly walk me through your background and what excites you about this {role} opportunity?",
      tips: [
        "S: Sebutkan fokus keahlian terkuatmu saat ini secara ringkas.",
        "T: Hubungkan pengalaman sebelumnya dengan kebutuhan tim {role}.",
        "A: Jelaskan 1 pencapaian kunci dalam 60 detik.",
        "R: Tutup dengan motivasi kontribusi yang ingin kamu bawa.",
      ],
      sampleId:
        "Saya memiliki pengalaman 2 tahun di bidang {role}, dengan fokus menyelesaikan masalah pengguna melalui riset terstruktur dan eksekusi cepat. Pada proyek terakhir, saya merapikan alur onboarding sehingga waktu penyelesaian tugas turun 32%. Saya tertarik melamar karena produk perusahaan ini menjangkau pengguna muda secara luas.",
      sampleEn:
        "I have over 2 years of hands-on experience as a {role}, focusing on measurable user outcomes. In my recent project, I streamlined our core onboarding workflow and cut drop-off rates by 28%. I am excited to bring that same execution discipline to your team.",
    },
    {
      id: "Ceritakan satu tantangan tersulit di proyek atau pekerjaan terakhirmu saat bekerja dalam tim. Bagaimana kamu menyelesaikannya?",
      en: "Tell me about a challenging team situation or tight deadline you faced recently, and how you resolved it.",
      tips: [
        "S: Jelaskan konteks konflik atau tenggat ketat secara netral.",
        "T: Tegaskan peran dan tanggung jawab spesifik kamu.",
        "A: Ceritakan langkah komunikasi dan solusi konkret yang kamu ambil.",
        "R: Sertakan hasil akhirnya agar HRD melihat kedewasaan kerja.",
      ],
      sampleId:
        "Saat fitur utama kami harus rilis dalam 5 hari dengan revisi mendadak, saya memfasilitasi sinkronisasi cepat antara tim produk dan engineer untuk memilah prioritas wajib rilis. Hasilnya seluruh fitur inti meluncur tepat waktu dengan tingkat kepuasan pengguna 4,7 dari 5.",
      sampleEn:
        "When our flagship release faced a sudden scope shift 5 days before launch, I coordinated a rapid triage session between product and engineering to lock core deliverables. We shipped on schedule with zero critical bugs.",
    },
    {
      id: "Apa kelemahan terbesar yang sedang kamu perbaiki dalam setahun terakhir, dan langkah nyata apa yang sudah kamu lakukan?",
      en: "What is one area of growth you have been actively working on this past year, and what steps have you taken?",
      tips: [
        "S: Pilih area pengembangan yang jujur namun tidak fatal bagi posisi {role}.",
        "T: Tunjukkan kesadaran diri atas dampaknya pada ritme kerja.",
        "A: Ceritakan sistem atau kebiasaan perbaikan yang sudah kamu jalankan.",
        "R: Tunjukkan bukti peningkatan kinerja dari kebiasaan baru tersebut.",
      ],
      sampleId:
        "Sebelumnya saya cenderung terlalu lama menyempurnakan detail kecil sebelum meminta masukan. Sekarang saya membiasakan membuat draf awal cepat dalam 24 jam lalu menguji asumsi ke rekan tim lebih awal, sehingga siklus revisi saya menjadi 40% lebih cepat.",
      sampleEn:
        "I used to spend too much time polishing details before sharing early drafts. Now I run quick 24-hour feedback checkpoints with peers, which has cut my revision cycle by nearly 40%.",
    },
    {
      id: "Jika bergabung sebagai {role}, hasil apa yang ingin kamu capai dalam 90 hari pertama?",
      en: "If selected for this {role} role, what would you prioritize achieving in your first 90 days?",
      tips: [
        "S: Bagi rencana menjadi fase belajar (hari 1–30) & kontribusi (hari 31–90).",
        "T: Tunjukkan kesiapan beradaptasi cepat dengan ritme kerja tim.",
        "A: Sebutkan 1 inisiatif kecil yang langsung memberi dampak nyata.",
        "R: Pastikan target realistis dan terukur.",
      ],
      sampleId:
        "Di 30 hari pertama saya akan mempelajari metrik produk dan alur tim yang sudah berjalan. Pada bulan kedua dan ketiga, saya menargetkan menyelesaikan minimal satu perbaikan alur prioritas berbasis data pengguna agar berdampak langsung pada retensi.",
      sampleEn:
        "In my first 30 days I will shadow stakeholders and audit current metrics. By day 90, I aim to deliver at least one high-impact workflow improvement backed by clear user data.",
    },
    {
      id: "Terakhir, apakah ada pertanyaan darimu mengenai budaya tim atau ekspektasi untuk posisi {role} ini?",
      en: "Finally, what questions do you have for us about the team culture or expectations for this {role} position?",
      tips: [
        'S: Jangan pernah menjawab "tidak ada pertanyaan".',
        "T: Tanyakan definisi sukses di kuartal pertama atau tantangan terbesar tim.",
        "A: Tunjukkan antusiasme dan pola pikir kolaboratif.",
        "R: Tinggalkan kesan kandidat yang siap bertumbuh jangka panjang.",
      ],
      sampleId:
        "Terima kasih atas kesempatannya. Boleh saya tahu seperti apa tolok ukur keberhasilan untuk {role} dalam 3 bulan pertama, serta tantangan terbesar yang sedang tim hadapi saat ini?",
      sampleEn:
        "Thank you! I would love to know what success looks like for this {role} in the first quarter and what key challenge the team is currently tackling.",
    },
  ],
  manager: [
    {
      id: "Sebagai {role}, ceritakan satu karya atau proyek terbaikmu dari awal masalah hingga dampak metriknya setelah dirilis.",
      en: "As a {role}, walk me through your strongest project from initial problem framing to measurable post-launch impact.",
      tips: [
        "S: Paparkan masalah bisnis atau pengguna yang ingin diselesaikan.",
        "T: Jelaskan kendala teknis, batasan waktu, atau sumber daya.",
        "A: Uraikan keputusan teknis/desain spesifik yang kamu buat.",
        "R: Akhiri dengan angka peningkatan (konversi, kecepatan, atau efisiensi).",
      ],
      sampleId:
        "Di proyek checkout sebelumnya, tingkat batal transaksi mencapai 42%. Saya memetakan bottleneck langkah pengisian formulir, menyederhanakannya dari 4 layar menjadi 2 langkah terpandu, dan berhasil menurunkan angka batal transaksi sebesar 19%.",
      sampleEn:
        "In my previous checkout revamp, abandonment hit 42%. I audited the funnel drop-off, reduced form friction from four steps to two guided screens, and cut abandonment by 19%.",
    },
    {
      id: "Bagaimana caramu memvalidasi keputusan kerja saat pendapat pemangku kepentingan berbeda dengan data lapangan?",
      en: "How do you handle situations where stakeholder opinions conflict with user or operational data?",
      tips: [
        "S: Ceritakan situasi perbedaan pendapat secara objektif.",
        "T: Fokus pada tujuan bersama: pertumbuhan produk.",
        "A: Jelaskan bagaimana kamu menyajikan bukti atau uji A/B berskala kecil.",
        "R: Tunjukkan kesepakatan tim yang tercapai berbasis fakta.",
      ],
      sampleId:
        "Saya mengajak pemangku kepentingan melihat rekaman perilaku pengguna dan mengusulkan eksperimen kecil selama 1 minggu agar keputusan berbasis bukti nyata, bukan asumsi semata.",
      sampleEn:
        "I bring stakeholders back to shared product metrics and propose a lightweight 1-week experiment so we let real evidence guide the decision.",
    },
    {
      id: "Alat atau alur kerja apa yang paling menentukan kualitas eksekusimu sebagai {role}?",
      en: "Which tools, frameworks, or workflows are most critical to your daily execution as a {role}?",
      tips: [
        "S: Sebutkan stack kerja nyata sesuai peran {role}.",
        "T: Jelaskan mengapa alur tersebut menjaga konsistensi tim.",
        "A: Berikan contoh pemakaian di kolaborasi lintas divisi.",
        "R: Hubungkan ke kecepatan serah-terima dan minimnya revisi.",
      ],
      sampleId:
        "Saya mengandalkan dokumentasi spesifikasi terstruktur, check-in singkat dua kali seminggu, dan checklist QA sebelum rilis agar seluruh tim bergerak selaras tanpa miskomunikasi.",
      sampleEn:
        "I rely on structured spec docs, rapid bi-weekly check-ins, and pre-release QA checklists to keep engineering, product, and design fully aligned.",
    },
    {
      id: "Pernahkah proyek yang kamu kerjakan gagal mencapai target? Apa evaluasi dan perbaikannya?",
      en: "Tell me about a time a project missed its target metric. What did you learn and change afterward?",
      tips: [
        "S: Akui proyek yang meleset secara jujur tanpa menyalahkan tim.",
        "T: Analisis akar penyebab secara sistematis.",
        "A: Tunjukkan iterasi perbaikan yang langsung kamu lakukan.",
        "R: Jelaskan hasil iterasi kedua atau standar baru yang tercipta.",
      ],
      sampleId:
        "Peluncuran kampanye fitur pertama kami hanya mencapai 60% target klik karena pesan utama kurang jelas. Saya meninjau ulang hasil heat-map, mengubah copy CTA agar lebih konkret, dan pada iterasi minggu berikutnya performa naik menembus 112% target.",
      sampleEn:
        "Our first launch missed click targets at 60% due to unclear messaging. After reviewing behavior heatmaps and tightening the CTA copy, our second iteration hit 112% of goal.",
    },
    {
      id: "Jika kamu memiliki sumber daya terbatas minggu depan untuk satu peningkatan cepat di peran {role}, apa yang akan kamu kerjakan?",
      en: "With limited resources next week, what is the first quick win you would pursue as our {role}?",
      tips: [
        "S: Tunjukkan kemampuan memilah prioritas (impact vs effort).",
        "T: Pilih perbaikan dengan dampak tinggi dan biaya rendah.",
        "A: Jelaskan langkah eksekusi dalam 5 hari kerja.",
        "R: Sebutkan metrik keberhasilan yang akan dipantau.",
      ],
      sampleId:
        "Saya akan mengaudit 3 alur dengan drop-off terbesar pengguna baru dan membereskan titik hambatan tercepat terlebih dahulu supaya pertumbuhan aktivasi langsung terasa dalam minggu pertama.",
      sampleEn:
        "I would audit the top 3 drop-off points in new-user activation and resolve the highest-leverage friction first for immediate measurable lift.",
    },
  ],
  vp: [
    {
      id: "Dalam konteks bisnis saat ini, bagaimana peran seorang {role} dapat mendorong pertumbuhan atau efisiensi perusahaan secara langsung?",
      en: "From a strategic standpoint, how can a {role} directly drive revenue growth or operational efficiency?",
      tips: [
        "S: Posisikan peran {role} sebagai penggerak nilai bisnis, bukan sekadar pelaksana tugas.",
        "T: Hubungkan ke retensi, biaya akuisisi, atau produktivitas tim.",
        "A: Berikan 1 kerangka kerja prioritas yang pernah kamu pakai.",
        "R: Kuatkan dengan contoh dampak finansial atau efisiensi waktu.",
      ],
      sampleId:
        "Sebagai {role}, kunci utamanya adalah menghubungkan setiap output harian dengan metrik bisnis seperti retensi pelanggan dan efisiensi waktu tim. Saat proses inti dipercepat 25%, kapasitas tim terbuka untuk inisiatif pertumbuhan baru.",
      sampleEn:
        "A strong {role} connects daily execution to core business metrics like retention and team velocity. Cutting repetitive cycle time by 25% frees capacity for high-margin growth initiatives.",
    },
    {
      id: "Ceritakan pengalamanmu memengaruhi keputusan manajemen senior atau lintas divisi tanpa otoritas langsung.",
      en: "Share an example of how you influenced senior stakeholders or cross-functional teams without direct authority.",
      tips: [
        "S: Jelaskan perbedaan prioritas antar divisi.",
        "T: Tunjukkan empati terhadap target masing-masing pihak.",
        "A: Gunakan simulasi dampak & ringkasan eksekutif 1 halaman.",
        "R: Soroti persetujuan yang didapat dan hasil kolaborasinya.",
      ],
      sampleId:
        "Saya menyusun ringkasan 1 halaman berisi skenario biaya, risiko, dan potensi ROI sehingga tim operasional dan komersial menyepakati jadwal peluncuran bersama.",
      sampleEn:
        "I prepared a crisp one-page trade-off brief covering cost, risk, and projected ROI, helping commercial and ops leads align on a single rollout plan.",
    },
    {
      id: "Bagaimana kamu tetap menjaga performa dan fokus ketika terjadi perubahan arah strategi perusahaan secara cepat?",
      en: "How do you keep your work focused and high-impact when company priorities pivot rapidly?",
      tips: [
        "S: Tunjukkan ketenangan dan adaptabilitas tinggi.",
        "T: Jelaskan cara memisahkan proyek yang harus dihentikan vs dilanjutkan.",
        "A: Terapkan komunikasi transparan ke tim terkait.",
        "R: Pastikan transisi berjalan mulus tanpa menurunkan kualitas.",
      ],
      sampleId:
        "Saya segera mengklarifikasi ulang tujuan utama dengan pimpinan, mendokumentasikan poin yang harus diparkir sementara, lalu menyelaraskan ulang jadwal tim agar energi langsung fokus ke prioritas baru.",
      sampleEn:
        "I align immediately with leadership on updated success criteria, pause non-essential tasks cleanly, and re-sequence milestones so execution stays sharp.",
    },
    {
      id: "Berapa ekspektasi kompensasi kamu untuk posisi {role} ini, dan faktor apa saja yang menjadi pertimbanganmu?",
      en: "What are your compensation expectations for this {role} role, and how did you arrive at that range?",
      tips: [
        "S: Sebutkan rentang realistis berbasis riset pasar + nilai tambahmu.",
        "T: Sertakan fleksibilitas terhadap paket total (bonus/tunjangan).",
        "A: Jaga nada profesional dan percaya diri.",
        "R: Kembalikan fokus pada kontribusi jangka panjang di perusahaan.",
      ],
      sampleId:
        "Berdasarkan riset pasar untuk peran {role} dan rekam jejak kontribusi saya, ekspektasi saya berada di kisaran kompetitif Rp 10–13 juta per bulan, namun saya terbuka berdiskusi menyesuaikan struktur paket total perusahaan.",
      sampleEn:
        "Based on market benchmarks for {role} and my track record, I am targeting a competitive range around IDR 10–13M monthly, while staying open to the full compensation package.",
    },
    {
      id: "Mengapa kamu yakin tahun ini adalah momentum terbaik bagimu untuk bergabung dan berkembang bersama kami?",
      en: "Why do you believe this is the right moment in your career to grow with our company?",
      tips: [
        "S: Tautkan fase ekspansi perusahaan dengan kesiapan keahlianmu.",
        "T: Tegaskan komitmen 2–3 tahun ke depan.",
        "A: Soroti keunikan kombinasi skill yang jarang dimiliki kandidat lain.",
        "R: Tutup dengan pernyataan kesiapan mulai berkontribusi cepat.",
      ],
      sampleId:
        "Kombinasi pengalaman eksekusi langsung dan pemahaman metrik bisnis yang saya bangun siap saya terapkan di fase pertumbuhan perusahaan ini, sehingga saya bisa memberi kontribusi nyata sejak kuartal pertama.",
      sampleEn:
        "My mix of hands-on execution and business metric ownership aligns closely with your current growth stage, enabling me to add meaningful impact from quarter one.",
    },
  ],
};

function formatPrompt(template: string, role: string): string {
  return template.replace(/\{role\}/g, role);
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m < 10 ? "0" : ""}${m}:${s < 10 ? "0" : ""}${s}`;
}

export function InterviewStudioClient() {
  const [stage, setStage] = useState<StageKey>("lobby");
  const [role, setRole] = useState("UI/UX Designer");
  const [customRole, setCustomRole] = useState("");
  const [persona, setPersona] = useState<PersonaKey>("hrd");
  const [lang, setLang] = useState<LangKey>("id");
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false);

  // Room state
  const [currentIdx, setCurrentIdx] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [isVoiceRecording, setIsVoiceRecording] = useState(false);
  const [railTab, setRailTab] = useState<RailTabKey>("chat");
  const [answerDraft, setAnswerDraft] = useState("");
  const [answers, setAnswers] = useState<string[]>([]);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);

  // Summary review deck
  const [reviewIdx, setReviewIdx] = useState(0);

  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const speakTimerRef = useRef<number | null>(null);
  const voiceTimerRef = useRef<number | null>(null);

  const effectiveRole = customRole.trim() || role;
  const personaInfo = PERSONA_INFO[persona];
  const questionBank = QUESTIONS_BY_PERSONA[persona];
  const activeQuestion = questionBank[currentIdx] ?? questionBank[0];

  // Room clock timer
  useEffect(() => {
    if (stage !== "room") {
      return;
    }
    const id = window.setInterval(() => {
      setSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [stage]);

  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      if (speakTimerRef.current) window.clearTimeout(speakTimerRef.current);
      if (voiceTimerRef.current) window.clearTimeout(voiceTimerRef.current);
    };
  }, []);

  // Auto-scroll transcript
  useEffect(() => {
    if (stage === "room" && railTab === "chat" && transcript.length > 0) {
      transcriptEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [transcript.length, stage, railTab]);

  function triggerAiSpeak() {
    setIsAiSpeaking(true);
    if (speakTimerRef.current) window.clearTimeout(speakTimerRef.current);
    speakTimerRef.current = window.setTimeout(() => {
      setIsAiSpeaking(false);
    }, 2400);
  }

  function startSession() {
    const firstQ = formatPrompt(
      lang === "en" ? questionBank[0].en : questionBank[0].id,
      effectiveRole,
    );
    setCurrentIdx(0);
    setSeconds(0);
    setAnswers([]);
    setAnswerDraft("");
    setRailTab("chat");
    setIsVoiceRecording(false);
    setTranscript([
      {
        id: "q-0",
        speaker: "ai",
        text: firstQ,
        time: "00:00",
      },
    ]);
    setStage("room");
    triggerAiSpeak();
  }

  function finishSession(finalAnswers?: string[]) {
    if (voiceTimerRef.current) window.clearTimeout(voiceTimerRef.current);
    setIsVoiceRecording(false);
    setIsAiSpeaking(false);
    if (finalAnswers) {
      setAnswers(finalAnswers);
    }
    setReviewIdx(0);
    setStage("summary");
  }

  function handleSendAnswer() {
    const trimmed = answerDraft.trim();
    if (!trimmed) {
      return;
    }
    if (voiceTimerRef.current) window.clearTimeout(voiceTimerRef.current);
    setIsVoiceRecording(false);

    const timeNow = formatTimer(seconds);
    const updatedAnswers = [...answers];
    updatedAnswers[currentIdx] = trimmed;
    setAnswers(updatedAnswers);
    setAnswerDraft("");

    const userMsg: TranscriptEntry = {
      id: `a-${currentIdx}-${Date.now()}`,
      speaker: "user",
      text: trimmed,
      time: timeNow,
    };

    const nextIdx = currentIdx + 1;
    const nextQuestion = questionBank[nextIdx];
    if (!nextQuestion) {
      setTranscript((prev) => [...prev, userMsg]);
      finishSession(updatedAnswers);
      return;
    }

    const nextQText = formatPrompt(
      lang === "en" ? nextQuestion.en : nextQuestion.id,
      effectiveRole,
    );
    setCurrentIdx(nextIdx);
    setTranscript((prev) => [
      ...prev,
      userMsg,
      {
        id: `q-${nextIdx}`,
        speaker: "ai",
        text: nextQText,
        time: timeNow,
      },
    ]);
    triggerAiSpeak();
  }

  function fillSampleStar() {
    const sample = formatPrompt(
      lang === "en" ? activeQuestion.sampleEn : activeQuestion.sampleId,
      effectiveRole,
    );
    setAnswerDraft(sample);
  }

  function toggleVoiceSim() {
    if (isVoiceRecording) {
      if (voiceTimerRef.current) window.clearTimeout(voiceTimerRef.current);
      setIsVoiceRecording(false);
      if (!answerDraft.trim()) {
        fillSampleStar();
      }
      return;
    }

    if (!micOn) {
      setMicOn(true);
    }
    setIsVoiceRecording(true);
    voiceTimerRef.current = window.setTimeout(() => {
      setIsVoiceRecording(false);
      fillSampleStar();
    }, 1800);
  }

  // Score calculation based on actual answers
  const evaluation = useMemo(() => {
    const answeredList = answers.filter((a) => a && a.trim().length > 0);
    const answeredCount = answeredList.length;
    if (answeredCount === 0) {
      return {
        hasScore: false,
        finalScore: 0,
        starScore: 0,
        clarityScore: 0,
        relScore: 0,
        verdictBadge: "Belum Dinilai",
        verdictSummary:
          "Kamu belum sempat menjawab pertanyaan di sesi ini. Coba jawab minimal 3–5 pertanyaan dengan pola STAR.",
        strengthText: "Kamu sudah mengenal format ruang simulasi dan tipe pertanyaan pewawancara.",
        improveText:
          "Gunakan tombol 'Isi Contoh STAR' atau 'Jawab via Suara' untuk melatih struktur cerita dengan angka dampak.",
      };
    }

    const avgLen = answeredList.reduce((sum, text) => sum + text.trim().length, 0) / answeredCount;
    const hasNumbersCount = answeredList.filter((t) => /\d+/.test(t)).length;
    const completionRatio = answeredCount / questionBank.length;

    const rawStar = 55 + (hasNumbersCount / answeredCount) * 20 + Math.min(20, avgLen / 10);
    const rawClarity = 58 + Math.min(26, avgLen / 9);
    const rawRel = 60 + (hasNumbersCount > 0 ? 14 : 0) + Math.min(18, avgLen / 12);
    const scale = 0.55 + 0.45 * completionRatio;

    const starScore = Math.min(96, Math.round(rawStar * scale));
    const clarityScore = Math.min(95, Math.round(rawClarity * scale));
    const relScore = Math.min(96, Math.round(rawRel * scale));
    const finalScore = Math.round((starScore + clarityScore + relScore) / 3);

    const verdictBadge =
      answeredCount >= 3 && finalScore >= 82
        ? "Siap Hadapi HRD"
        : answeredCount >= 2 && finalScore >= 65
          ? "Cukup Kuat"
          : "Perlu Latihan Tambahan";

    const verdictSummary =
      answeredCount < 3
        ? `Kamu baru menjawab ${answeredCount} dari ${questionBank.length} pertanyaan. Selesaikan minimal 3 pertanyaan agar evaluasi lebih representatif untuk posisi ${effectiveRole}.`
        : finalScore >= 82
          ? `Alur ceritamu untuk posisi ${effectiveRole} sudah terstruktur rapi dengan indikator dampak yang jelas.`
          : `Pondasi jawabanmu untuk posisi ${effectiveRole} sudah baik — pertajam angka hasil akhir agar lebih meyakinkan.`;

    const strengthText =
      hasNumbersCount > 0
        ? "Jawaban tersusun runtut dan sudah menyertakan angka dampak nyata yang memudahkan HRD menilai kontribusimu."
        : "Alur cerita mudah diikuti dan fokus langsung pada peran pribadimu di dalam tim.";

    const improveText =
      hasNumbersCount < answeredCount
        ? "Tambahkan metrik angka hasil akhir (%, waktu, atau volume kerja) di setiap jawaban agar dampakmu lebih terukur."
        : "Jaga durasi tiap jawaban di kisaran 60–90 detik dan siapkan 1 pertanyaan balik strategis di akhir sesi.";

    return {
      hasScore: true,
      finalScore,
      starScore,
      clarityScore,
      relScore,
      verdictBadge,
      verdictSummary,
      strengthText,
      improveText,
    };
  }, [answers, effectiveRole, questionBank.length]);

  const liveReadiness = useMemo(() => {
    const answered = answers.filter((a) => a && a.trim().length > 0).length;
    return Math.round((answered / questionBank.length) * 100);
  }, [answers, questionBank.length]);

  // =========================================================================
  // STAGE 1: CALM STUDIO LOBBY
  // =========================================================================
  if (stage === "lobby") {
    return (
      <section aria-label="Ruang Persiapan Wawancara" className="space-y-7">
        {/* Main Crimson Studio Hero */}
        <div className="bg-crimson-hero relative overflow-hidden rounded-[24px] p-5 text-white shadow-crimson sm:p-7 desktop:p-9">
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox="0 0 1440 600"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
          >
            <g stroke="rgba(255, 255, 255, 0.09)" strokeWidth="1" fill="none">
              <line x1="-120" y1="600" x2="480" y2="0" />
              <line x1="160" y1="600" x2="760" y2="0" />
              <line x1="440" y1="600" x2="1040" y2="0" />
              <circle cx="340" cy="300" r="145" />
              <circle cx="340" cy="300" r="235" />
            </g>
            <path d="M880 0L1440 0L1440 360L1060 600L680 600Z" fill="rgba(255, 255, 255, 0.045)" />
          </svg>

          <div className="relative grid grid-cols-1 items-center gap-6 desktop:grid-cols-12 desktop:gap-8">
            {/* Mobile Collapsible Preview Toggle */}
            <div className="tablet:hidden">
              <button
                type="button"
                onClick={() => setMobilePreviewOpen((prev) => !prev)}
                aria-expanded={mobilePreviewOpen}
                className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-[16px] border border-white/20 bg-obsidian/40 px-4 py-3 text-left backdrop-blur-sm"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {/* biome-ignore lint/performance/noImgElement: static local portrait */}
                  <img
                    src={personaInfo.avatarSrc}
                    alt={personaInfo.name}
                    className="h-9 w-9 shrink-0 rounded-full border border-white/30 object-cover object-top"
                  />
                  <div className="min-w-0">
                    <strong className="block truncate text-xs font-extrabold text-white">
                      Pratinjau Studio · {personaInfo.name} ({personaInfo.title})
                    </strong>
                    <span className="block text-[11px] text-white/75">
                      {camOn ? "Kamera aktif" : "Kamera mati"} ·{" "}
                      {micOn ? "Mikrofon aktif" : "Mikrofon mati"}
                    </span>
                  </div>
                </div>
                {mobilePreviewOpen ? (
                  <ChevronUp className="h-4 w-4 shrink-0 text-white" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-white" aria-hidden="true" />
                )}
              </button>
            </div>

            {/* Left: Calm Video Preview & Waiting Host */}
            <div
              className={cn(
                "desktop:col-span-6",
                mobilePreviewOpen ? "block" : "hidden tablet:block",
              )}
            >
              <div className="relative aspect-[16/11] w-full overflow-hidden rounded-[20px] border border-white/20 bg-obsidian shadow-elevated">
                {camOn ? (
                  // biome-ignore lint/performance/noImgElement: static local preview photo
                  <img
                    src="/images/genz-interview.jpg"
                    alt="Pratinjau kamera kandidat sebelum masuk ruang wawancara"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-obsidian-900 p-6 text-center">
                    <span className="flex h-16 w-16 items-center justify-center rounded-full border border-white/20 bg-obsidian-800 text-lg font-extrabold text-cream">
                      KM
                    </span>
                    <strong className="mt-3 text-sm font-extrabold text-white">
                      Kamera Dinonaktifkan
                    </strong>
                    <span className="mt-1 text-xs text-white/65">
                      Kamu tetap bisa berlatih dengan audio atau teks
                    </span>
                  </div>
                )}

                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-obsidian/70 via-transparent to-obsidian/40"
                  aria-hidden="true"
                />

                {/* Top Host Tile + Mic Signal */}
                <div className="absolute inset-x-3.5 top-3.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 rounded-full border border-white/20 bg-obsidian/75 py-1.5 pr-3.5 pl-1.5 backdrop-blur-md">
                    {/* biome-ignore lint/performance/noImgElement: static local portrait */}
                    <img
                      src={personaInfo.avatarSrc}
                      alt={`Avatar ${personaInfo.name}`}
                      className="h-8 w-8 rounded-full object-cover object-top"
                    />
                    <div className="leading-tight">
                      <strong className="block text-xs font-extrabold text-white">
                        {personaInfo.name}
                      </strong>
                      <span className="block text-[10px] text-white/75">{personaInfo.title}</span>
                    </div>
                    <span
                      className="h-2 w-2 rounded-full bg-match-bright"
                      title="Siap menemani latihan"
                      aria-hidden="true"
                    />
                  </div>

                  {/* Animated Mic Waveform */}
                  <span
                    role="img"
                    aria-label="Indikator sinyal mikrofon"
                    className={cn(
                      "flex h-8 items-center gap-1 rounded-full border border-white/20 bg-obsidian/75 px-3 backdrop-blur-md",
                      !micOn && "opacity-45",
                    )}
                  >
                    {[
                      { id: "m1", h: 10, d: 0 },
                      { id: "m2", h: 16, d: 120 },
                      { id: "m3", h: 12, d: 240 },
                      { id: "m4", h: 18, d: 360 },
                      { id: "m5", h: 10, d: 480 },
                    ].map((bar) => (
                      <span
                        key={bar.id}
                        className={cn(
                          "w-0.5 rounded-full bg-match-light transition-all",
                          micOn ? "animate-pulse" : "h-1.5 bg-white/40",
                        )}
                        style={{
                          height: micOn ? `${bar.h}px` : "5px",
                          animationDelay: `${bar.d}ms`,
                        }}
                      />
                    ))}
                  </span>
                </div>

                {/* Bottom Circle Media Controls */}
                <div className="absolute inset-x-0 bottom-3.5 flex items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setMicOn((v) => !v)}
                    aria-pressed={micOn}
                    aria-label={micOn ? "Matikan Mikrofon" : "Nyalakan Mikrofon"}
                    className={cn(
                      "flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border backdrop-blur-md transition-all",
                      micOn
                        ? "border-white/25 bg-obsidian/80 text-white hover:bg-obsidian"
                        : "border-crimson-border bg-crimson text-white",
                    )}
                  >
                    {micOn ? (
                      <Mic className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <MicOff className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setCamOn((v) => !v)}
                    aria-pressed={camOn}
                    aria-label={camOn ? "Matikan Kamera" : "Nyalakan Kamera"}
                    className={cn(
                      "flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border backdrop-blur-md transition-all",
                      camOn
                        ? "border-white/25 bg-obsidian/80 text-white hover:bg-obsidian"
                        : "border-crimson-border bg-crimson text-white",
                    )}
                  >
                    {camOn ? (
                      <Camera className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <CameraOff className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <p className="mt-2.5 text-center text-xs text-white/75">
                Kamera &amp; suara diproses lokal di browser, tidak direkam ke server.
              </p>
            </div>

            {/* Right: Zero-Friction Join Panel */}
            <div className="space-y-4 desktop:col-span-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/12 px-3 py-1 text-[11px] font-extrabold tracking-wide">
                  <span className="h-2 w-2 rounded-full bg-match-light" aria-hidden="true" />
                  <span>Pratinjau Interaktif · Gratis 0 Kredit</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-white/30 bg-obsidian/50 px-3 py-1 text-[11px] font-bold text-cream backdrop-blur-sm">
                  <Sparkles className="h-3 w-3 text-accent-gap-light" aria-hidden="true" />
                  <span>AI Live Segera Hadir</span>
                </span>
              </div>

              <div>
                <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl desktop:text-[36px] desktop:leading-[1.12]">
                  Latihan Wawancara Tanpa Deg-degan.
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-white/85">
                  Atur peran dan pewawancara dalam 10 detik, lalu mengobrol santai seolah panggilan
                  video sungguhan.
                </p>
              </div>

              {/* Target Role Selector */}
              <div>
                <span className="block text-xs font-extrabold tracking-wide text-white/85 uppercase">
                  Posisi Target
                </span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {ROLE_PRESETS.map((preset) => {
                    const isActive = !customRole.trim() && role === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setRole(preset);
                          setCustomRole("");
                        }}
                        className={cn(
                          "cursor-pointer rounded-full border px-3 py-1.5 text-xs font-bold transition-all",
                          isActive
                            ? "border-white bg-white text-crimson"
                            : "border-white/25 bg-white/10 text-white hover:bg-white/20",
                        )}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={customRole}
                  onChange={(e) => setCustomRole(e.target.value)}
                  placeholder="Atau ketik posisi lain..."
                  aria-label="Posisi target kustom"
                  className="mt-2.5 h-10 w-full rounded-[12px] border border-white/25 bg-obsidian/35 px-3.5 text-sm text-white placeholder:text-white/60 focus:border-white focus:outline-none"
                />
              </div>

              {/* Persona & Language */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold tracking-wide text-white/85 uppercase">
                    Pewawancara AI
                  </span>
                  <fieldset className="inline-flex rounded-full border border-white/25 bg-obsidian/35 p-0.5">
                    <legend className="sr-only">Pilih bahasa wawancara</legend>
                    {(["id", "en"] as const).map((code) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => setLang(code)}
                        className={cn(
                          "min-h-[32px] min-w-[36px] cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-extrabold uppercase transition-colors",
                          lang === code
                            ? "bg-white text-crimson"
                            : "text-white/80 hover:text-white",
                        )}
                      >
                        {code}
                      </button>
                    ))}
                  </fieldset>
                </div>

                <fieldset className="mt-2 grid grid-cols-3 gap-2">
                  <legend className="sr-only">Pilih pewawancara AI</legend>
                  {(["hrd", "manager", "vp"] as const).map((key) => {
                    const isActive = persona === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setPersona(key)}
                        className={cn(
                          "cursor-pointer rounded-[12px] border px-2.5 py-2 text-center text-xs font-bold transition-all",
                          isActive
                            ? "border-white bg-white text-crimson"
                            : "border-white/25 bg-white/10 text-white hover:bg-white/20",
                        )}
                      >
                        {PERSONA_INFO[key].shortLabel}
                      </button>
                    );
                  })}
                </fieldset>

                <p className="mt-2 text-xs text-white/80">{personaInfo.desc}</p>
              </div>

              {/* Join CTA */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={startSession}
                  className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-white px-6 text-sm font-extrabold text-crimson shadow-elevated transition-all hover:bg-cream active:scale-[0.99]"
                >
                  <span>Masuk Ruang Wawancara (Simulasi Gratis)</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <p className="mt-2 text-center text-[11px] text-white/75">
                  5 pertanyaan terstruktur · Simulasi lokal di browser (0 Kredit) — evaluasi suara
                  AI segera hadir
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Dynamic Question Topic Preview */}
        <article
          aria-label="Pratinjau topik pertanyaan sesi"
          className="rounded-[22px] border border-hairline bg-surface p-5 shadow-card sm:p-6"
        >
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <span className="text-[11px] font-extrabold tracking-[0.12em] text-crimson uppercase">
                Pratinjau Topik Sesi
              </span>
              <h2 className="mt-1 text-lg font-extrabold tracking-tight text-ink sm:text-xl">
                Contoh Pertanyaan untuk {effectiveRole} &middot; {personaInfo.label}
              </h2>
            </div>
            <span className="self-start rounded-full border border-hairline bg-canvas-alt px-3 py-1 text-xs font-semibold text-ink-secondary sm:self-center">
              Diperbarui otomatis sesuai pilihanmu
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3.5 tablet:grid-cols-3">
            {questionBank.slice(0, 3).map((q, idx) => (
              <div key={q.id} className="rounded-[16px] border border-hairline bg-canvas-alt p-4">
                <span className="tnum-strict inline-flex h-7 w-7 items-center justify-center rounded-full bg-crimson-soft text-xs font-extrabold text-crimson">
                  0{idx + 1}
                </span>
                <p className="mt-2.5 text-sm leading-relaxed font-medium text-ink">
                  {formatPrompt(lang === "en" ? q.en : q.id, effectiveRole)}
                </p>
              </div>
            ))}
          </div>
        </article>

        {/* 3-Pillar Psychological Safety Strip */}
        <section
          aria-label="Keunggulan latihan wawancara AI"
          className="grid grid-cols-1 gap-4 tablet:grid-cols-3"
        >
          <article className="rounded-[18px] border border-hairline bg-surface p-5 shadow-card">
            <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-crimson-soft text-crimson">
              <MessageSquare className="h-5 w-5" aria-hidden="true" />
            </span>
            <h3 className="mt-3.5 text-base font-extrabold text-ink">Percakapan 2 Arah Natural</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
              AI menyimak jawaban suara maupun ketikan dengan ritme seperti wawancara HRD atau User
              sungguhan.
            </p>
          </article>

          <article className="rounded-[18px] border border-hairline bg-surface p-5 shadow-card">
            <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-obsidian text-cream">
              <HelpCircle className="h-5 w-5" aria-hidden="true" />
            </span>
            <h3 className="mt-3.5 text-base font-extrabold text-ink">Bantuan STAR Saat Blank</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
              Jika bingung di tengah panggilan, buka tab Panduan STAR untuk melihat kerangka poin
              tanpa panik.
            </p>
          </article>

          <article className="rounded-[18px] border border-hairline bg-surface p-5 shadow-card">
            <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-match-soft text-match">
              <Activity className="h-5 w-5" aria-hidden="true" />
            </span>
            <h3 className="mt-3.5 text-base font-extrabold text-ink">Rapor &amp; Contoh Penguat</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
              Selesai sesi, langsung lihat skor kesiapan, sinyal angka atau dampak, dan contoh
              kalimat yang lebih tajam.
            </p>
          </article>
        </section>
      </section>
    );
  }

  // =========================================================================
  // STAGE 2: LIVE AI VIDEO INTERVIEW ROOM
  // =========================================================================
  if (stage === "room") {
    const currentQuestionText = formatPrompt(
      lang === "en" ? activeQuestion.en : activeQuestion.id,
      effectiveRole,
    );

    return (
      <section aria-label="Ruang Wawancara Video Live" className="space-y-4">
        {/* Top Live Status Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-hairline bg-surface px-4 py-3 shadow-card sm:px-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-crimson px-2.5 py-1 text-[11px] font-extrabold text-white">
              <span className="h-2 w-2 animate-pulse rounded-full bg-white" aria-hidden="true" />
              <span>LIVE</span>
            </span>
            <strong className="text-sm font-extrabold text-ink">
              {effectiveRole} · {personaInfo.label}
            </strong>
            <div className="flex items-center gap-1.5" aria-hidden="true">
              {questionBank.map((q, idx) => (
                <span
                  key={q.id}
                  className={cn(
                    idx < currentIdx
                      ? "w-2 bg-match"
                      : idx === currentIdx
                        ? "w-5 bg-crimson"
                        : "w-2 bg-border-strong",
                  )}
                />
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-full border border-hairline bg-canvas-alt px-3 py-1 text-xs font-bold text-ink-secondary">
              {isAiSpeaking
                ? "AI Sedang Bertanya"
                : isVoiceRecording
                  ? "Merekam Suara..."
                  : "Giliran Kamu Menjawab"}
            </span>
            <span className="rounded-full bg-obsidian px-3 py-1 text-xs font-extrabold text-white">
              {formatTimer(seconds)}
            </span>
            <button
              type="button"
              onClick={() => finishSession()}
              className="cursor-pointer rounded-full border border-danger-border bg-danger-soft px-3.5 py-1.5 text-xs font-extrabold text-danger transition-colors hover:bg-crimson hover:text-white"
            >
              Akhiri &amp; Nilai
            </button>
          </div>
        </div>

        {/* Main 12-Col Video + Copilot Workspace */}
        <div className="grid grid-cols-1 gap-4 desktop:grid-cols-12">
          {/* Left 7 Cols: Video Cinema + Floating Dock */}
          <div className="space-y-3 desktop:col-span-7">
            <div className="relative aspect-[16/11] w-full overflow-hidden rounded-[22px] bg-obsidian shadow-elevated">
              {/* biome-ignore lint/performance/noImgElement: static local interviewer portrait */}
              <img
                src={personaInfo.avatarSrc}
                alt={`Pewawancara ${personaInfo.name}`}
                className="h-full w-full object-cover object-top"
              />
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-obsidian/85 via-obsidian/15 to-obsidian/45"
                aria-hidden="true"
              />

              {/* Top-Left AI Plate & Equalizer */}
              <div className="absolute top-3.5 left-3.5 flex items-center gap-2.5 rounded-full border border-white/20 bg-obsidian/75 py-1.5 pr-4 pl-3 text-white backdrop-blur-md">
                <div className="flex h-5 items-center gap-0.5" aria-hidden="true">
                  {[
                    { id: "e1", h: 8, d: 0 },
                    { id: "e2", h: 15, d: 90 },
                    { id: "e3", h: 11, d: 180 },
                    { id: "e4", h: 18, d: 270 },
                    { id: "e5", h: 12, d: 360 },
                    { id: "e6", h: 16, d: 450 },
                    { id: "e7", h: 9, d: 540 },
                  ].map((bar) => (
                    <span
                      key={bar.id}
                      className={cn(
                        "w-0.5 rounded-full transition-all",
                        isAiSpeaking ? "animate-pulse bg-crimson-bright" : "bg-white/40",
                      )}
                      style={{
                        height: isAiSpeaking ? `${bar.h}px` : "5px",
                        animationDelay: `${bar.d}ms`,
                      }}
                    />
                  ))}
                </div>
                <div className="leading-tight">
                  <strong className="block text-xs font-extrabold">
                    {personaInfo.name} · {personaInfo.title}
                  </strong>
                  <span className="block text-[10px] text-white/75">
                    {isAiSpeaking ? "Sedang berbicara..." : "Menyimak jawabanmu"}
                  </span>
                </div>
              </div>

              {/* Top-Right Candidate Self-View PiP */}
              <div className="absolute top-3.5 right-3.5 hidden w-28 overflow-hidden rounded-[14px] border border-white/25 bg-obsidian-900 shadow-elevated sm:block sm:w-36">
                <div className="relative aspect-[4/3]">
                  {camOn ? (
                    // biome-ignore lint/performance/noImgElement: static local self-view photo
                    <img
                      src="/images/genz-interview.jpg"
                      alt="Kamera kamu"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-obsidian-800 text-xs font-extrabold text-cream">
                      KM
                    </div>
                  )}
                  <div className="absolute bottom-1.5 left-1.5 flex items-center gap-1 rounded-full bg-obsidian/80 px-2 py-0.5 text-[10px] font-bold text-white">
                    <span
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        micOn ? "bg-match-bright" : "bg-crimson-bright",
                      )}
                    />
                    <span>Kamu</span>
                  </div>
                </div>
              </div>

              {/* Bottom Live Subtitle Glass Card (Overlay on sm+, stacked below on mobile so face stays clear) */}
              <div className="absolute inset-x-3.5 bottom-3.5 hidden rounded-[16px] border border-white/20 bg-obsidian/80 p-4 text-white backdrop-blur-md sm:block">
                <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold tracking-wider uppercase">
                  <span className="text-primary-mint">
                    Pertanyaan <span className="tnum-strict">{currentIdx + 1}</span> /{" "}
                    <span className="tnum-strict">{questionBank.length}</span>
                  </span>
                  <span className="rounded bg-white/15 px-1.5 py-0.5 text-white uppercase">
                    {lang}
                  </span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed font-medium text-white">
                  {currentQuestionText}
                </p>
              </div>
            </div>

            {/* Mobile-Only Subtitle Card Below Video */}
            <div className="rounded-[16px] border border-hairline bg-obsidian p-3.5 text-white shadow-card sm:hidden">
              <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold tracking-wider uppercase">
                <span className="text-primary-mint">
                  Pertanyaan <span className="tnum-strict">{currentIdx + 1}</span> /{" "}
                  <span className="tnum-strict">{questionBank.length}</span>
                </span>
                <span className="rounded bg-white/15 px-1.5 py-0.5 text-white uppercase">
                  {lang}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed font-medium text-white">
                {currentQuestionText}
              </p>
            </div>

            {/* Studio Control Dock */}
            <div
              role="toolbar"
              aria-label="Kontrol panggilan video"
              className="flex flex-wrap items-center justify-center gap-2 rounded-[18px] border border-hairline bg-surface p-2.5 shadow-card sm:gap-2.5"
            >
              <button
                type="button"
                onClick={() => setMicOn((v) => !v)}
                aria-pressed={micOn}
                className={cn(
                  "inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-colors",
                  micOn
                    ? "border-hairline bg-canvas-alt text-ink hover:bg-mist"
                    : "border-danger-border bg-danger-soft text-danger",
                )}
              >
                {micOn ? (
                  <Mic className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <MicOff className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{micOn ? "Mikrofon" : "Mati"}</span>
              </button>

              <button
                type="button"
                onClick={() => setCamOn((v) => !v)}
                aria-pressed={camOn}
                className={cn(
                  "inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-colors",
                  camOn
                    ? "border-hairline bg-canvas-alt text-ink hover:bg-mist"
                    : "border-danger-border bg-danger-soft text-danger",
                )}
              >
                {camOn ? (
                  <Camera className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <CameraOff className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{camOn ? "Kamera" : "Mati"}</span>
              </button>

              <button
                type="button"
                onClick={toggleVoiceSim}
                className={cn(
                  "inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-4 text-xs font-extrabold text-white shadow-crimson transition-all",
                  isVoiceRecording
                    ? "animate-pulse bg-obsidian"
                    : "bg-crimson hover:bg-crimson-bright",
                )}
              >
                <Mic className="h-4 w-4" aria-hidden="true" />
                <span>{isVoiceRecording ? "Selesai Bicara..." : "Jawab via Suara"}</span>
              </button>

              <button
                type="button"
                onClick={triggerAiSpeak}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-hairline bg-canvas-alt px-3.5 text-xs font-bold text-ink transition-colors hover:bg-mist"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Ulangi AI</span>
              </button>

              <button
                type="button"
                onClick={() => finishSession()}
                aria-label="Akhiri panggilan wawancara"
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-danger text-white transition-colors hover:bg-crimson-dark"
              >
                <PhoneOff className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Right 5 Cols: Live Copilot Rail */}
          <aside
            aria-label="Transkrip dan Panduan STAR"
            className="flex flex-col overflow-hidden rounded-[22px] border border-hairline bg-surface shadow-card desktop:col-span-5"
          >
            <div
              className="grid grid-cols-2 border-b border-hairline bg-canvas-alt p-1.5"
              role="tablist"
            >
              <button
                type="button"
                role="tab"
                aria-selected={railTab === "chat"}
                onClick={() => setRailTab("chat")}
                className={cn(
                  "cursor-pointer rounded-[12px] py-2 text-xs font-extrabold transition-all",
                  railTab === "chat"
                    ? "bg-surface text-ink shadow-card"
                    : "text-ink-secondary hover:text-ink",
                )}
              >
                Percakapan
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={railTab === "coach"}
                onClick={() => setRailTab("coach")}
                className={cn(
                  "cursor-pointer rounded-[12px] py-2 text-xs font-extrabold transition-all",
                  railTab === "coach"
                    ? "bg-surface text-crimson shadow-card"
                    : "text-ink-secondary hover:text-ink",
                )}
              >
                Panduan STAR
              </button>
            </div>

            {railTab === "chat" ? (
              <div className="flex flex-1 flex-col justify-between p-4">
                <div
                  aria-live="polite"
                  className="max-h-[300px] space-y-3 overflow-y-auto pr-1 desktop:max-h-[340px]"
                >
                  {transcript.map((entry) => (
                    <div
                      key={entry.id}
                      className={cn(
                        "rounded-[14px] p-3 text-xs leading-relaxed",
                        entry.speaker === "ai"
                          ? "border border-hairline bg-canvas-alt text-ink"
                          : "ml-6 bg-obsidian text-white",
                      )}
                    >
                      <div className="mb-1 flex items-center justify-between gap-2 text-[10px] font-extrabold opacity-75">
                        <span>{entry.speaker === "ai" ? personaInfo.name : "Kamu"}</span>
                        <span>{entry.time}</span>
                      </div>
                      <p>{entry.text}</p>
                    </div>
                  ))}
                  <div ref={transcriptEndRef} />
                </div>

                {/* Answer Composer */}
                <div className="mt-4 border-t border-hairline pt-3">
                  <textarea
                    rows={3}
                    value={answerDraft}
                    onChange={(e) => setAnswerDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                        e.preventDefault();
                        handleSendAnswer();
                      }
                    }}
                    placeholder="Ketik jawabanmu di sini atau klik 'Jawab via Suara' di bawah layar video..."
                    aria-label="Jawaban wawancara kamu"
                    className="w-full rounded-[12px] border border-input-border bg-surface-input p-3 text-xs leading-relaxed text-ink placeholder:text-ink-muted focus:border-crimson focus:bg-surface focus:outline-none"
                  />
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={fillSampleStar}
                      className="cursor-pointer rounded-full border border-hairline bg-canvas-alt px-3 py-1.5 text-xs font-bold text-ink-secondary transition-colors hover:border-crimson-border hover:bg-crimson-soft hover:text-crimson"
                    >
                      Isi Contoh STAR
                    </button>
                    <button
                      type="button"
                      onClick={handleSendAnswer}
                      disabled={!answerDraft.trim()}
                      className={buttonVariants({ variant: "primary", size: "sm" })}
                    >
                      <span>Kirim Jawaban</span>
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4 p-4">
                <div className="rounded-[14px] border border-hairline bg-canvas-alt p-4">
                  <div className="flex items-center justify-between text-xs font-extrabold">
                    <span className="text-ink-secondary">Kesiapan Jawaban Sesi</span>
                    <strong className="tnum-strict text-crimson">{liveReadiness}%</strong>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface">
                    <div
                      className="h-full rounded-full bg-crimson transition-all"
                      style={{ width: `${liveReadiness}%` }}
                    />
                  </div>
                  <p className="mt-2 text-[11px] text-ink-muted">
                    Skor naik saat jawaban memuat Situasi, Aksi nyata, dan Hasil terukur.
                  </p>
                </div>

                <div>
                  <span className="text-[11px] font-extrabold tracking-[0.12em] text-crimson uppercase">
                    Ceklis STAR Untuk Pertanyaan Ini
                  </span>
                  <div className="mt-2.5 space-y-2">
                    {activeQuestion.tips.map((tip) => (
                      <div
                        key={tip}
                        className="rounded-[12px] border border-hairline bg-surface p-3 text-xs leading-relaxed text-ink-secondary"
                      >
                        {formatPrompt(tip, effectiveRole)}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </aside>
        </div>

        {/* Live Session Cues Strip */}
        <section
          aria-label="Tips cepat selama simulasi"
          className="grid grid-cols-1 gap-3.5 tablet:grid-cols-3"
        >
          <div className="rounded-[16px] border border-hairline bg-surface p-4 shadow-card">
            <div className="flex items-center justify-between gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-crimson-soft text-crimson">
                <Eye className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="rounded-full bg-canvas-alt px-2.5 py-0.5 text-[11px] font-bold text-ink-secondary">
                60–90 dtk
              </span>
            </div>
            <strong className="mt-2.5 block text-sm font-extrabold text-ink">
              Kontak Mata &amp; Tempo
            </strong>
            <p className="mt-1 text-xs text-ink-secondary">
              Tatap arah lensa kamera dan jaga jawaban tetap ringkas serta terarah.
            </p>
          </div>

          <div className="rounded-[16px] border border-hairline bg-surface p-4 shadow-card">
            <div className="flex items-center justify-between gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-obsidian text-cream">
                <Keyboard className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="rounded-full bg-canvas-alt px-2.5 py-0.5 text-[11px] font-bold text-ink-secondary">
                Ctrl + Enter
              </span>
            </div>
            <strong className="mt-2.5 block text-sm font-extrabold text-ink">
              Kirim Jawaban Instan
            </strong>
            <p className="mt-1 text-xs text-ink-secondary">
              Gunakan pintasan papan ketik di kolom percakapan agar ritme obrolan tetap lancar.
            </p>
          </div>

          <div className="rounded-[16px] border border-hairline bg-surface p-4 shadow-card">
            <div className="flex items-center justify-between gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-match-soft text-match">
                <BookOpen className="h-4 w-4" aria-hidden="true" />
              </span>
              <button
                type="button"
                onClick={() => setRailTab("coach")}
                className="cursor-pointer text-xs font-extrabold text-crimson hover:underline"
              >
                Buka STAR &rarr;
              </button>
            </div>
            <strong className="mt-2.5 block text-sm font-extrabold text-ink">
              Bantuan Saat Blank
            </strong>
            <p className="mt-1 text-xs text-ink-secondary">
              Buka tab Panduan STAR di panel kanan kapan saja untuk melihat kerangka poin jawaban.
            </p>
          </div>
        </section>
      </section>
    );
  }

  // =========================================================================
  // STAGE 3: POST-INTERVIEW EDITORIAL DEBRIEF
  // =========================================================================
  const dashOffset = Math.round(314 - (314 * evaluation.finalScore) / 100);
  const answeredCount = answers.filter((a) => a && a.trim().length > 0).length;
  const reviewItem = questionBank[reviewIdx] ?? questionBank[0];
  const reviewUserAnswer = answers[reviewIdx]?.trim() || null;

  return (
    <section aria-label="Hasil Evaluasi Wawancara" className="space-y-6">
      <div className="grid grid-cols-1 gap-6 desktop:grid-cols-12">
        {/* Left 5 Cols: Obsidian Score Gauge & Verdict */}
        <div className="bg-obsidian-surface flex flex-col justify-between rounded-[22px] p-6 text-white shadow-elevated sm:p-7 desktop:col-span-5">
          <div>
            <span className="text-[11px] font-extrabold tracking-[0.12em] text-primary-mint uppercase">
              Evaluasi Selesai · AI Interview Coach
            </span>

            <div className="mt-5 flex flex-col items-start gap-5 sm:flex-row sm:items-center">
              <div
                className="relative h-[120px] w-[120px] shrink-0"
                role="img"
                aria-label="Skor kesiapan wawancara"
              >
                <svg
                  viewBox="0 0 120 120"
                  width="120"
                  height="120"
                  className="-rotate-90"
                  aria-hidden="true"
                >
                  <circle
                    cx="60"
                    cy="60"
                    r="50"
                    fill="none"
                    stroke="rgba(255,255,255,0.14)"
                    strokeWidth="10"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r="50"
                    fill="none"
                    stroke="#e70000"
                    strokeWidth="10"
                    strokeDasharray="314"
                    strokeDashoffset={dashOffset}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <strong className="tnum-strict text-3xl font-extrabold text-white">
                    {evaluation.hasScore ? evaluation.finalScore : "—"}
                  </strong>
                  <span className="text-[11px] text-white/65">
                    {evaluation.hasScore ? "/ 100" : "belum dinilai"}
                  </span>
                </div>
              </div>

              <div>
                <span
                  className={cn(
                    "inline-flex rounded-full border px-3 py-1 text-xs font-extrabold",
                    evaluation.hasScore
                      ? "border-match-border/40 bg-match/20 text-match-light"
                      : "border-white/20 bg-white/10 text-white/85",
                  )}
                >
                  {evaluation.verdictBadge}
                </span>
                <h1 className="mt-2.5 text-xl font-extrabold tracking-tight text-white">
                  Evaluasi Sesi: {effectiveRole}
                </h1>
                <p className="mt-1.5 text-xs leading-relaxed text-white/75">
                  {evaluation.verdictSummary}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-2 border-t border-white/12 pt-4 text-xs">
            <span className="rounded-full border border-white/15 bg-white/8 px-3 py-1 text-white/85">
              Durasi: <strong className="text-white">{formatTimer(seconds)}</strong>
            </span>
            <span className="rounded-full border border-white/15 bg-white/8 px-3 py-1 text-white/85">
              Dijawab:{" "}
              <strong className="tnum-strict text-white">
                {answeredCount} / {questionBank.length}
              </strong>
            </span>
            <span className="rounded-full border border-white/15 bg-white/8 px-3 py-1 text-white/85">
              Persona: <strong className="text-white">{personaInfo.name}</strong>
            </span>
          </div>
        </div>

        {/* Right 7 Cols: Actionable Insights & Pillars */}
        <div className="flex flex-col justify-between rounded-[22px] border border-hairline bg-surface p-6 shadow-card sm:p-7 desktop:col-span-7">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold tracking-tight text-ink sm:text-xl">
                Ringkasan Kekuatan &amp; Fokus Perbaikan
              </h2>
              <span className="shrink-0 whitespace-nowrap rounded-full border border-hairline bg-canvas-alt px-3 py-1 text-xs font-bold text-ink-secondary">
                Analisis STAR
              </span>
            </div>

            <div className="mt-5 space-y-3.5">
              {[
                { label: "Struktur STAR (Situasi, Aksi, Hasil)", val: evaluation.starScore },
                { label: "Kejelasan Komunikasi", val: evaluation.clarityScore },
                { label: "Relevansi terhadap Posisi Target", val: evaluation.relScore },
              ].map((m) => (
                <div key={m.label}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-ink-secondary">{m.label}</span>
                    <strong className="tnum-strict font-extrabold text-ink">
                      {evaluation.hasScore ? `${m.val}%` : "—"}
                    </strong>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-canvas-alt">
                    <div
                      className="h-full rounded-full bg-crimson"
                      style={{ width: `${evaluation.hasScore ? m.val : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <article className="rounded-[14px] border border-match-border bg-match-soft p-4">
                <div className="flex items-center gap-2 text-xs font-extrabold text-match uppercase">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Sudah Bagus</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                  {evaluation.strengthText}
                </p>
              </article>

              <article className="rounded-[14px] border border-accent-gap-border bg-accent-gap-soft p-4">
                <div className="flex items-center gap-2 text-xs font-extrabold text-accent-gap uppercase">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  <span>Fokus Tingkatkan</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                  {evaluation.improveText}
                </p>
              </article>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-hairline pt-5">
            <button
              type="button"
              onClick={() => setStage("lobby")}
              className={buttonVariants({ variant: "primary", size: "md" })}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Latihan Ulang</span>
            </button>
            <Link href="/tracker" className={buttonVariants({ variant: "secondary", size: "md" })}>
              Buka Pelacak Lamaran
            </Link>
            <Link href="/cv" className={buttonVariants({ variant: "secondary", size: "md" })}>
              <span>Cek CV AI</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      {/* Interactive Question Review Deck */}
      <article className="rounded-[22px] border border-hairline bg-surface p-5 shadow-card sm:p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-ink">
              Bedah Jawaban per Pertanyaan
            </h2>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Pilih nomor pertanyaan untuk membandingkan jawabanmu dengan saran penguat dari AI
              Coach.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setReviewIdx((i) => Math.max(0, i - 1))}
              disabled={reviewIdx === 0}
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sebelumnya</span>
            </button>
            <button
              type="button"
              onClick={() => setReviewIdx((i) => Math.min(questionBank.length - 1, i + 1))}
              disabled={reviewIdx === questionBank.length - 1}
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              <span>Berikutnya</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2" role="tablist">
          {questionBank.map((q, idx) => {
            const active = idx === reviewIdx;
            const hasAns = Boolean(answers[idx]?.trim());
            return (
              <button
                key={q.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setReviewIdx(idx)}
                className={cn(
                  "cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition-all",
                  active
                    ? "border-obsidian bg-obsidian text-white"
                    : hasAns
                      ? "border-match-border bg-match-soft text-match"
                      : "border-hairline bg-canvas-alt text-ink-secondary hover:text-ink",
                )}
              >
                Pertanyaan {idx + 1}
              </button>
            );
          })}
        </div>

        <div className="mt-4 space-y-4 rounded-[16px] border border-hairline bg-canvas-alt p-4 sm:p-5">
          <div>
            <span className="text-[11px] font-extrabold tracking-wide text-crimson uppercase">
              Pertanyaan {reviewIdx + 1}
            </span>
            <p className="mt-1 text-sm font-bold text-ink">
              {formatPrompt(lang === "en" ? reviewItem.en : reviewItem.id, effectiveRole)}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3.5 tablet:grid-cols-2">
            <div className="rounded-[14px] border border-hairline bg-surface p-4">
              <span className="text-[11px] font-extrabold text-ink-muted uppercase">Jawabanmu</span>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                {reviewUserAnswer ?? "Pertanyaan ini belum sempat dijawab pada sesi tadi."}
              </p>
            </div>
            <div className="rounded-[14px] border border-crimson-border bg-crimson-soft p-4">
              <span className="text-[11px] font-extrabold text-crimson uppercase">
                Contoh Penguat STAR
              </span>
              <p className="mt-1.5 text-xs leading-relaxed text-ink">
                &ldquo;
                {formatPrompt(
                  lang === "en" ? reviewItem.sampleEn : reviewItem.sampleId,
                  effectiveRole,
                )}
                &rdquo;
              </p>
            </div>
          </div>
        </div>
      </article>

      {/* Post-Simulation Career Action Plan */}
      <div className="grid grid-cols-1 gap-4 tablet:grid-cols-3">
        {[
          {
            num: "01",
            title: "Rapikan Poin Pencapaian di CV",
            desc: "Pastikan angka dampak yang baru kamu latih juga tertulis jelas dan terukur di dokumen CV-mu.",
            cta: "Buka AI CV Review",
            href: "/cv",
          },
          {
            num: "02",
            title: "Catat Jadwal di Pelacak Lamaran",
            desc: "Pindahkan lamaranmu ke tahap Wawancara dan simpan catatan pertanyaan penting untuk hari-H.",
            cta: "Buka Pelacak Lamaran",
            href: "/tracker",
          },
          {
            num: "03",
            title: "Pelajari Pola Jawaban HRD",
            desc: "Cek strategi negosiasi gaji dan teknik menjawab pertanyaan menjebak sebelum panggilan asli.",
            cta: "Lihat Panduan HRD",
            href: "/how-it-works#simulasi-wawancara",
          },
        ].map((card) => (
          <article
            key={card.num}
            className="flex flex-col justify-between rounded-[18px] border border-hairline bg-surface p-5 shadow-card"
          >
            <div>
              <span className="tnum-strict inline-flex h-8 w-8 items-center justify-center rounded-full bg-crimson-soft text-xs font-extrabold text-crimson">
                {card.num}
              </span>
              <h3 className="mt-3 text-base font-extrabold text-ink">{card.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">{card.desc}</p>
            </div>
            <Link
              href={card.href}
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-extrabold text-crimson hover:text-crimson-dark"
            >
              <span>{card.cta}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}
