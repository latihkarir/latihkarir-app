"use client";

import { ArrowRight, ArrowUp, ChevronDown, Mail } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { AuthSessionContext } from "@/lib/auth";
import { BrandMark } from "./BrandLogo";
import { cn } from "./cn";

interface FooterColumn {
  id: string;
  title: string;
  links: readonly { label: string; href: string; external?: boolean }[];
}

const FOOTER_COLUMNS: readonly FooterColumn[] = [
  {
    id: "loker",
    title: "Loker",
    links: [
      { label: "Semua Pekerjaan", href: "/jobs" },
      { label: "Software & IT", href: "/jobs?cluster=software-it" },
      { label: "Loker Fresh Graduate", href: "/jobs?level=fresh_grad" },
      { label: "Program Magang", href: "/jobs?type=internship" },
      { label: "Cari Bahasa Sendiri (AI)", href: "/jobs?tab=ai" },
    ],
  },
  {
    id: "fitur",
    title: "Fitur Karier",
    links: [
      { label: "Cek Kesiapan CV AI", href: "/cv" },
      { label: "Buat CV ATS Siap HRD", href: "/cv/builder" },
      { label: "Pratinjau Simulasi Wawancara", href: "/interview" },
      { label: "Pelacak Lamaran (0 Kredit)", href: "/tracker" },
      { label: "Panduan & Strategi Karier", href: "/how-it-works" },
      { label: "Harga & Kalkulator Kredit", href: "/pricing" },
    ],
  },
  {
    id: "bantuan",
    title: "Bantuan & Layanan",
    links: [
      { label: "Beri Masukan", href: "/feedback" },
      { label: "Untuk Perusahaan & Kampus", href: "/partner" },
      { label: "Tim Pembuat", href: "/team" },
      { label: "Tanya Jawab (FAQ)", href: "/pricing#faq" },
      { label: "halo@latihkarir.id", href: "mailto:halo@latihkarir.id", external: true },
    ],
  },
];

export interface FooterProps {
  session?: AuthSessionContext | null;
}

