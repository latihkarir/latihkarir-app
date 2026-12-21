import { CREDIT_MISSIONS } from "@lamarin/db";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Coins,
  FileSearch,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { InterviewQaGuide } from "@/components/info/InterviewQaGuide";
import { buttonVariants } from "@/components/ui/Button";
import { resolveEffectiveAiCreditCosts } from "@/lib/ai/runtime-config";
import { PORTAL_COUNT } from "@/lib/catalog/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Panduan Karier, Cara Kerja AI & Strategi HRD — Latih Karir",
  description: `Pelajari alur 3 tahap AI CV Review, formula transparan kecocokan lowongan 45 / 35 / 20, contekan jawaban HRD, dan radar anti loker palsu di Latih Karir.`,
  alternates: { canonical: "/how-it-works" },
  openGraph: {
    title: "Panduan Karier, Cara Kerja AI & Strategi HRD — Latih Karir",
    description:
      "Bekal lengkap pencari kerja: transparansi skor CV 45 / 35 / 20, contekan jawaban wawancara HRD, dan panduan keamanan melamar kerja.",
    url: "/how-it-works",
  },
  twitter: {
    card: "summary_large_image",
    title: "Panduan Karier & Cara Kerja AI — Latih Karir",
    description:
      "Pahami alur seleksi HRD, skor kecocokan 45/35/20, dan contekan jawaban wawancara siap pakai di Latih Karir.",
  },
};

const TOC_ITEMS = [
  {
    num: "01",
    title: "Transparansi AI & Skor CV",
    desc: "Cara baca PDF Canva & pembobotan 45 / 35 / 20",
    time: "2 mnt",
    href: "#cara-kerja",
  },
  {
    num: "02",
    title: "Contekan Jawaban HRD",
    desc: "Formula 1 menit + contoh kalimat siap salin",
    time: "3 mnt",
    href: "#simulasi-wawancara",
  },
  {
    num: "03",
    title: "Strategi & Anti Loker Palsu",
    desc: "3 kebiasaan melamar cerdas & ceklis keamanan",
    time: "2 mnt",
    href: "#strategi-karier",
  },
] as const;

const CV_REVIEW_STAGES = [
  {
    num: "Tahap 01",
    title: "Ekstraksi Teks PDF & Canva",
    description:
      "Unggah CV PDF dari Word, Google Docs, ataupun ekspor desain Canva hingga 3 MB — sistem membaca struktur teks secara rapi.",
    icon: FileSearch,
  },
  {
    num: "Tahap 02",
    title: "Pemetaan Profil Terstruktur",
    description:
      "Identitas kontak, pendidikan, riwayat organisasi, pengalaman, serta keahlian inti langsung dikelompokkan per bagian.",
    icon: UserCheck,
  },
  {
    num: "Tahap 03",
    title: "Skor Kesiapan & Saran Nyata",
    description:
      "Nilai 4 pilar HRD keluar lengkap dengan saran perbaikan kalimat berbasis fakta asli di CV-mu — tanpa mengarang cerita.",
    icon: CheckCircle2,
  },
] as const;

const SMART_HABITS = [
  {
    num: "01",
    title: "Lamar Terarah (Kecocokan ≥ 80%)",
    description:
      "Lebih baik kirim 5–8 lamaran ke posisi dengan kecocokan tinggi dan ringkasan CV yang disesuaikan daripada 50 lamaran acak dengan CV generik.",
  },
  {
    num: "02",
    title: "Tonjolkan Skill Terbawa Saat Pindah Bidang",
    description:
      "Ingin berganti jalur karier? Soroti kemampuan komunikasi lintas tim, olah data, atau manajemen proyek terukur yang langsung terpakai di peran baru.",
  },
  {
    num: "03",
    title: "Catat Progres & Follow-Up di H+5",
    description:
      "Gunakan Pelacak Lamaran agar jadwal tes dan wawancara tercatat rapi. Bila belum ada kabar setelah 5 hari kerja, kirim pesan tindak lanjut yang sopan.",
  },
] as const;

const SAFETY_CHECKLIST = [
  "Perusahaan resmi tidak pernah memungut biaya tes, seragam, atau akomodasi perjalanan.",
  `Tautan lamar selalu mengarah langsung ke ${PORTAL_COUNT} portal karier resmi atau situs karier perusahaan.`,
  "Undangan wawancara profesional memakai domain email resmi perusahaan, bukan chat pribadi tanpa identitas.",
  "Tidak pernah meminta foto KTP dengan swafoto untuk verifikasi pinjaman atau pembukaan rekening.",
] as const;

