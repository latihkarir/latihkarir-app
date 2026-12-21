import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CatalogSectionSkeleton } from "@/components/catalog/CatalogSkeletons";
import { HomeEditorialModules } from "@/components/catalog/HomeEditorialModules";
import { HomeFeaturedCatalogSection } from "@/components/catalog/HomeFeaturedCatalogSection";
import { HomeHeroSearch } from "@/components/catalog/HomeHeroSearch";
import { PORTAL_LOGO_MAP } from "@/components/ui/PortalBadge";
import { resolvePublicAppOrigin } from "@/lib/auth/client-config";
import { PORTAL_COUNT } from "@/lib/catalog/format";
import { getCachedCatalogFacets, searchParamsRecordToUrlParams } from "@/lib/catalog/query";
import { buildPublicMetadata, buildWebsiteJsonLd, serializeJsonLd } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPublicMetadata({
  title: "Latih Karir — Cari Lowongan Kerja Resmi 9 Portal Indonesia",
  description: `Temukan lowongan kerja resmi lintas jenjang dari ${PORTAL_COUNT} portal karier Indonesia, evaluasi CV berbasis AI, dan pantau lamaran dalam satu platform.`,
  path: "/",
  ogTitle: "Latih Karir — Temukan Loker Resmi. Lebih Cepat, Tanpa Ribet.",
  ogDescription: `Katalog lowongan kerja lintas jenjang dari ${PORTAL_COUNT} portal Indonesia, evaluasi CV AI 4 bagian, dan pelacak lamaran pribadi.`,
  twitterTitle: "Latih Karir — Temukan Loker Resmi. Lebih Cepat, Tanpa Ribet.",
  twitterDescription: `Katalog lowongan kerja dari ${PORTAL_COUNT} portal Indonesia, AI CV Review, dan tracker lamaran.`,
});

const MARQUEE_PORTALS = Object.entries(PORTAL_LOGO_MAP);

export interface PublicLandingPageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

