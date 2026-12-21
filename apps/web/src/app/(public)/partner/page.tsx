import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  Handshake,
  Mail,
  ShieldCheck,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/Button";
import { PORTAL_COUNT } from "@/lib/catalog/format";

export const metadata: Metadata = {
  title: "Untuk Perusahaan & Kampus — Latih Karir",
  description:
    "Kolaborasi mitra perekrut perusahaan dan pusat karier bersama Latih Karir: kurasi lowongan terverifikasi lintas jenjang, sorotan Partner Unggulan, dan standar agregasi etis.",
  alternates: { canonical: "/partner" },
  openGraph: {
    title: "Untuk Perusahaan & Kampus — Latih Karir",
    description:
      "Kolaborasi kemitraan kampus, pusat karier, dan perusahaan perekrut bersama Latih Karir.",
    url: "/partner",
  },
  twitter: {
    card: "summary_large_image",
    title: "Untuk Perusahaan & Kampus — Latih Karir",
    description:
      "Bermitra membangun ekosistem karier terpercaya bagi talenta Indonesia bersama Latih Karir.",
  },
};

const CAMPUS_BENEFITS = [
  {
    title: "Pembekalan Kesiapan CV Lulusan",
    description:
      "Mendukung mahasiswa dan alumni meninjau kualitas CV mereka sebelum mendaftar program magang MBKM, kerja praktik, atau bursa kerja kampus.",
  },
  {
    title: "Filter Khusus Magang & Lulusan Baru",
    description:
      "Kandidat dari kampus dapat langsung menyaring posisi magang maupun fresh graduate secara terpisah lewat filter tipe pekerjaan dan jenjang pengalaman.",
  },
  {
    title: "Katalog & Tracker Bebas Iklan Mengganggu",
    description:
      "Dapat direkomendasikan langsung oleh pengelola CDC maupun dosen pembimbing karier: penjelajahan katalog dan pelacak lamaran 100% gratis tanpa langganan bulanan.",
  },
] as const;

const EMPLOYER_BENEFITS = [
  {
    title: "Kurasi Lowongan Terverifikasi",
    description:
      "Lowongan penuh waktu, kontrak, spesialis, management trainee, hingga magang dari startup, BUMN, dan korporat tampil terstruktur dengan rincian keahlian yang jelas.",
  },
  {
    title: "Visibilitas Partner Unggulan",
    description:
      "Lowongan prioritas, program rekrutmen perusahaan, maupun batch magang dapat memperoleh penandaan khusus agar menonjol di katalog utama.",
  },
  {
    title: "Kandidat Lebih Siap Melamar",
    description:
      "Pelamar terbantu mengevaluasi kecocokan keahlian dan merapikan CV terlebih dahulu sebelum mengunjungi halaman lamaran resmi perusahaanmu.",
  },
] as const;

const ETHICAL_STANDARDS = [
  {
    title: "Tautan Langsung ke Portal Resmi",
    description:
      "Setiap tombol lamar mengarahkan kandidat langsung ke halaman rekrutmen atau portal karier resmi mitra — Latih Karir tidak mengambil alih proses seleksi.",
    icon: ExternalLink,
  },
  {
    title: "Atribusi Nama Perusahaan & Sumber Jelas",
    description:
      "Identitas perusahaan dan portal asal selalu ditampilkan apa adanya tanpa menyamarkan pemilik lowongan.",
    icon: ShieldCheck,
  },
  {
    title: "Pembaruan & Penonaktifan Cepat",
    description:
      "Posisi yang telah ditutup otomatis diarsipkan pada siklus pembaruan berkala, serta dapat dinonaktifkan segera atas permintaan resmi mitra.",
    icon: CheckCircle2,
  },
] as const;

const INQUIRY_STEPS = [
  {
    step: "01",
    title: "Siapkan Tautan Resmi Program",
    description:
      "Sertakan nama institusi atau perusahaan, tautan halaman karier resmi, dan jenis posisi atau program yang ingin ditonjolkan (penuh waktu, kontrak, lulusan baru, magang, atau kerja sama rekrutmen).",
  },
  {
    step: "02",
    title: "Kirim Pengajuan Kolaborasi",
    description:
      "Kirim informasi melalui halaman masukan dengan memilih peran Recruiter / HR atau Dosen / Penguji, atau hubungi email kemitraan resmi kami.",
  },
  {
    step: "03",
    title: "Kurasi & Penayangan Terverifikasi",
    description:
      "Tim Latih Karir memverifikasi keaslian tautan sumber resmi agar pelamar terlindung dari lowongan fiktif sebelum ditayangkan sebagai Partner Unggulan.",
  },
] as const;

