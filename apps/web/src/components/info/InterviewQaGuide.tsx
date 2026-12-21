"use client";

import { ArrowRight, Check, Copy, Video, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cn } from "@/components/ui/cn";

interface InterviewQaItem {
  num: string;
  question: string;
  structure: readonly [string, string, string];
  answer: string;
  goodTip: string;
  avoid: string;
}

const INTERVIEW_QA_ITEMS: readonly [InterviewQaItem, ...InterviewQaItem[]] = [
  {
    num: "01",
    question: "“Ceritakan tentang diri kamu secara singkat.”",
    structure: ["Latar Belakang Singkat", "1 Proyek / Dampak Utama", "Nilai yang Dibawa"],
    answer:
      "Saat ini saya berfokus di bidang administrasi operasional dengan pengalaman mengelola 120+ dokumen transaksi per bulan dan menyusun rekap laporan mingguan pakai Excel. Saya terbiasa bekerja rapi dengan tenggat ketat dan siap mendukung tim operasional Anda agar pelaporan lebih cepat.",
    goodTip:
      "Gunakan rumus Present–Past–Future dalam 60 detik sambil menyebut minimal 1 angka pencapaian nyata.",
    avoid:
      "Hindari membaca ulang seluruh CV kata per kata atau menceritakan hobi yang tidak relevan dengan peran.",
  },
  {
    num: "02",
    question: "“Berapa ekspektasi gaji yang kamu harapkan?”",
    structure: ["Kisaran Gaji Pasar", "Dasar Nilai Diri", "Ruang Diskusi Terbuka"],
    answer:
      "Berdasarkan riset saya untuk posisi ini di area Jakarta dan pengalaman kerja saya, kisaran yang saya harapkan berada di Rp 6,5 juta hingga Rp 8 juta per bulan. Namun saya tetap terbuka berdiskusi menyesuaikan struktur kompensasi perusahaan.",
    goodTip:
      "Berikan rentang angka wajar berbasis riset pasar lalu tunjukkan keterbukaan pada paket tunjangan total.",
    avoid:
      "Hindari menjawab “terserah perusahaan” tanpa menyebutkan kisaran yang menunjukkan riset dan kesiapanmu.",
  },
  {
    num: "03",
    question: "“Kenapa kamu tertarik melamar di perusahaan ini?”",
    structure: ["Hal Spesifik Perusahaan", "Kecocokan Peran", "Kontribusi Awal 90 Hari"],
    answer:
      "Saya mengikuti perkembangan produk digital perusahaan ini selama setahun terakhir, terutama kemudahan layanannya bagi pengguna di Indonesia. Dengan pengalaman saya di riset pengguna, saya ingin membantu tim produk menyederhanakan alur aplikasi agar lebih nyaman dipakai.",
    goodTip:
      "Sebutkan produk, kampanye, atau tantangan spesifik perusahaan yang relevan langsung dengan keahlianmu.",
    avoid:
      "Hindari jawaban terlalu umum seperti “karena perusahaannya terkenal dan gajinya besar”.",
  },
  {
    num: "04",
    question: "“Apa kelemahan terbesarmu saat bekerja?”",
    structure: ["Area Pengembangan Jujur", "Sistem Perbaikan Nyata", "Hasil Kemajuan"],
    answer:
      "Sebelumnya saya cenderung menghabiskan waktu terlalu lama memoles detail kecil sebelum meminta masukan. Kini saya membiasakan diri berbagi draf awal dalam 24 jam kepada rekan tim sehingga waktu revisi saya berkurang hampir 40%.",
    goodTip:
      "Pilih kelemahan non-fatal bagi posisi target, lalu fokuskan 70% cerita pada kebiasaan perbaikan yang sudah terbukti.",
    avoid:
      "Hindari jawaban klise seperti “saya terlalu perfeksionis” tanpa bukti langkah perbaikan yang nyata.",
  },
];