export function Footer({ session = null }: FooterProps) {
  const [openCol, setOpenCol] = useState<string>("loker");
  const isLoggedIn = Boolean(session);
  const isVerified = Boolean(session?.isVerified);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer
      data-print-hide="true"
      className="bg-canvas-alt px-3 pt-6 pb-24 tablet:px-6 tablet:pb-8 desktop:px-10"
    >
      <div className="mx-auto max-w-[1440px]">
        <div className="relative overflow-hidden rounded-[28px] bg-crimson-hero text-white shadow-elevated">
          {/* Concave Top Notch + Back-to-Top Pill */}
          <div className="relative z-10 flex justify-center">
            <div className="relative flex flex-col items-center">
              <svg
                className="h-[40px] w-[220px] shrink-0"
                viewBox="0 0 236 44"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M0 0H236C206 0 198 44 168 44H68C38 44 30 0 0 0Z"
                  className="fill-canvas-alt"
                />
              </svg>
              <button
                type="button"
                onClick={scrollToTop}
                aria-label="Kembali ke atas"
                className="absolute top-1 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-hairline bg-surface px-3.5 py-1 text-xs font-extrabold text-ink shadow-sm transition-all hover:-translate-y-0.5 hover:border-crimson hover:text-crimson cursor-pointer"
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ke Atas</span>
              </button>
            </div>
          </div>

          {/* Architectural Geometric SVG Backdrop */}
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full opacity-90"
            viewBox="0 0 1440 460"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
          >
            <g stroke="rgba(255, 255, 255, 0.09)" strokeWidth="1" fill="none">
              <line x1="-80" y1="460" x2="380" y2="0" />
              <line x1="200" y1="460" x2="660" y2="0" />
              <line x1="480" y1="460" x2="940" y2="0" />
              <line x1="760" y1="460" x2="1220" y2="0" />
              <line x1="1040" y1="460" x2="1500" y2="0" />
              <circle cx="140" cy="350" r="120" />
              <circle cx="140" cy="350" r="200" />
              <circle cx="140" cy="350" r="290" />
              <circle cx="1290" cy="120" r="130" />
              <circle cx="1290" cy="120" r="210" />
              <circle cx="1290" cy="120" r="300" />
            </g>
            <path d="M0 0L420 0L240 240L0 330Z" fill="rgba(255, 255, 255, 0.045)" />
            <path d="M920 0L1440 0L1440 310L1140 460L760 460Z" fill="rgba(255, 255, 255, 0.05)" />
            <path d="M0 300C260 250 520 360 820 460L0 460Z" fill="rgba(20, 20, 20, 0.16)" />
          </svg>

          <div className="relative z-10 px-6 pt-6 pb-8 tablet:px-10 desktop:px-14">
            {/* Top Brand & Social Row */}
            <div className="flex flex-col justify-between gap-5 border-b border-white/15 pb-7 tablet:flex-row tablet:items-center">
              <div className="max-w-md">
                <Link
                  href="/"
                  className="inline-flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-white"
                  aria-label="Latih Karir Beranda"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-white shadow-sm">
                    <BrandMark size={20} variant="borderless" decorative />
                  </span>
                  <span>Latih Karir</span>
                </Link>
                <p className="mt-2.5 text-sm leading-relaxed text-white/80">
                  Portal agregator lowongan kerja resmi dari 9 sumber terverifikasi di Indonesia,
                  lengkap dengan AI CV Review, CV Builder ATS, dan pelacak lamaran pribadi.
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <a
                  href="/jobs"
                  aria-label="Instagram Latih Karir"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition-colors hover:bg-white hover:text-crimson"
                >
                  <span className="sr-only">Instagram Latih Karir</span>
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <rect
                      x="3"
                      y="3"
                      width="18"
                      height="18"
                      rx="5"
                      stroke="currentColor"
                      strokeWidth="2"
                    />
                    <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="2" />
                  </svg>
                </a>
                <a
                  href="/jobs"
                  aria-label="LinkedIn Latih Karir"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition-colors hover:bg-white hover:text-crimson"
                >
                  <span className="sr-only">LinkedIn Latih Karir</span>
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z"
                      stroke="currentColor"
                      strokeWidth="2"
                    />
                    <rect x="2" y="9" width="4" height="12" stroke="currentColor" strokeWidth="2" />
                    <circle cx="4" cy="4" r="2" stroke="currentColor" strokeWidth="2" />
                  </svg>
                </a>
                <a
                  href="mailto:halo@latihkarir.id"
                  aria-label="Email Latih Karir"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition-colors hover:bg-white hover:text-crimson"
                >
                  <span className="sr-only">Email Latih Karir</span>
                  <Mail className="h-4 w-4" aria-hidden="true" />
                </a>
              </div>
            </div>

            {/* 4-Column Grid (Mobile Accordion + Desktop Columns + Frosted Quick-Access Panel) */}
            <nav
              aria-label="Navigasi kaki halaman"
              className="mt-7 grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:grid-cols-4 desktop:gap-8"
            >
              {FOOTER_COLUMNS.map((col) => {
                const isOpen = openCol === col.id;
                return (
                  <div
                    key={col.id}
                    className="border-b border-white/15 pb-3 tablet:border-0 tablet:pb-0"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenCol(isOpen ? "" : col.id)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between py-1 text-left text-xs font-extrabold tracking-wider text-white/95 uppercase tablet:pointer-events-none"
                    >
                      <span>{col.title}</span>
                      <ChevronDown
                        className={cn(
                          "h-4 w-4 text-white/75 transition-transform tablet:hidden",
                          isOpen && "rotate-180",
                        )}
                        aria-hidden="true"
                      />
                    </button>

                    <ul
                      className={cn(
                        "mt-2.5 space-y-2 text-sm text-white/80",
                        isOpen ? "block" : "hidden tablet:block",
                      )}
                    >
                      {col.links.map((item) => (
                        <li key={item.label}>
                          {item.external ? (
                            <a
                              href={item.href}
                              className="transition-colors hover:text-white hover:underline"
                            >
                              {item.label}
                            </a>
                          ) : (
                            <Link
                              href={item.href}
                              prefetch={false}
                              className="transition-colors hover:text-white hover:underline"
                            >
                              {item.label}
                            </Link>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}

              {/* Frosted Glass Quick-Access Panel */}
              <div className="flex flex-col justify-between rounded-[20px] border border-white/20 bg-white/10 p-5 backdrop-blur-md">
                <div>
                  <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-obsidian/35 px-3 py-1 text-[11px] font-bold text-white">
                    <span className="h-2 w-2 rounded-full bg-match-light" aria-hidden="true" />
                    <span>{isVerified ? "Workspace Aktif" : "9 Portal Resmi Indonesia"}</span>
                  </span>
                  <p className="mt-3 text-xs leading-relaxed text-white/85">
                    {isVerified
                      ? "Lanjutkan memantau lamaran aktif, tinjau skor kesiapan CV, atau cari loker baru yang cocok."
                      : isLoggedIn
                        ? "Selesaikan verifikasi email agar semua fitur AI CV Review, Pencarian Pintar, dan Tracker aktif."
                        : "Akses katalog lowongan resmi & pantau seluruh progres lamaranmu dalam satu workspace rapi."}
                  </p>
                </div>

                <Link
                  href={isVerified ? "/tracker" : isLoggedIn ? "/verify-email" : "/login"}
                  prefetch={isLoggedIn ? false : undefined}
                  className="mt-5 inline-flex items-center justify-between gap-2 rounded-full bg-white px-4 py-2.5 text-xs font-extrabold text-obsidian transition-transform hover:bg-cream active:scale-[0.98]"
                >
                  <span>
                    {isVerified
                      ? "Buka Tracker Lamaran"
                      : isLoggedIn
                        ? "Verifikasi Email"
                        : "Masuk dengan Google"}
                  </span>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-crimson text-white">
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </Link>
              </div>
            </nav>

            {/* Oversized Subtle Editorial Watermark */}
            <div
              aria-hidden="true"
              className="mt-8 select-none overflow-hidden text-center text-[clamp(2.4rem,9vw,7.5rem)] font-extrabold tracking-[-0.04em] leading-none text-white/[0.08]"
            >
              LATIH KARIR
            </div>

            {/* Bottom Legal Row — Clean Flat Centered 2-Line Stack on Mobile, Single Split Row on Tablet/Desktop */}
            <div className="mt-4 flex flex-col items-center justify-between gap-3 border-t border-white/15 pt-5 text-center text-[11.5px] text-white/75 tablet:flex-row tablet:gap-4 tablet:text-left tablet:text-xs">
              <span>&copy; 2026 Latih Karir. Seluruh hak cipta dilindungi.</span>
              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 tablet:justify-end tablet:gap-x-5 desktop:gap-x-6">
                <Link
                  href="/how-it-works"
                  className="whitespace-nowrap transition-colors hover:text-white hover:underline"
                >
                  Cara Kerja AI
                </Link>
                <Link
                  href="/pricing#faq"
                  className="whitespace-nowrap transition-colors hover:text-white hover:underline"
                >
                  Syarat &amp; Ketentuan
                </Link>
                <Link
                  href="/pricing#faq"
                  className="whitespace-nowrap transition-colors hover:text-white hover:underline"
                >
                  Kebijakan Privasi
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
