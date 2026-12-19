import { ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { FeedbackForm } from "@/components/info/FeedbackForm";

export const metadata: Metadata = {
  title: "Bagikan Masukan — Latih Karir",
  description:
    "Nilai kemudahan penggunaan, kejelasan tampilan, dan manfaat Latih Karir bagi pencari kerja Indonesia melalui formulir masukan pengunjung.",
  alternates: { canonical: "/feedback" },
  openGraph: {
    title: "Bagikan Masukan — Latih Karir",
    description: "Bantu tingkatkan pengalaman Latih Karir melalui formulir masukan pengguna.",
    url: "/feedback",
  },
  twitter: {
    card: "summary_large_image",
    title: "Bagikan Masukan — Latih Karir",
    description: "Bantu tingkatkan pengalaman Latih Karir melalui formulir masukan pengguna.",
  },
};

const EVALUATION_HIGHLIGHTS = [
  {
    number: "01",
    title: "Kemudahan Penggunaan",
    detail:
      "Apakah alur mencari lowongan, melacak lamaran, dan memeriksa CV terasa cepat dan jelas?",
  },
  {
    number: "02",
    title: "Tampilan & Kejelasan Antarmuka",
    detail:
      "Apakah warna, tata letak, kontras tombol, dan informasi skor mudah dibaca di desktop maupun HP?",
  },
  {
    number: "03",
    title: "Manfaat untuk Pencari Kerja",
    detail:
      "Seberapa besar dampak fitur Latih Karir membantu pelamar menemukan loker resmi yang relevan?",
  },
] as const;

export default function FeedbackPage() {
  return (
    <div className="bg-canvas-alt">
      <div className="mx-auto w-full max-w-[1320px] px-4 py-8 sm:px-6 desktop:py-11">
        {/* Editorial Page Header */}
        <header className="max-w-2xl">
          <span className="inline-block text-xs font-extrabold tracking-[0.12em] text-crimson uppercase">
            Masukan &amp; Evaluasi
          </span>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl desktop:text-[38px] desktop:leading-[1.12]">
            Bagikan Masukan untuk Latih Karir
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary sm:text-base">
            Pendapatmu sebagai pencari kerja, mahasiswa, lulusan baru, praktisi HR, maupun
            pengunjung umum sangat membantu tim kami.
          </p>
        </header>

        {/* Main 2-Column Workspace */}
        <div className="mt-7 grid grid-cols-1 items-start gap-6 desktop:grid-cols-12 desktop:gap-8">
          {/* Left: Rating Form */}
          <div className="desktop:col-span-7">
            <FeedbackForm />
          </div>

          {/* Right: Obsidian Aside Card */}
          <aside
            aria-label="Tiga Aspek Penilaian"
            className="bg-obsidian-surface rounded-[22px] p-6 text-white shadow-elevated sm:p-7 desktop:sticky desktop:top-24 desktop:col-span-5"
          >
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold text-primary-mint">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Fokus Penilaian</span>
            </span>

            <h2 className="mt-4 text-xl font-extrabold tracking-tight sm:text-2xl">
              Tiga Aspek yang Kami Tingkatkan
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-white/75">
              Setiap penilaian membantu kami menyeimbangkan kemudahan pakai dan manfaat nyata bagi
              pencari kerja.
            </p>

            <div className="mt-5 space-y-3">
              {EVALUATION_HIGHLIGHTS.map((item) => (
                <div
                  key={item.number}
                  className="rounded-[14px] border border-white/12 bg-white/6 p-4"
                >
                  <strong className="flex items-center gap-2 text-sm font-extrabold text-white">
                    <span className="tnum-strict text-primary-mint">{item.number}</span>
                    <span>{item.title}</span>
                  </strong>
                  <p className="mt-1.5 text-xs leading-relaxed text-white/75">{item.detail}</p>
                </div>
              ))}
            </div>

          </aside>
        </div>
      </div>
    </div>
  );
}