export default function PartnerPage() {
  return (
    <div className="bg-canvas-alt">
      {/* HERO */}
      <section className="pt-6 pb-8 sm:pt-8 sm:pb-10">
        <div className="mx-auto w-full max-w-[1320px] px-4 sm:px-6">
          <div className="bg-crimson-hero relative overflow-hidden rounded-[24px] p-6 text-white shadow-crimson sm:p-8 desktop:p-11">
            <svg
              className="pointer-events-none absolute inset-0 h-full w-full"
              viewBox="0 0 1440 420"
              preserveAspectRatio="xMidYMid slice"
              aria-hidden="true"
            >
              <g stroke="rgba(255, 255, 255, 0.09)" strokeWidth="1" fill="none">
                <line x1="-80" y1="420" x2="360" y2="0" />
                <line x1="220" y1="420" x2="660" y2="0" />
                <line x1="900" y1="420" x2="1340" y2="0" />
                <circle cx="1240" cy="100" r="140" />
                <circle cx="1240" cy="100" r="230" />
              </g>
            </svg>

            <div className="relative max-w-3xl">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/12 px-3 py-1 text-[11px] font-extrabold tracking-[0.12em] uppercase">
                <Handshake className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Untuk Perusahaan &amp; Kampus</span>
              </span>
              <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl desktop:text-[42px] desktop:leading-[1.12]">
                Bermitra Membangun Ekosistem Karier yang Terpercaya
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-white/85 sm:text-base">
                Latih Karir menghubungkan talenta Indonesia dengan lowongan terverifikasi dari{" "}
                {PORTAL_COUNT} portal karier resmi. Kami terbuka untuk kolaborasi bersama pusat
                karier kampus (CDC), komunitas talenta, dan tim rekrutmen perusahaan.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a
                  href="mailto:halo@latihkarir.id?subject=Pengajuan%20Kemitraan%20Latih%20Karir"
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5.5 text-sm font-extrabold text-crimson shadow-card transition-colors hover:bg-cream"
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  <span>Hubungi Tim Kemitraan</span>
                </a>
                <Link href="/feedback" className={buttonVariants({ variant: "glass", size: "lg" })}>
                  <span>Ajukan via Formulir</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* DUAL TRACK: CAMPUS & EMPLOYER */}
      <section className="py-6 sm:py-8">
        <div className="mx-auto grid w-full max-w-[1320px] grid-cols-1 gap-6 px-4 sm:px-6 desktop:grid-cols-2">
          {/* Campus Card */}
          <article className="rounded-[22px] border border-hairline bg-surface p-6 shadow-card sm:p-7">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-crimson-soft text-crimson">
                <GraduationCap className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <span className="text-[11px] font-extrabold tracking-[0.12em] text-crimson uppercase">
                  Pusat Karier &amp; Institusi
                </span>
                <h2 className="text-xl font-extrabold tracking-tight text-ink">
                  Untuk Kampus &amp; Komunitas
                </h2>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              {CAMPUS_BENEFITS.map((item) => (
                <div
                  key={item.title}
                  className="rounded-[14px] border border-hairline bg-canvas-alt p-4"
                >
                  <h3 className="text-sm font-extrabold text-ink">{item.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </article>

          {/* Employer Card */}
          <article className="rounded-[22px] border border-hairline bg-surface p-6 shadow-card sm:p-7">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-obsidian text-cream">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <span className="text-[11px] font-extrabold tracking-[0.12em] text-ink-muted uppercase">
                  Perusahaan &amp; Rekruter
                </span>
                <h2 className="text-xl font-extrabold tracking-tight text-ink">
                  Untuk Perusahaan Perekrut
                </h2>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              {EMPLOYER_BENEFITS.map((item) => (
                <div
                  key={item.title}
                  className="rounded-[14px] border border-hairline bg-canvas-alt p-4"
                >
                  <h3 className="text-sm font-extrabold text-ink">{item.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </article>
        </div>
      </section>

      {/* ETHICAL STANDARDS */}
      <section className="py-6 sm:py-8">
        <div className="mx-auto w-full max-w-[1320px] px-4 sm:px-6">
          <div className="bg-obsidian-surface rounded-[24px] p-6 text-white shadow-elevated sm:p-8">
            <div className="max-w-2xl">
              <span className="text-xs font-extrabold tracking-[0.12em] text-primary-mint uppercase">
                Komitmen Etika Agregasi
              </span>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
                Standar Transparansi untuk Setiap Mitra
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-white/75">
                Kami menghormati kepemilikan data lowongan dan pengalaman kandidat di setiap tahap
                seleksi.
              </p>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 tablet:grid-cols-3">
              {ETHICAL_STANDARDS.map((item) => {
                const Icon = item.icon;
                return (
                  <article
                    key={item.title}
                    className="rounded-[16px] border border-white/12 bg-white/6 p-5"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-white/12 text-primary-mint">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <h3 className="mt-4 text-base font-extrabold text-white">{item.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-white/75">
                      {item.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 3-STEP INQUIRY FLOW */}
      <section className="pt-6 pb-12 sm:pt-8 sm:pb-16">
        <div className="mx-auto w-full max-w-[1320px] px-4 sm:px-6">
          <div className="max-w-2xl">
            <span className="text-xs font-extrabold tracking-[0.12em] text-crimson uppercase">
              Alur Kolaborasi
            </span>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Mulai Kemitraan dalam 3 Langkah Sederhana
            </h2>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 tablet:grid-cols-3">
            {INQUIRY_STEPS.map((item) => (
              <article
                key={item.step}
                className="rounded-[18px] border border-hairline bg-surface p-5 shadow-card"
              >
                <span className="tnum-strict inline-flex h-9 w-9 items-center justify-center rounded-[10px] bg-crimson-soft text-sm font-extrabold text-crimson">
                  {item.step}
                </span>
                <h3 className="mt-4 text-base font-extrabold text-ink">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                  {item.description}
                </p>
              </article>
            ))}
          </div>

          <div className="mt-8 flex flex-col justify-between gap-4 rounded-[20px] border border-hairline bg-surface p-6 shadow-card tablet:flex-row tablet:items-center">
            <div>
              <h3 className="text-lg font-extrabold text-ink">
                Butuh Paket Kredit Massal untuk Kampus atau Bootcamp?
              </h3>
              <p className="mt-1 text-sm text-ink-secondary">
                Kami menyediakan distribusi voucher Kredit untuk mahasiswa dan peserta pelatihan
                karier.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link href="/pricing" className={buttonVariants({ variant: "primary", size: "md" })}>
                <span>Lihat Paket Kampus</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href="mailto:halo@latihkarir.id"
                className={buttonVariants({ variant: "secondary", size: "md" })}
              >
                halo@latihkarir.id
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