export default async function CaraKerjaPage() {
  const creditCosts = await resolveEffectiveAiCreditCosts();
  const welcomeBonus = CREDIT_MISSIONS.SIGNUP_VERIFIED + CREDIT_MISSIONS.COMPLETE_PROFILE;

  return (
    <div className="bg-canvas-alt">
      {/* SECTION 1: MERAH-PUTIH ARCHITECTURAL GUIDE HERO */}
      <section aria-label="Panduan Karier dan Strategi HRD" className="pt-6 pb-8 sm:pt-8 sm:pb-10">
        <div className="mx-auto w-full max-w-[1320px] px-4 sm:px-6">
          <div className="bg-crimson-hero relative overflow-hidden rounded-[24px] p-6 text-white shadow-crimson sm:p-8 desktop:p-11">
            {/* Subtle Architectural Line Backdrop */}
            <svg
              className="pointer-events-none absolute inset-0 h-full w-full"
              viewBox="0 0 1440 520"
              preserveAspectRatio="xMidYMid slice"
              aria-hidden="true"
            >
              <g stroke="rgba(255, 255, 255, 0.09)" strokeWidth="1" fill="none">
                <line x1="-100" y1="520" x2="420" y2="0" />
                <line x1="180" y1="520" x2="700" y2="0" />
                <line x1="460" y1="520" x2="980" y2="0" />
                <line x1="740" y1="520" x2="1260" y2="0" />
                <circle cx="280" cy="260" r="140" />
                <circle cx="280" cy="260" r="230" />
              </g>
              <path d="M880 0L1440 0L1440 310L1060 520L660 520Z" fill="rgba(255, 255, 255, 0.05)" />
            </svg>

            <div className="relative grid grid-cols-1 items-center gap-8 desktop:grid-cols-12">
              <div className="desktop:col-span-7">
                <span className="inline-flex items-center rounded-full border border-white/25 bg-white/12 px-3 py-1 text-[11px] font-extrabold tracking-[0.12em] uppercase">
                  Panduan Karier · Gratis 0 Kredit
                </span>
                <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl desktop:text-[44px] desktop:leading-[1.1]">
                  Pahami Alur Seleksi HRD, Jawab Tanpa Grogi.
                </h1>
                <p className="mt-3.5 max-w-xl text-sm leading-relaxed text-white/85 sm:text-base">
                  Semua bekal praktis pencari kerja dalam satu tempat: cara sistem menilai CV kamu,
                  contekan jawaban HRD siap pakai, hingga ciri loker resmi agar aman saat melamar.
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <Link
                    href="/interview"
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5.5 text-sm font-extrabold text-crimson shadow-card transition-all hover:bg-cream active:scale-[0.98]"
                  >
                    <span>Pratinjau Wawancara</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link href="/cv" className={buttonVariants({ variant: "glass", size: "lg" })}>
                    Cek CV AI
                  </Link>
                </div>
              </div>

              {/* Right Quick TOC Card */}
              <aside
                aria-label="Pilih topik panduan"
                className="rounded-[20px] border border-white/20 bg-obsidian/35 p-4 backdrop-blur-md sm:p-5 desktop:col-span-5"
              >
                <div className="flex items-baseline justify-between gap-2 border-b border-white/15 pb-3">
                  <strong className="text-sm font-extrabold text-white">
                    Pilih Topik yang Kamu Butuhkan
                  </strong>
                  <span className="text-xs font-medium text-white/75">Baca cepat 2–3 menit</span>
                </div>

                <div className="mt-3 flex flex-col gap-2">
                  {TOC_ITEMS.map((item) => (
                    <a
                      key={item.num}
                      href={item.href}
                      className="group flex items-center gap-3 rounded-[14px] border border-white/12 bg-white/8 px-3.5 py-3 transition-colors hover:bg-white/16"
                    >
                      <span className="tnum-strict flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-xs font-extrabold text-crimson">
                        {item.num}
                      </span>
                      <div className="min-w-0 flex-1">
                        <strong className="block text-sm font-bold leading-snug text-white">
                          {item.title}
                        </strong>
                        <span className="mt-0.5 block text-xs leading-snug text-white/75">
                          {item.desc}
                        </span>
                      </div>
                      <span className="shrink-0 text-xs font-bold text-white/85 group-hover:translate-x-0.5 transition-transform">
                        {item.time} &rarr;
                      </span>
                    </a>
                  ))}
                </div>
              </aside>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: TRANSPARANSI AI & CARA KERJA */}
      <section id="cara-kerja" aria-label="Cara Kerja Latih Karir" className="py-8 sm:py-12">
        <div className="mx-auto w-full max-w-[1320px] px-4 sm:px-6">
          <div className="grid grid-cols-1 items-start gap-6 desktop:grid-cols-12 desktop:gap-8">
            <div className="desktop:col-span-6">
              <span className="inline-block text-xs font-extrabold tracking-[0.12em] text-crimson uppercase">
                01 · Transparansi AI &amp; Katalog
              </span>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                Bagaimana Latih Karir Menilai CV &amp; Kecocokanmu?
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary sm:text-base">
                Setiap skor kecocokan dan saran CV punya perhitungan terbuka. Kamu tahu persis
                bagaimana teks PDF dibaca, seberapa besar bobot tiap aspek, dan mengapa sebuah
                posisi direkomendasikan.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Link href="/cv" className={buttonVariants({ variant: "primary", size: "md" })}>
                  <span>Mulai AI CV Review</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>

            {/* 45 / 35 / 20 Weights Card */}
            <aside
              aria-label="Proporsi Bobot Skor Kecocokan"
              className="rounded-[20px] border border-hairline bg-surface p-5 shadow-card sm:p-6 desktop:col-span-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <strong className="block text-base font-extrabold text-ink">
                    Bobot Skor Kecocokan Lowongan
                  </strong>
                  <span className="text-xs text-ink-muted">
                    Formula transparan tanpa kotak hitam
                  </span>
                </div>
                <span className="rounded-full border border-match-border bg-match-soft px-3 py-1 text-xs font-bold text-match">
                  100% Katalog &amp; Tracker Gratis
                </span>
              </div>

              {/* Stacked Bar — Aligned with Job Detail Copilot (Semantik 45 / Skill 35 / Profil 20) */}
              <div
                role="img"
                aria-label="Proporsi 45 persen semantik, 35 persen skill, 20 persen profil"
                className="mt-4 flex h-9 overflow-hidden rounded-[12px] text-xs font-extrabold text-white"
              >
                <span
                  className="tnum-strict flex items-center justify-center bg-crimson-bright"
                  style={{ width: "45%" }}
                >
                  45%
                </span>
                <span
                  className="tnum-strict flex items-center justify-center bg-match"
                  style={{ width: "35%" }}
                >
                  35%
                </span>
                <span
                  className="tnum-strict flex items-center justify-center bg-accent-gap"
                  style={{ width: "20%" }}
                >
                  20%
                </span>
              </div>

              <div className="mt-4 space-y-2.5">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full bg-crimson-bright"
                      aria-hidden="true"
                    />
                    <span className="text-ink-secondary">Kecocokan Semantik &amp; Pengalaman</span>
                  </div>
                  <strong className="tnum-strict font-extrabold text-ink">45%</strong>
                </div>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <div className="flex items-center gap-2.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-match" aria-hidden="true" />
                    <span className="text-ink-secondary">
                      Kecocokan Skill Teknis &amp; Alat Kerja
                    </span>
                  </div>
                  <strong className="tnum-strict font-extrabold text-ink">35%</strong>
                </div>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <div className="flex items-center gap-2.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-accent-gap" aria-hidden="true" />
                    <span className="text-ink-secondary">Profil, Lokasi &amp; Sistem Kerja</span>
                  </div>
                  <strong className="tnum-strict font-extrabold text-ink">20%</strong>
                </div>
              </div>
            </aside>
          </div>

          {/* 3-Stage CV Pipeline */}
          <div className="mt-8 grid grid-cols-1 gap-4 tablet:grid-cols-3">
            {CV_REVIEW_STAGES.map((stage) => {
              const Icon = stage.icon;
              return (
                <article
                  key={stage.num}
                  className="rounded-[18px] border border-hairline bg-surface p-5 shadow-card"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-crimson-soft text-crimson">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="rounded-full bg-canvas-alt px-2.5 py-1 text-xs font-bold text-ink-secondary">
                      {stage.num}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-extrabold text-ink">{stage.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                    {stage.description}
                  </p>
                </article>
              );
            })}
          </div>

          {/* Live Credit Tariff Summary Strip */}
          <div className="mt-6 flex flex-col justify-between gap-4 rounded-[18px] border border-hairline bg-surface p-5 shadow-card tablet:flex-row tablet:items-center">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-obsidian text-cream">
                <Coins className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <strong className="block text-sm font-extrabold text-ink">
                  Sistem Kredit Transparan — Bonus Akun Baru +{welcomeBonus} Kredit
                </strong>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  Katalog &amp; Tracker 0 Kredit · AI Search {creditCosts.NL_SEARCH} Kredit · AI CV
                  Review {creditCosts.CV_REVIEW} Kredit · Refund 100% jika error sistem.
                </p>
              </div>
            </div>
            <Link
              href="/pricing"
              className={buttonVariants({
                variant: "secondary",
                size: "sm",
                className: "shrink-0",
              })}
            >
              <span>Lihat Kalkulator Kredit</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* SECTION 3: INTERACTIVE HRD ANSWER PLAYBOOK */}
      <section
        id="simulasi-wawancara"
        aria-label="Contekan Jawaban Pertanyaan HRD"
        className="border-y border-hairline bg-surface/65 py-10 sm:py-14"
      >
        <div className="mx-auto w-full max-w-[1320px] px-4 sm:px-6">
          <InterviewQaGuide />
        </div>
      </section>

      {/* SECTION 4: STRATEGI MELAMAR & RADAR ANTI LOKER PALSU */}
      <section
        id="strategi-karier"
        aria-label="Strategi Melamar Cerdas dan Keamanan"
        className="py-10 sm:py-14"
      >
        <div className="mx-auto w-full max-w-[1320px] px-4 sm:px-6">
          <div className="grid grid-cols-1 gap-6 desktop:grid-cols-12 desktop:gap-8">
            {/* Left: 3 Smart Habits */}
            <div className="desktop:col-span-7">
              <span className="inline-block text-xs font-extrabold tracking-[0.12em] text-crimson uppercase">
                03 · Strategi Melamar Cerdas
              </span>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                3 Kebiasaan yang Menaikkan Peluang Dipanggil HRD
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                Kirim lebih sedikit lamaran yang asal tembak — fokus pada posisi relevan dan jaga
                ritme tindak lanjut yang sopan.
              </p>

              <div className="mt-6 space-y-3.5">
                {SMART_HABITS.map((habit) => (
                  <article
                    key={habit.num}
                    className="flex items-start gap-4 rounded-[18px] border border-hairline bg-surface p-5 shadow-card"
                  >
                    <span className="tnum-strict flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-crimson-soft text-sm font-extrabold text-crimson">
                      {habit.num}
                    </span>
                    <div>
                      <h3 className="text-base font-extrabold text-ink">{habit.title}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
                        {habit.description}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            </div>

            {/* Right: Obsidian Anti-Scam Safety Card */}
            <aside
              aria-label="Radar Anti Loker Palsu"
              className="bg-obsidian-surface flex flex-col justify-between rounded-[22px] p-6 text-white shadow-elevated sm:p-7 desktop:col-span-5"
            >
              <div>
                <div className="flex items-center gap-2 text-xs font-extrabold tracking-[0.12em] text-primary-mint uppercase">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Keamanan Pelamar</span>
                </div>
                <h3 className="mt-2.5 text-xl font-extrabold tracking-tight sm:text-2xl">
                  Radar Ciri Loker Resmi vs Penipuan
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-white/75">
                  Selalu pastikan 4 poin pengaman ini terpenuhi sebelum menghadiri undangan seleksi
                  kerja.
                </p>

                <ul className="mt-5 space-y-3.5">
                  {SAFETY_CHECKLIST.map((point) => (
                    <li key={point} className="flex items-start gap-3 text-sm leading-relaxed">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-match text-white">
                        <Check className="h-3 w-3" aria-hidden="true" />
                      </span>
                      <span className="text-white/90">{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 pt-5 border-t border-white/12">
                <Link
                  href="/jobs"
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-extrabold text-obsidian transition-colors hover:bg-cream"
                >
                  <span>Lihat Katalog Loker Terverifikasi</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </aside>
          </div>

          {/* Closing Editorial CTA Banner */}
          <div className="bg-crimson-hero mt-10 flex flex-col justify-between gap-6 rounded-[24px] p-6 text-white shadow-crimson sm:p-8 desktop:flex-row desktop:items-center">
            <div className="max-w-2xl">
              <span className="inline-flex items-center rounded-full border border-white/25 bg-white/12 px-3 py-1 text-[11px] font-extrabold tracking-[0.12em] uppercase">
                Pratinjau Interaktif &middot; Gratis 0 Kredit
              </span>
              <h3 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
                Sudah Baca Strateginya? Uji Kesiapanmu di Studio Simulasi
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-white/85">
                Baca panduan di halaman ini maupun coba studio Pratinjau Simulasi Wawancara secara
                gratis (0 Kredit) sambil menunggu peluncuran modul AI Video Wawancara penuh.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/interview"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5.5 text-sm font-extrabold text-crimson transition-colors hover:bg-cream"
              >
                <span>Coba Pratinjau Wawancara (Beta)</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/register" className={buttonVariants({ variant: "glass", size: "lg" })}>
                Klaim +{welcomeBonus} Kredit Gratis
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