export function InterviewQaGuide() {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [copied, setCopied] = useState(false);

  const active = INTERVIEW_QA_ITEMS[selectedIdx] ?? INTERVIEW_QA_ITEMS[0];

  async function handleCopy() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(active.answer);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 desktop:grid-cols-12 desktop:gap-8">
      {/* Left: Question Selector + Editorial Photo */}
      <div className="flex flex-col gap-5 desktop:col-span-5">
        <div>
          <span className="inline-block text-xs font-extrabold tracking-[0.12em] text-crimson uppercase">
            02 · Contekan Jawaban HRD
          </span>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Cara Menjawab Pertanyaan Tersulit Tanpa Kaku
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
            Pilih salah satu pertanyaan wawancara yang paling sering ditanyakan rekruter di
            Indonesia untuk melihat formula 1 menit, contoh kalimat siap salin, dan jebakan yang
            harus dihindari.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Pilih pertanyaan wawancara HRD"
          className="flex flex-col gap-2.5"
        >
          {INTERVIEW_QA_ITEMS.map((item, idx) => {
            const isActive = idx === selectedIdx;
            return (
              <button
                key={item.num}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setSelectedIdx(idx);
                  setCopied(false);
                }}
                className={cn(
                  "flex w-full cursor-pointer items-center gap-3.5 rounded-[14px] border px-4 py-3.5 text-left transition-all",
                  isActive
                    ? "border-obsidian bg-obsidian text-white shadow-card"
                    : "border-hairline bg-surface text-ink hover:border-border-strong hover:bg-canvas",
                )}
              >
                <span
                  className={cn(
                    "tnum-strict flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold",
                    isActive ? "bg-crimson text-white" : "bg-canvas-alt text-ink-secondary",
                  )}
                >
                  {item.num}
                </span>
                <span className="text-sm font-bold leading-snug">{item.question}</span>
              </button>
            );
          })}
        </div>

        <figure className="relative overflow-hidden rounded-[18px] border border-hairline bg-obsidian shadow-card">
          {/* biome-ignore lint/performance/noImgElement: static local editorial photo */}
          <img
            src="/images/genz-interview.jpg"
            alt="Kandidat berlatih menjawab pertanyaan wawancara HRD"
            className="h-48 w-full object-cover sm:h-52"
            loading="lazy"
          />
          <figcaption className="absolute bottom-3 left-3 rounded-full border border-white/25 bg-obsidian/80 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm">
            Siap salin &amp; coba pratinjau simulasi
          </figcaption>
        </figure>
      </div>

      {/* Right: Interactive Answer Playbook Pane */}
      <div
        role="tabpanel"
        aria-live="polite"
        className="flex flex-col gap-5 rounded-[22px] border border-hairline bg-surface p-5 shadow-card sm:p-7 desktop:col-span-7 desktop:self-start"
      >
        <div className="space-y-5">
          {/* 1-Minute Formula Chips */}
          <div>
            <span className="text-[11px] font-extrabold tracking-[0.12em] text-ink-muted uppercase">
              Pola Jawaban 1 Menit
            </span>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {active.structure.map((step, i) => (
                <span
                  key={step}
                  className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-canvas-alt px-3 py-1.5 text-xs font-bold text-ink"
                >
                  <strong className="tnum-strict text-crimson">{i + 1}.</strong>
                  <span>{step}</span>
                </span>
              ))}
            </div>
          </div>

          {/* Copyable Sample Quote */}
          <div className="rounded-[16px] border border-crimson-border bg-crimson-soft p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold tracking-[0.12em] text-crimson uppercase">
                Contoh Kalimat Siap Ucap
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full border border-crimson-border bg-surface px-3 py-1.5 text-xs font-bold text-crimson transition-colors hover:bg-crimson hover:text-white"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Tersalin!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Salin Contoh</span>
                  </>
                )}
              </button>
            </div>
            <p className="mt-3 text-sm leading-relaxed font-medium text-ink sm:text-[15px]">
              &ldquo;{active.answer}&rdquo;
            </p>
          </div>

          {/* Do / Don't Grid */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="rounded-[14px] border border-match-border bg-match-soft p-4">
              <div className="flex items-center gap-2 text-xs font-extrabold text-match uppercase">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-match text-white">
                  <Check className="h-3 w-3" aria-hidden="true" />
                </span>
                <span>Kunci Berhasil</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ink-secondary">{active.goodTip}</p>
            </div>

            <div className="rounded-[14px] border border-danger-border bg-danger-soft p-4">
              <div className="flex items-center gap-2 text-xs font-extrabold text-danger uppercase">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-danger text-white">
                  <X className="h-3 w-3" aria-hidden="true" />
                </span>
                <span>Hindari Ini</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ink-secondary">{active.avoid}</p>
            </div>
          </div>
        </div>

        <div className="mt-6 border-t border-hairline pt-5">
          <Link
            href="/interview"
            className="group flex w-full items-center justify-between gap-3 rounded-[16px] bg-gradient-to-br from-[#E70000] to-[#C50000] px-4 py-3.5 text-left text-white shadow-[0_10px_24px_rgba(197,0,0,0.22)] transition-all hover:-translate-y-[1px] hover:from-[#C50000] hover:to-[#9E0000] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson sm:px-5"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-white/15 text-white ring-1 ring-inset ring-white/20">
                <Video className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <span className="block text-[13.5px] font-extrabold leading-snug tracking-[-0.01em] text-white sm:text-sm">
                  Praktikkan di Pratinjau Simulasi Wawancara
                </span>
                <span className="mt-1 inline-flex flex-wrap items-center gap-1.5 text-[11.5px] font-semibold text-white/85">
                  <span className="inline-flex items-center rounded-full bg-white/18 px-2 py-0.5 text-[10.5px] font-extrabold text-white">
                    Gratis &middot; Beta
                  </span>
                  <span>Simulasi lokal + kisi-kisi STAR (AI Live segera hadir)</span>
                </span>
              </div>
            </div>

            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-crimson shadow-xs transition-transform group-hover:translate-x-0.5">
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}
