import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CatalogSectionServer } from "@/components/catalog/CatalogSectionServer";
import { CatalogSectionSkeleton } from "@/components/catalog/CatalogSkeletons";
import { formatPortalNamesList, PORTAL_COUNT } from "@/lib/catalog/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Katalog Lowongan Kerja — Latih Karir",
  description: `Jelajahi lowongan kerja lintas jenjang dari ${formatPortalNamesList("dan")}.`,
  alternates: { canonical: "/jobs" },
  openGraph: {
    title: "Katalog Lowongan Kerja — Latih Karir",
    description: `Filter ribuan lowongan aktif atau gunakan Pencarian Pintar AI dari ${PORTAL_COUNT} portal karier Indonesia.`,
    url: "/jobs",
  },
  twitter: {
    card: "summary_large_image",
    title: "Katalog Lowongan Kerja — Latih Karir",
    description: `Filter lowongan aktif atau gunakan Pencarian Pintar AI dari ${PORTAL_COUNT} portal karier Indonesia.`,
  },
};

export interface JobsCatalogPageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

export default function JobsCatalogPage({ searchParams }: JobsCatalogPageProps) {
  return (
    <div className="min-h-[70vh] bg-canvas-alt">
      {/* Crimson Editorial Band with Geometric Backdrop — Extended Height so Search Dock Straddles the Bottom Edge */}
      <section
        aria-label="Header Katalog Lowongan"
        className="relative overflow-hidden rounded-b-[32px] bg-[linear-gradient(135deg,#8A0000_0%,#C50000_48%,#E70000_100%)] text-white shadow-[0_22px_48px_rgba(140,0,0,0.2)]"
      >
        {/* Ambient Radial Highlights */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(640px_280px_at_88%_12%,rgba(255,255,255,0.2),transparent_64%),radial-gradient(480px_240px_at_10%_95%,rgba(20,20,20,0.28),transparent_65%)]"
        />
        {/* Subtle Dot Matrix */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.45)_1px,transparent_1px)] bg-[length:22px_22px] opacity-[0.1]"
        />
        {/* Signature Latih Karir Geometric SVG Backdrop (Diagonal Beams + Concentric Rings) */}
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 1440 280"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <g stroke="rgba(255, 255, 255, 0.11)" strokeWidth="1.2" fill="none">
            <line x1="-60" y1="280" x2="220" y2="0" />
            <line x1="160" y1="280" x2="440" y2="0" />
            <line x1="380" y1="280" x2="660" y2="0" />
            <line x1="880" y1="280" x2="1160" y2="0" />
            <line x1="1100" y1="280" x2="1380" y2="0" />
            <circle cx="1280" cy="64" r="96" />
            <circle cx="1280" cy="64" r="168" />
            <circle cx="1280" cy="64" r="240" strokeOpacity="0.55" />
          </g>
        </svg>

        <div className="relative z-10 mx-auto flex w-full max-w-[1440px] flex-col justify-between gap-4 px-4 pt-7 pb-24 tablet:flex-row tablet:items-end tablet:px-6 tablet:pt-9 tablet:pb-28 desktop:px-10">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/12 py-0.5 pr-3 pl-1.5 text-[11px] font-bold text-white backdrop-blur-sm">
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[9.5px] font-extrabold tracking-wider text-crimson uppercase">
                <span
                  className="h-1.5 w-1.5 rounded-full bg-crimson-bright"
                  aria-hidden="true"
                />
                LIVE
              </span>
              <span>{PORTAL_COUNT} Portal Resmi Indonesia</span>
            </div>
            <h1 className="mt-2.5 text-[28px] font-extrabold leading-tight tracking-[-0.03em] text-white tablet:text-[36px]">
              Katalog Lowongan Kerja
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/cv"
              prefetch={false}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-4.5 text-xs font-extrabold text-crimson shadow-[0_8px_20px_rgba(20,20,20,0.16)] transition-all hover:-translate-y-[1px] hover:bg-cream"
            >
              <span>Cek Kecocokan CV</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* Sculptural Overlapping Search Dock Centered Across Crimson Band Bottom Edge */}
      <section className="relative z-20 mx-auto -mt-[78px] w-full max-w-[1440px] px-4 pb-12 tablet:-mt-[84px] tablet:px-6 desktop:px-10">
        <Suspense fallback={<CatalogSectionSkeleton />}>
          <CatalogSectionServer searchParamsPromise={searchParams} />
        </Suspense>
      </section>
    </div>
  );
}