export default async function PublicLandingPage({ searchParams }: PublicLandingPageProps) {
  const resolvedParams = searchParams ? await searchParams : {};
  const urlParams = searchParamsRecordToUrlParams(resolvedParams);
  const queryKeys = Array.from(urlParams.keys()).filter(
    (k) =>
      [
        "q",
        "cluster",
        "type",
        "level",
        "mode",
        "source",
        "city",
        "featured",
        "has_salary",
        "posted_days",
        "sort",
      ].includes(k) ||
      (k === "tab" && urlParams.get("tab") === "ai"),
  );

  if (queryKeys.length > 0) {
    const qs = urlParams.toString();
    redirect(qs ? `/jobs?${qs}` : "/jobs");
  }

  const facets = await getCachedCatalogFacets().catch(() => null);
  const totalActive = facets?.totalActive ?? 0;

  const headerStore = await headers();
  const cspNonce = headerStore.get("x-nonce") ?? undefined;
  const websiteJsonLd = serializeJsonLd(buildWebsiteJsonLd(resolvePublicAppOrigin()));

  return (
    <div className="bg-canvas-alt">
      <script
        type="application/ld+json"
        nonce={cspNonce}
        // biome-ignore lint/security/noDangerouslySetInnerHtml: serializeJsonLd escapes script-breaking characters
        dangerouslySetInnerHTML={{ __html: websiteJsonLd }}
      />
      {/* SECTION 1: CRIMSON EDITORIAL SPLIT-STAGE HERO */}
      <section aria-label="Pencarian Lowongan Kerja" className="bg-canvas-alt pb-3">
        <div className="relative overflow-hidden rounded-b-[28px] bg-[linear-gradient(155deg,#990000_0%,#D60000_42%,#E70000_76%,#AD0000_100%)] text-white shadow-[0_22px_46px_rgba(197,0,0,0.18)]">
          {/* Subtle Radial Light + Dot Pattern Overlays */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(640px_320px_at_88%_12%,rgba(255,255,255,0.16),transparent_65%),radial-gradient(520px_280px_at_10%_92%,rgba(20,20,20,0.18),transparent_62%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.55)_1px,transparent_1px)] bg-[length:24px_24px] opacity-[0.12]"
          />

          {/* Architectural Geometric SVG Backdrop */}
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full opacity-95"
            viewBox="0 0 1440 640"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
          >
            <g stroke="rgba(255, 255, 255, 0.09)" strokeWidth="1" fill="none">
              <line x1="-120" y1="640" x2="520" y2="0" />
              <line x1="160" y1="640" x2="800" y2="0" />
              <line x1="440" y1="640" x2="1080" y2="0" />
              <line x1="720" y1="640" x2="1360" y2="0" />
              <line x1="1000" y1="640" x2="1640" y2="0" />
              <circle cx="1140" cy="270" r="160" />
              <circle cx="1140" cy="270" r="250" />
              <circle cx="1140" cy="270" r="350" />
              <circle cx="1140" cy="270" r="460" />
            </g>
            <path d="M840 0L1440 0L1440 340L1060 640L640 640Z" fill="rgba(255, 255, 255, 0.055)" />
            <path d="M0 440C280 390 480 510 780 640L0 640Z" fill="rgba(110, 0, 0, 0.18)" />
          </svg>

          <div className="relative z-10 mx-auto w-full max-w-[1440px] px-4 py-8 tablet:px-6 tablet:py-9 desktop:px-10 desktop:py-10">
            <div className="grid grid-cols-1 items-center gap-8 desktop:grid-cols-[1.22fr_0.78fr] desktop:gap-9">
              {/* Left Editorial & Sculptural Command Search Dock */}
              <div className="min-w-0">
                <div className="inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-full border border-white/30 bg-white/14 py-1 pr-3 pl-1.5 text-[11px] font-bold text-white shadow-[0_8px_20px_rgba(100,0,0,0.16)] backdrop-blur-sm min-[375px]:gap-2 min-[375px]:pr-3.5 min-[375px]:text-[12px] tablet:text-[12.5px]">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-crimson">
                    <span
                      className="h-[6px] w-[6px] rounded-full bg-crimson-bright shadow-[0_0_0_3px_rgba(231,0,0,0.2)]"
                      aria-hidden="true"
                    />
                    <span>LIVE</span>
                  </span>
                  <span className="font-bold text-white">
                    {totalActive > 0 ? (
                      <>
                        <strong className="tnum-strict font-extrabold">
                          {totalActive.toLocaleString("id-ID")}
                        </strong>{" "}
                        Loker Aktif di Seluruh Indonesia
                      </>
                    ) : (
                      <>Agregasi {PORTAL_COUNT} Portal Karier Resmi Indonesia</>
                    )}
                  </span>
                </div>

                <h1 className="mt-4 text-[28px] font-extrabold leading-[1.12] tracking-[-0.03em] text-white min-[375px]:mt-5 min-[375px]:text-[32px] tablet:text-[44px] desktop:text-[50px]">
                  Temukan Loker Resmi.
                  <span className="mt-1.5 block text-white/95">
                    Lebih Cepat,{" "}
                    <mark className="inline-block rounded-[14px_6px_14px_6px] bg-white px-3.5 pt-[1px] pb-[4px] text-crimson shadow-[0_10px_26px_rgba(100,0,0,0.22)]">
                      Tanpa Ribet.
                    </mark>
                  </span>
                </h1>

                <p className="mt-4 max-w-[560px] text-sm leading-relaxed text-white/88 tablet:text-[15.5px]">
                  Cari posisi impianmu dengan{" "}
                  <strong className="font-bold text-white">filter presisi</strong> atau ketik{" "}
                  <strong className="font-bold text-white">bahasa sehari-hari</strong> &mdash;
                  langsung diarahkan ke halaman lamar resmi perusahaan.
                </p>

                <HomeHeroSearch />
              </div>

              {/* Right Editorial Layered Spotlight + Sculptural 9-Portal Folder-Tab Marquee Dock */}
              <aside
                aria-label="Sorotan Kandidat Latih Karir"
                className="flex min-w-0 flex-col gap-4"
              >
                {/* Sculptural Asymmetric Beveled Photo Frame (Desktop & Tablet) */}
                <div className="group relative hidden pt-1.5 desktop:block">
                  {/* Subtle Dot Matrix Top-Left Accent */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-1.5 -left-1.5 z-0 h-[108px] w-[108px] bg-[radial-gradient(rgba(255,255,255,0.42)_1.5px,transparent_1.5px)] bg-[length:12px_12px] [mask-image:radial-gradient(circle_at_24%_24%,#000_0%,transparent_72%)]"
                  />
                  {/* Tilted Translucent Backing Card */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-[4px_2px_6px] z-0 rotate-[1.6deg] rounded-[32px_16px_32px_18px] border border-white/34 bg-gradient-to-br from-white/22 to-white/6 transition-transform duration-300 group-hover:rotate-[0.8deg]"
                  />

                  {/* Main Asymmetric Beveled Photo Frame */}
                  <div className="relative z-10 overflow-hidden rounded-[32px_14px_32px_18px] border-2 border-white/35 bg-obsidian shadow-[0_28px_56px_rgba(60,0,0,0.34),0_0_0_1px_rgba(255,255,255,0.35)]">
                    {/* biome-ignore lint/performance/noImgElement: static local hero editorial photo */}
                    <img
                      src="/images/genz-jobsearch.jpg"
                      alt="Kandidat muda mencari lowongan kerja secara modern"
                      className="aspect-[4/3.15] w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                    />
                    <div
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-obsidian/70 via-transparent to-obsidian/10"
                      aria-hidden="true"
                    />

                    {/* Sculpted Top-Right White Corner Cutout with Dual Concave Fillets */}
                    <div
                      className="pointer-events-none absolute -top-[1px] -right-[1px] z-20"
                      aria-hidden="true"
                    >
                      <svg
                        className="absolute top-0 -left-[15px] block h-4 w-4"
                        viewBox="0 0 18 18"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path d="M18 0H0C9.94 0 18 8.06 18 18V0Z" fill="#FFFFFF" />
                      </svg>
                      <div className="inline-flex h-[30px] items-center gap-[7px] rounded-bl-[16px] bg-white pr-[13px] pl-[12px] text-[10.5px] font-extrabold tracking-[0.04em] text-crimson uppercase whitespace-nowrap">
                        <span className="h-[7px] w-[7px] shrink-0 rounded-full bg-crimson-bright shadow-[0_0_0_3px_rgba(231,0,0,0.2)]" />
                        <span>Kandidat Aktif</span>
                      </div>
                      <svg
                        className="absolute right-0 -bottom-[15px] block h-4 w-4"
                        viewBox="0 0 18 18"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path d="M18 0H0C9.94 0 18 8.06 18 18V0Z" fill="#FFFFFF" />
                      </svg>
                    </div>

                    {/* Floating Candidate Proof Ticker */}
                    <div className="absolute inset-x-3.5 bottom-3.5 z-20 flex items-center justify-between gap-3 rounded-[14px_14px_26px_12px] border border-white bg-white/96 p-2.5 text-ink shadow-elevated backdrop-blur-md">
                      <div className="flex min-w-0 items-center gap-2.5">
                        {/* biome-ignore lint/performance/noImgElement: static local candidate avatar */}
                        <img
                          src="/images/user-avatar.jpg"
                          alt="Avatar pencari kerja Rani"
                          className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-crimson-bright/80"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[12px] font-extrabold text-ink">
                            Rani &middot; UI/UX Designer
                          </p>
                          <p className="truncate text-[11px] text-ink-muted">
                            Dipanggil interview GoTo &middot; 12m lalu
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-match-border bg-match-soft px-2.5 py-1 text-[11px] font-extrabold text-match">
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-match-bright"
                          aria-hidden="true"
                        />
                        <span>Interview</span>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Sculptural Folder-Tab 9-Portal Marquee Dock (Matches Prototype Right-Stage) */}
                <section
                  className="flex flex-col items-stretch"
                  aria-label="Sumber 9 Portal Partner"
                >
                  <div className="relative z-10 -mb-[1px] flex items-end leading-none">
                    <div className="inline-flex h-[28px] items-center gap-[7px] rounded-t-[11px] bg-[#EDEDED] pr-[13px] pl-[11px] text-[10.5px] font-extrabold tracking-[0.06em] text-crimson uppercase whitespace-nowrap">
                      <span
                        className="h-[7px] w-[7px] shrink-0 rounded-full bg-crimson-bright shadow-[0_0_0_3px_rgba(231,0,0,0.2)]"
                        aria-hidden="true"
                      />
                      <strong>{PORTAL_COUNT} Portal</strong>
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        className="shrink-0 text-crimson-bright"
                        aria-hidden="true"
                      >
                        <path
                          d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9M19.1 4.9c3.9 3.9 3.9 10.3 0 14.2M8.5 15.5a5 5 0 0 1 0-7M15.5 8.5a5 5 0 0 1 0 7"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                        <circle cx="12" cy="12" r="2" fill="currentColor" />
                      </svg>
                    </div>
                    <svg
                      className="-ml-[1px] block h-[14px] w-[14px] shrink-0"
                      viewBox="0 0 18 18"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path d="M0 0V18H18C8.06 18 0 9.94 0 0Z" fill="#EDEDED" />
                    </svg>
                  </div>

                  {/* Pure-White Dot-Grid Marquee Body */}
                  <div className="relative overflow-hidden rounded-[0_20px_20px_20px] border border-white bg-[radial-gradient(rgba(20,20,20,0.055)_1px,transparent_1px)] bg-[length:14px_14px] bg-white px-[10px] py-[11px] shadow-[0_20px_42px_rgba(60,0,0,0.24),inset_0_1px_0_#FFFFFF]">
                    <div className="overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_48px,black_calc(100%-48px),transparent)]">
                      <div className="flex w-max animate-marquee items-center">
                        {(["a", "b"] as const).flatMap((pass) =>
                          MARQUEE_PORTALS.map(([key, portal]) => (
                            <div
                              key={`${key}-${pass}`}
                              title={portal.label}
                              className="group/tile relative inline-flex h-[36px] shrink-0 items-center justify-center rounded-[10px] px-[22px] transition-colors hover:bg-crimson-bright/6"
                            >
                              {/* biome-ignore lint/performance/noImgElement: static local portal logo */}
                              <img
                                src={portal.src}
                                alt={`Logo ${portal.label}`}
                                loading="eager"
                                decoding="async"
                                className="h-[21px] max-w-[96px] object-contain opacity-95 transition-transform duration-200 group-hover/tile:-translate-y-0.5 group-hover/tile:scale-105"
                              />
                              {/* Crimson Diamond Divider */}
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute top-1/2 -right-[2px] h-[4.5px] w-[4.5px] -translate-y-1/2 rotate-45 rounded-[1px] bg-crimson-bright/35"
                              />
                            </div>
                          )),
                        )}
                      </div>
                    </div>
                  </div>
                </section>
              </aside>
            </div>
          </div>
        </div>
      </section>
      {/* SECTION 2: LOWONGAN KERJA TERKURASI */}
      <section
        id="loker-terbaru"
        aria-label="Lowongan Kerja Terkurasi"
        className="mx-auto w-full max-w-[1440px] px-4 py-12 tablet:px-6 tablet:py-16 desktop:px-10"
      >
        <div className="mb-6 flex flex-col justify-between gap-3 tablet:flex-row tablet:items-end">
          <div>
            <span className="inline-block text-[11px] font-extrabold tracking-[0.14em] text-crimson uppercase">
              LOWONGAN TERBARU PILIHAN
            </span>
            <h2 className="mt-1.5 text-2xl font-extrabold tracking-[-0.025em] text-ink tablet:text-3xl">
              Lowongan Kerja Terkurasi
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Pilih bidang karier atau telusuri seluruh filter presisi di halaman katalog.
            </p>
          </div>

          <Link
            href="/jobs"
            className="inline-flex w-fit items-center gap-1.5 text-sm font-extrabold text-crimson transition-colors hover:text-crimson-dark"
          >
            <span>Buka Semua Filter di Katalog</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <Suspense fallback={<CatalogSectionSkeleton />}>
          <HomeFeaturedCatalogSection />
        </Suspense>
      </section>

      {/* SECTION 3: FEATURED COMPANIES, DARK OBSIDIAN TOOLKIT, & TABBED DIRECTORY */}
      <HomeEditorialModules />
    </div>
  );
}
