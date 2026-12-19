import {
  ArrowRight,
  Code2,
  Compass,
  HeartHandshake,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Monogram } from "@/components/ui/Monogram";
import { formatPortalNamesList, PORTAL_COUNT } from "@/lib/catalog/format";

export const metadata: Metadata = {
  title: "Tim Pembuat & Arsitektur — Latih Karir",
  description:
    "Kenali tim pengembang mahasiswa, misi sosial, prinsip produk, serta arsitektur ringkas Latih Karir yang transparan dengan katalog gratis selamanya dan fitur AI berbasis Kredit.",
  alternates: { canonical: "/tim" },
  openGraph: {
    title: "Tim Pembuat & Arsitektur — Latih Karir",
    description:
      "Kenali tim pembuat, prinsip privasi, dan arsitektur katalog & AI Latih Karir.",
    url: "/tim",
  },
  twitter: {
    card: "summary_large_image",
    title: "Tim Pembuat & Arsitektur — Latih Karir",
    description:
      "Misi sosial dan arsitektur transparan Latih Karir untuk pencari kerja Indonesia.",
  },
};

const PRODUCT_PRINCIPLES = [
  {
    title: "Katalog Gratis & Sistem Transparan",
    description:
      "Katalog lowongan, Pelacak Lamaran, dan Smart Cover Letter gratis 100% tanpa langganan. Fitur AI memakai sistem Kredit fleksibel dengan +30 Kredit bonus akun baru serta misi gratis.",
    icon: Compass,
  },
  {
    title: "Privasi Pertama",
    description:
      "Berkas CV PDF hanya dianalisis untuk kebutuhan pelamar sendiri, dilengkapi tombol hapus permanen satu klik untuk menghapus seluruh riwayat data CV.",
    icon: Lock,
  },
  {
    title: "Etika Agregasi",
    description:
      "Menghargai portal karier dan perusahaan perekrut dengan menampilkan sumber asli secara jelas serta tautan langsung ke halaman rekrutmen resmi.",
    icon: ShieldCheck,
  },
] as const;

const SOLO_CREATOR = {
  name: "Muhammad Zidane Sc",
  role: "Pembuat Utama & Pengembang Sistem (Solo Builder)",
  campus: "Mahasiswa S1 Sistem Informasi · Universitas Bina Sarana Informatika (UBSI) Kaliabang",
  description: `Merancang dan membangun keseluruhan arsitektur serta implementasi Latih Karir secara mandiri—mulai dari pengumpulan lowongan ${PORTAL_COUNT} portal Indonesia, alur pembacaan CV PDF dan evaluasi AI per bagian, formula pencocokan transparan 45 / 35 / 20, hingga ruang kerja pelamar dan panel administrasi.`,
  highlights: [
    "Arsitektur Full-Stack & Keamanan",
    `Pipeline Katalog ${PORTAL_COUNT} Portal`,
    "AI CV Review & Skor 45/35/20",
    "Desain Antarmuka & Pengalaman Pengguna",
  ],
} as const;

const TEAM_CONTRIBUTORS = [
  {
    name: "Muhammad Farhan",
    role: "Riset Pelamar & Pengujian Alur",
    description:
      "Membantu pemetaan kebutuhan mahasiswa pencari magang serta mendampingi sesi uji coba penelusuran lowongan dan evaluasi CV bersama responden kampus.",
  },
  {
    name: "Ferdian Khoirul Anam",
    role: "Kurasi Bidang & Validasi Katalog",
    description:
      "Mendukung pengelompokan enam bidang karier utama bagi lulusan baru serta meninjau kejelasan informasi lowongan dan tautan sumber resmi.",
  },
  {
    name: "Abizar Syahrul Ramadhan",
    role: "Dokumentasi Karya & Materi Pameran",
    description:
      "Menyusun narasi pengenalan karya, bahan presentasi pameran mahasiswa, dan dokumentasi uji coba langsung di lingkungan kampus UBSI.",
  },
  {
    name: "Christopher Alberitino",
    role: "Komunikasi Produk & Umpan Balik",
    description:
      "Mengkoordinasikan pengumpulan tanggapan pengunjung pameran serta merapikan komunikasi produk untuk mahasiswa dan mitra pusat karier.",
  },
] as const;

const ARCHITECTURE_LAYERS = [
  {
    step: "01",
    title: "Lapisan Katalog Terpadu",
    description: `Menggabungkan lowongan kerja lintas jenjang dari ${formatPortalNamesList("serta")} setiap hari sambil memantau kesehatan setiap portal.`,
    icon: Layers,
  },
  {
    step: "02",
    title: "Lapisan Analisis CV & Pencocokan",
    description:
      "Mengekstrak teks PDF menjadi profil terstruktur opsional, mengevaluasi empat dimensi kesiapan CV, dan memetakan skill yang terpenuhi maupun celah keahlian.",
    icon: Sparkles,
  },
  {
    step: "03",
    title: "Lapisan Ruang Kerja Pelamar",
    description:
      "Menyatukan pencarian cerdas bahasa alami, penyusun template surat lamaran praktis, dan papan tracker status lamaran pribadi dalam satu alur.",
    icon: Code2,
  },
] as const;

export default function TimPage() {
  return (
    <div className="bg-canvas-alt">
      {/* HERO */}
      <section className="pt-6 pb-8 sm:pt-8 sm:pb-10">
        <div className="mx-auto w-full max-w-[1320px] px-4 sm:px-6">
          <div className="bg-obsidian-surface relative overflow-hidden rounded-[24px] p-6 text-white shadow-elevated sm:p-8 desktop:p-11">
            <svg
              className="pointer-events-none absolute inset-0 h-full w-full"
              viewBox="0 0 1440 420"
              preserveAspectRatio="xMidYMid slice"
              aria-hidden="true"
            >
              <g stroke="rgba(255, 255, 255, 0.07)" strokeWidth="1" fill="none">
                <line x1="-60" y1="420" x2="360" y2="0" />
                <line x1="260" y1="420" x2="680" y2="0" />
                <circle cx="1260" cy="90" r="140" />
                <circle cx="1260" cy="90" r="230" />
              </g>
            </svg>

            <div className="relative flex flex-col justify-between gap-6 desktop:flex-row desktop:items-end">
              <div className="max-w-3xl">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-extrabold tracking-[0.12em] text-primary-mint uppercase">
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tentang &amp; Tim Pembuat</span>
                </span>
                <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl desktop:text-[42px] desktop:leading-[1.12]">
                  Dibangun untuk Mempermudah Langkah Awal Karier Talenta Indonesia
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-white/78 sm:text-base">
                  Latih Karir lahir dari kebutuhan nyata pencari kerja muda agar tidak lagi
                  terpecah di banyak portal, tahu kekuatan CV-nya secara jujur, dan melamar dengan
                  strategi terarah.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Link
                  href="/cara-kerja"
                  className={buttonVariants({ variant: "primary", size: "md" })}
                >
                  <span>Pelajari Cara Kerja</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/feedback"
                  className={buttonVariants({ variant: "glass", size: "md" })}
                >
                  Beri Masukan
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PRODUCT PRINCIPLES */}
      <section className="py-6 sm:py-8">
        <div className="mx-auto w-full max-w-[1320px] px-4 sm:px-6">
          <div className="grid grid-cols-1 gap-4 tablet:grid-cols-3">
            {PRODUCT_PRINCIPLES.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="rounded-[18px] border border-hairline bg-surface p-5 shadow-card"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-crimson-soft text-crimson">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h2 className="mt-4 text-base font-extrabold text-ink">{item.title}</h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                    {item.description}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* SOLO CREATOR + CONTRIBUTORS */}
      <section className="py-6 sm:py-8">
        <div className="mx-auto w-full max-w-[1320px] px-4 sm:px-6">
          <div className="max-w-2xl">
            <span className="text-xs font-extrabold tracking-[0.12em] text-crimson uppercase">
              Pengembang &amp; Kontributor
            </span>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Di Balik Layar Latih Karir
            </h2>
          </div>

          {/* Featured Solo Creator Card */}
          <article className="mt-5 rounded-[22px] border border-crimson-border bg-surface p-6 shadow-card sm:p-7">
            <div className="flex flex-col gap-5 tablet:flex-row tablet:items-start">
              <Monogram name={SOLO_CREATOR.name} size="lg" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-xl font-extrabold tracking-tight text-ink">
                    {SOLO_CREATOR.name}
                  </h3>
                  <Chip variant="crimson">Solo Builder</Chip>
                </div>
                <p className="mt-1 text-sm font-bold text-ink-secondary">{SOLO_CREATOR.role}</p>
                <p className="mt-0.5 text-xs text-ink-muted">{SOLO_CREATOR.campus}</p>
                <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
                  {SOLO_CREATOR.description}
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  {SOLO_CREATOR.highlights.map((tag) => (
                    <Chip key={tag} variant="neutral">
                      {tag}
                    </Chip>
                  ))}
                </div>
              </div>
            </div>
          </article>

          {/* 4 Contributors */}
          <div className="mt-4 grid grid-cols-1 gap-4 tablet:grid-cols-2">
            {TEAM_CONTRIBUTORS.map((member) => (
              <article
                key={member.name}
                className="flex items-start gap-4 rounded-[18px] border border-hairline bg-surface p-5 shadow-card"
              >
                <Monogram name={member.name} size="md" />
                <div className="min-w-0">
                  <h3 className="text-base font-extrabold text-ink">{member.name}</h3>
                  <p className="text-xs font-bold text-crimson">{member.role}</p>
                  <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                    {member.description}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ARCHITECTURE LAYERS */}
      <section className="pt-6 pb-12 sm:pt-8 sm:pb-16">
        <div className="mx-auto w-full max-w-[1320px] px-4 sm:px-6">
          <div className="max-w-2xl">
            <span className="text-xs font-extrabold tracking-[0.12em] text-crimson uppercase">
              Arsitektur Ringkas
            </span>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Tiga Lapisan Utama Sistem
            </h2>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 tablet:grid-cols-3">
            {ARCHITECTURE_LAYERS.map((layer) => {
              const Icon = layer.icon;
              return (
                <article
                  key={layer.step}
                  className="rounded-[18px] border border-hairline bg-surface p-5 shadow-card"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-obsidian text-cream">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="tnum-strict rounded-full bg-canvas-alt px-2.5 py-1 text-xs font-extrabold text-ink-secondary">
                      Lapisan {layer.step}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-extrabold text-ink">{layer.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                    {layer.description}
                  </p>
                </article>
              );
            })}
          </div>

          {/* Closing Banner */}
          <div className="bg-crimson-hero mt-8 flex flex-col justify-between gap-5 rounded-[22px] p-6 text-white shadow-crimson sm:p-7 tablet:flex-row tablet:items-center">
            <div className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-white/15">
                <HeartHandshake className="h-5 w-5 text-white" aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-lg font-extrabold">Ingin Berkontribusi atau Memberi Masukan?</h3>
                <p className="mt-1 text-sm text-white/85">
                  Setiap saran dari mahasiswa, lulusan baru, maupun praktisi HR langsung kami baca.
                </p>
              </div>
            </div>
            <Link
              href="/feedback"
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-extrabold text-crimson transition-colors hover:bg-cream"
            >
              <span>Tulis Masukan</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
