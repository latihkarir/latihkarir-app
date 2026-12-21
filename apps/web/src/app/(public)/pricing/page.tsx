import { CREDIT_MISSIONS, CREDIT_PACKAGES } from "@lamarin/db";
import { ArrowRight, Check, Clock, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  PricingCalculator,
  type PricingCalculatorTariffs,
} from "@/components/pricing/PricingCalculator";
import { resolveEffectiveAiCreditCosts } from "@/lib/ai/runtime-config";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Harga & Paket Kredit Transparan — Latih Karir",
  description:
    "Satu saldo Kredit aktif selamanya tanpa langganan. Katalog lowongan, pelacak lamaran, dan surat lamaran gratis 0 Kredit — isi Kredit hanya saat butuh fitur AI.",
  alternates: { canonical: "/pricing" },
  openGraph: {
    title: "Harga & Paket Kredit Transparan — Latih Karir",
    description:
      "Simulasi kebutuhan Kredit dan pilih paket paling hemat untuk AI CV Review, AI CV Builder, dan AI Search di Latih Karir.",
    url: "/pricing",
  },
  twitter: {
    card: "summary_large_image",
    title: "Harga & Paket Kredit — Latih Karir",
    description:
      "Satu saldo Kredit aktif selamanya tanpa langganan bulanan. Bonus +20 Kredit untuk akun baru.",
  },
};

function formatIdr(amount: number): string {
  return `Rp ${amount.toLocaleString("id-ID")}`;
}

export default async function HargaPage() {
  const creditCosts = await resolveEffectiveAiCreditCosts();
  const welcomeBonus = CREDIT_MISSIONS.SIGNUP_VERIFIED + CREDIT_MISSIONS.COMPLETE_PROFILE;

  const miniPkg = CREDIT_PACKAGES.mini;
  const starterPkg = CREDIT_PACKAGES.starter;
  const pejuangPkg = CREDIT_PACKAGES.pejuang;
  const alloutPkg = CREDIT_PACKAGES.allout;

  const baseUnitPrice = miniPkg.pricePerCreditIdr;
  const calcSavingsPct = (unitPrice: number) =>
    baseUnitPrice > unitPrice ? Math.round(((baseUnitPrice - unitPrice) / baseUnitPrice) * 100) : 0;
  const starterSavingsPct = calcSavingsPct(starterPkg.pricePerCreditIdr);
  const pejuangSavingsPct = calcSavingsPct(pejuangPkg.pricePerCreditIdr);
  const alloutSavingsPct = calcSavingsPct(alloutPkg.pricePerCreditIdr);

  const tariffs: PricingCalculatorTariffs = {
    cvBuilder: creditCosts.CV_BUILDER,
    cvReview: creditCosts.CV_REVIEW,
    deepMatch: creditCosts.DEEP_MATCH,
    nlSearch: creditCosts.NL_SEARCH,
    welcomeBonus,
    starterCredits: starterPkg.credits,
    starterPriceIdr: starterPkg.priceIdr,
    pejuangCredits: pejuangPkg.credits,
    pejuangPriceIdr: pejuangPkg.priceIdr,
    alloutCredits: alloutPkg.credits,
    alloutPriceIdr: alloutPkg.priceIdr,
  };

  return (
    <div className="bg-canvas-alt">
      {/* SECTION 1: ARCHITECTURAL PRICING STAGE */}
      <section id="paket-kredit" className="pt-6 pb-8 sm:pt-8 sm:pb-10">
        <div className="mx-auto w-full max-w-[1320px] px-4 sm:px-6">
          {/* Crimson Hero Banner */}
          <div className="bg-crimson-hero relative overflow-hidden rounded-[24px] p-6 text-white shadow-crimson sm:p-8 desktop:p-10">
            <svg
              className="pointer-events-none absolute inset-0 h-full w-full"
              viewBox="0 0 1440 360"
              preserveAspectRatio="xMidYMid slice"
              aria-hidden="true"
            >
              <g stroke="rgba(255, 255, 255, 0.1)" strokeWidth="1" fill="none">
                <line x1="-60" y1="360" x2="300" y2="0" />
                <line x1="220" y1="360" x2="580" y2="0" />
                <line x1="880" y1="360" x2="1240" y2="0" />
                <circle cx="1280" cy="80" r="140" />
                <circle cx="1280" cy="80" r="230" />
              </g>
              <path d="M980 0L1440 0L1440 240L1180 360L840 360Z" fill="rgba(255, 255, 255, 0.05)" />
            </svg>

            <div className="relative grid grid-cols-1 items-center gap-6 desktop:grid-cols-12">
              <div className="desktop:col-span-7">
                <span className="inline-flex items-center rounded-full border border-white/25 bg-white/12 px-3 py-1 text-[11px] font-extrabold tracking-[0.12em] uppercase">
                  Harga Kredit Transparan
                </span>
                <h1 className="mt-3.5 text-3xl font-extrabold tracking-tight sm:text-4xl desktop:text-[44px] desktop:leading-[1.1]">
                  Satu Saldo Kredit. Aktif Selamanya.
                </h1>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/85 sm:text-base">
                  Cari loker, tracker &amp; template surat gratis 0 Kredit. Isi Kredit hanya saat
                  kamu butuh fitur AI.
                </p>
              </div>

              {/* Welcome Bonus Card */}
              <aside
                aria-label="Bonus Akun Baru Gratis"
                className="rounded-[20px] border border-white/20 bg-obsidian/35 p-5 backdrop-blur-md desktop:col-span-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold tracking-[0.12em] text-white/80 uppercase">
                    Coba Tanpa Bayar
                  </span>
                  <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-extrabold text-cream">
                    Rp 0
                  </span>
                </div>
                <div className="mt-2 text-3xl font-extrabold tracking-tight text-white">
                  +<span className="tnum-strict">{welcomeBonus}</span> Kredit
                </div>
                <p className="mt-1 text-xs text-white/80">
                  +{CREDIT_MISSIONS.SIGNUP_VERIFIED} Daftar Akun · +
                  {CREDIT_MISSIONS.COMPLETE_PROFILE} Lengkapi Profil
                </p>
                <Link
                  href="/register"
                  className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-white px-4 text-sm font-extrabold text-crimson transition-colors hover:bg-cream"
                >
                  <span>Klaim Gratis</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </aside>
            </div>
          </div>

          {/* 4 Main Tier Cards — Aligned with /credits (Mini, Starter, Pejuang Kerja, All-Out Karier) */}
          <div className="mt-[26px] grid grid-cols-1 items-stretch gap-5 tablet:grid-cols-2 desktop:grid-cols-4">
            {/* Tier 0: Paket Mini */}
            <article className="relative flex flex-col overflow-hidden rounded-[24px] border border-[#E4E6EB] bg-white shadow-[0_12px_30px_rgba(20,20,20,0.05)] transition-all duration-200 hover:-translate-y-[3px] hover:shadow-[0_18px_38px_rgba(20,20,20,0.09)]">
              <div className="relative overflow-hidden rounded-t-[23px] bg-[#F8F9FA] px-[22px] pt-[22px] pb-[20px]">
                <div className="relative z-10 mb-[14px] flex items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-full border border-[#E4E6EB] bg-white px-2.5 py-1 text-[10.5px] font-extrabold tracking-[0.04em] text-[#52525B] uppercase">
                    COBA CEPAT
                  </span>
                  <span className="inline-flex shrink-0 items-baseline gap-1 rounded-full border border-[#E4E6EB] bg-white px-[11px] py-[5px] text-xs font-bold whitespace-nowrap text-[#52525B]">
                    <strong className="tnum-strict text-[15px] font-extrabold text-[#141414]">
                      {miniPkg.credits}
                    </strong>{" "}
                    Kredit
                  </span>
                </div>
                <h2 className="relative z-10 text-[18px] font-extrabold tracking-[-0.015em] text-[#141414]">
                  {miniPkg.name}
                </h2>
                <div className="relative z-10 mt-2 flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-[28px] font-extrabold leading-[1.08] tracking-[-0.025em] text-[#141414]">
                    {formatIdr(miniPkg.priceIdr)}
                  </span>
                  <span className="text-xs font-bold text-[#71717A]">
                    {formatIdr(miniPkg.pricePerCreditIdr)} / kredit
                  </span>
                </div>
              </div>

              <div className="h-[1px] border-t border-[#E4E6EB]" aria-hidden="true" />

              <div className="flex flex-1 flex-col px-[22px] pt-[18px] pb-[22px]">
                <div className="rounded-[12px] border border-[#E4E6EB] bg-[#F8F9FA] px-3 py-2.5">
                  <div className="flex items-center justify-between text-[11.5px] font-bold text-[#52525B]">
                    <span>Nilai Dasar</span>
                    <strong className="tnum-strict font-extrabold text-[#141414]">1.0x</strong>
                  </div>
                  <div className="mt-[7px] h-[5px] overflow-hidden rounded-full bg-[#E4E6EB]">
                    <span
                      className="block h-full rounded-full bg-[#71717A]"
                      style={{ width: "36%" }}
                    />
                  </div>
                </div>

                <ul className="mt-4 mb-5 flex flex-col gap-[11px] text-[13px] font-semibold leading-[1.4] text-[#3F3F46]">
                  <li className="flex items-start gap-[9px]">
                    <span className="mt-[1px] inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FEF2F2] text-[#C50000]">
                      <Check className="h-3 w-3 stroke-[2.6]" aria-hidden="true" />
                    </span>
                    <span>
                      <strong className="font-extrabold text-[#141414]">
                        3x Cari Bahasa Sendiri
                      </strong>{" "}
                      ({creditCosts.NL_SEARCH * 3} Kredit) — atau
                    </span>
                  </li>
                  <li className="flex items-start gap-[9px]">
                    <span className="mt-[1px] inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FEF2F2] text-[#C50000]">
                      <Check className="h-3 w-3 stroke-[2.6]" aria-hidden="true" />
                    </span>
                    <span>
                      <strong className="font-extrabold text-[#141414]">
                        6x Saran Taktis Lamaran
                      </strong>{" "}
                      ({creditCosts.DEEP_MATCH * 6} Kredit)
                    </span>
                  </li>
                  <li className="flex items-start gap-[9px]">
                    <span className="mt-[1px] inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FEF2F2] text-[#C50000]">
                      <Check className="h-3 w-3 stroke-[2.6]" aria-hidden="true" />
                    </span>
                    <span>QRIS &amp; E-Wallet instan</span>
                  </li>
                </ul>

                <Link
                  href="/credits"
                  className="mt-auto inline-flex h-[44px] w-full items-center justify-center gap-1.5 rounded-[12px] border border-[#E4E6EB] bg-white px-4 text-[13.5px] font-extrabold text-[#141414] transition-colors hover:border-[#141414] hover:bg-[#F8F9FA]"
                >
                  <span>Pilih Paket Mini &rarr;</span>
                </Link>
              </div>
            </article>

            {/* Tier 1: Paket Starter */}
            <article className="relative flex flex-col overflow-hidden rounded-[24px] border border-[#E4E6EB] bg-white shadow-[0_12px_30px_rgba(20,20,20,0.05)] transition-all duration-200 hover:-translate-y-[3px] hover:shadow-[0_18px_38px_rgba(20,20,20,0.09)]">
              <div className="relative overflow-hidden rounded-t-[23px] bg-[#F8F9FA] px-[22px] pt-[22px] pb-[20px]">
                <div className="relative z-10 mb-[14px] flex items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-full border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 text-[10.5px] font-extrabold tracking-[0.04em] text-[#C50000]">
                    Hemat {starterSavingsPct}%
                  </span>
                  <span className="inline-flex shrink-0 items-baseline gap-1 rounded-full border border-[#E4E6EB] bg-white px-[11px] py-[5px] text-xs font-bold whitespace-nowrap text-[#52525B]">
                    <strong className="tnum-strict text-[15px] font-extrabold text-[#141414]">
                      {starterPkg.credits}
                    </strong>{" "}
                    Kredit
                  </span>
                </div>
                <h2 className="relative z-10 text-[18px] font-extrabold tracking-[-0.015em] text-[#141414]">
                  {starterPkg.name}
                </h2>
                <div className="relative z-10 mt-2 flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-[28px] font-extrabold leading-[1.08] tracking-[-0.025em] text-[#141414]">
                    {formatIdr(starterPkg.priceIdr)}
                  </span>
                  <span className="text-xs font-bold text-[#71717A]">
                    {formatIdr(starterPkg.pricePerCreditIdr)} / kredit
                  </span>
                </div>
              </div>

              <div className="h-[1px] border-t border-[#E4E6EB]" aria-hidden="true" />

              <div className="flex flex-1 flex-col px-[22px] pt-[18px] pb-[22px]">
                <div className="rounded-[12px] border border-[#E4E6EB] bg-[#F8F9FA] px-3 py-2.5">
                  <div className="flex items-center justify-between text-[11.5px] font-bold text-[#52525B]">
                    <span>Lebih Hemat</span>
                    <strong className="tnum-strict font-extrabold text-[#141414]">
                      {(baseUnitPrice / starterPkg.pricePerCreditIdr).toFixed(1)}x
                    </strong>
                  </div>
                  <div className="mt-[7px] h-[5px] overflow-hidden rounded-full bg-[#E4E6EB]">
                    <span
                      className="block h-full rounded-full bg-[#71717A]"
                      style={{ width: "52%" }}
                    />
                  </div>
                </div>

                <ul className="mt-4 mb-5 flex flex-col gap-[11px] text-[13px] font-semibold leading-[1.4] text-[#3F3F46]">
                  <li className="flex items-start gap-[9px]">
                    <span className="mt-[1px] inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FEF2F2] text-[#C50000]">
                      <Check className="h-3 w-3 stroke-[2.6]" aria-hidden="true" />
                    </span>
                    <span>
                      <strong className="font-extrabold text-[#141414]">
                        1x Cek &amp; Bedah CV
                      </strong>{" "}
                      Lengkap ({creditCosts.CV_REVIEW} Kredit)
                    </span>
                  </li>
                  <li className="flex items-start gap-[9px]">
                    <span className="mt-[1px] inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FEF2F2] text-[#C50000]">
                      <Check className="h-3 w-3 stroke-[2.6]" aria-hidden="true" />
                    </span>
                    <span>
                      <strong className="font-extrabold text-[#141414]">
                        1x Cari Bahasa Sendiri
                      </strong>{" "}
                      ({creditCosts.NL_SEARCH} Kredit)
                    </span>
                  </li>
                  <li className="flex items-start gap-[9px]">
                    <span className="mt-[1px] inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FEF2F2] text-[#C50000]">
                      <Check className="h-3 w-3 stroke-[2.6]" aria-hidden="true" />
                    </span>
                    <span>Aktif selamanya + garansi refund 100%</span>
                  </li>
                </ul>

                <Link
                  href="/credits"
                  className="mt-auto inline-flex h-[44px] w-full items-center justify-center gap-1.5 rounded-[12px] border border-[#E4E6EB] bg-white px-4 text-[13.5px] font-extrabold text-[#141414] transition-colors hover:border-[#141414] hover:bg-[#F8F9FA]"
                >
                  <span>Pilih Paket Starter &rarr;</span>
                </Link>
              </div>
            </article>

            {/* Tier 2: Paket Pejuang Kerja (Featured Full Dark Obsidian Card) */}
            <article className="relative flex flex-col overflow-hidden rounded-[24px] border border-[#141414] bg-[#141414] text-white shadow-[0_24px_48px_rgba(20,20,20,0.24)] transition-all duration-200 hover:shadow-[0_28px_52px_rgba(20,20,20,0.28)] desktop:-translate-y-2 desktop:hover:-translate-y-2.5">
              <div className="relative overflow-hidden rounded-t-[23px] bg-[linear-gradient(135deg,#141414_0%,#260B0B_58%,#6B0000_100%)] px-[22px] pt-[22px] pb-[20px]">
                <svg
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  viewBox="0 0 420 180"
                  preserveAspectRatio="xMidYMid slice"
                  aria-hidden="true"
                >
                  <g stroke="rgba(255, 255, 255, 0.08)" strokeWidth="1" fill="none">
                    <line x1="-20" y1="180" x2="140" y2="0" />
                    <line x1="100" y1="180" x2="260" y2="0" />
                    <line x1="220" y1="180" x2="380" y2="0" />
                    <circle cx="360" cy="36" r="68" />
                    <circle cx="360" cy="36" r="112" />
                  </g>
                </svg>

                <div className="relative z-10 mb-[14px] flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center rounded-full bg-[#C50000] px-2.5 py-1 text-[10.5px] font-extrabold tracking-[0.05em] text-white uppercase">
                      PALING DIPILIH
                    </span>
                    <span className="inline-flex items-center rounded-full border border-white/22 bg-white/12 px-2.5 py-1 text-[10.5px] font-extrabold tracking-[0.04em] text-[#FCA5A5]">
                      Hemat {pejuangSavingsPct}%
                    </span>
                  </div>
                  <span className="inline-flex shrink-0 items-baseline gap-1 rounded-full border border-white/24 bg-white/14 px-[11px] py-[5px] text-xs font-bold whitespace-nowrap text-white/86">
                    <strong className="tnum-strict text-[15px] font-extrabold text-white">
                      {pejuangPkg.credits}
                    </strong>{" "}
                    Kredit
                  </span>
                </div>
                <h2 className="relative z-10 text-[18px] font-extrabold tracking-[-0.015em] text-white">
                  {pejuangPkg.name}
                </h2>
                <div className="relative z-10 mt-2 flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-[28px] font-extrabold leading-[1.08] tracking-[-0.025em] text-white">
                    {formatIdr(pejuangPkg.priceIdr)}
                  </span>
                  <span className="text-xs font-bold text-white/72">
                    {formatIdr(pejuangPkg.pricePerCreditIdr)} / kredit
                  </span>
                </div>
              </div>

              <div className="h-[1px] border-t border-white/12" aria-hidden="true" />

              <div className="flex flex-1 flex-col px-[22px] pt-[18px] pb-[22px]">
                <div className="rounded-[12px] border border-white/12 bg-white/[0.06] px-3 py-2.5">
                  <div className="flex items-center justify-between text-[11.5px] font-bold text-white/74">
                    <span>Lebih Hemat</span>
                    <strong className="tnum-strict font-extrabold text-[#FCA5A5]">
                      {(baseUnitPrice / pejuangPkg.pricePerCreditIdr).toFixed(1)}x
                    </strong>
                  </div>
                  <div className="mt-[7px] h-[5px] overflow-hidden rounded-full bg-white/14">
                    <span
                      className="block h-full rounded-full bg-[#E70000]"
                      style={{ width: "76%" }}
                    />
                  </div>
                </div>

                <ul className="mt-4 mb-5 flex flex-col gap-[11px] text-[13px] font-semibold leading-[1.4] text-white/88">
                  <li className="flex items-start gap-[9px]">
                    <span className="mt-[1px] inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[rgba(231,0,0,0.22)] text-[#FCA5A5]">
                      <Check className="h-3 w-3 stroke-[2.6]" aria-hidden="true" />
                    </span>
                    <span>
                      <strong className="font-extrabold text-white">2x Cek &amp; Bedah CV</strong>{" "}
                      Lengkap ({creditCosts.CV_REVIEW * 2} Kredit)
                    </span>
                  </li>
                  <li className="flex items-start gap-[9px]">
                    <span className="mt-[1px] inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[rgba(231,0,0,0.22)] text-[#FCA5A5]">
                      <Check className="h-3 w-3 stroke-[2.6]" aria-hidden="true" />
                    </span>
                    <span>
                      <strong className="font-extrabold text-white">
                        Sisa {pejuangPkg.credits - creditCosts.CV_REVIEW * 2} Kredit
                      </strong>{" "}
                      untuk AI Search &amp; Saran Taktis
                    </span>
                  </li>
                  <li className="flex items-start gap-[9px]">
                    <span className="mt-[1px] inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[rgba(231,0,0,0.22)] text-[#FCA5A5]">
                      <Check className="h-3 w-3 stroke-[2.6]" aria-hidden="true" />
                    </span>
                    <span>Ideal untuk melamar ke 2&ndash;3 bidang berbeda</span>
                  </li>
                </ul>

                <Link
                  href="/credits"
                  className="mt-auto inline-flex h-[44px] w-full items-center justify-center gap-1.5 rounded-[12px] bg-[#C50000] px-4 text-[13.5px] font-extrabold text-white shadow-[0_8px_18px_rgba(197,0,0,0.32)] transition-colors hover:bg-[#A80000]"
                >
                  <span>Pilih Pejuang Kerja &rarr;</span>
                </Link>
              </div>
            </article>

            {/* Tier 3: Paket All-Out Karier (Best Value) */}
            <article className="relative flex flex-col overflow-hidden rounded-[24px] border border-[#FECACA] bg-white shadow-[0_12px_30px_rgba(20,20,20,0.05)] transition-all duration-200 hover:-translate-y-[3px] hover:shadow-[0_18px_38px_rgba(20,20,20,0.09)]">
              <div className="relative overflow-hidden rounded-t-[23px] bg-[linear-gradient(135deg,#FFF5F5_0%,#FEE2E2_100%)] px-[22px] pt-[22px] pb-[20px]">
                <div className="relative z-10 mb-[14px] flex items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-full border border-[#FECACA] bg-white px-2.5 py-1 text-[10.5px] font-extrabold tracking-[0.04em] text-[#C50000] uppercase">
                    HEMAT {alloutSavingsPct}%
                  </span>
                  <span className="inline-flex shrink-0 items-baseline gap-1 rounded-full border border-[#C50000] bg-[#C50000] px-[11px] py-[5px] text-xs font-bold whitespace-nowrap text-white/90">
                    <strong className="tnum-strict text-[15px] font-extrabold text-white">
                      {alloutPkg.credits}
                    </strong>{" "}
                    Kredit
                  </span>
                </div>
                <h2 className="relative z-10 text-[18px] font-extrabold tracking-[-0.015em] text-[#141414]">
                  {alloutPkg.name}
                </h2>
                <div className="relative z-10 mt-2 flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-[28px] font-extrabold leading-[1.08] tracking-[-0.025em] text-[#141414]">
                    {formatIdr(alloutPkg.priceIdr)}
                  </span>
                  <span className="text-xs font-bold text-[#71717A]">
                    {formatIdr(alloutPkg.pricePerCreditIdr)} / kredit
                  </span>
                </div>
              </div>

              <div className="h-[1px] border-t border-[#FECACA]" aria-hidden="true" />

              <div className="flex flex-1 flex-col px-[22px] pt-[18px] pb-[22px]">
                <div className="rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2.5">
                  <div className="flex items-center justify-between text-[11.5px] font-bold text-[#52525B]">
                    <span>Paling Hemat</span>
                    <strong className="tnum-strict font-extrabold text-[#C50000]">
                      {(baseUnitPrice / alloutPkg.pricePerCreditIdr).toFixed(1)}x
                    </strong>
                  </div>
                  <div className="mt-[7px] h-[5px] overflow-hidden rounded-full bg-[rgba(197,0,0,0.14)]">
                    <span
                      className="block h-full rounded-full bg-[#C50000]"
                      style={{ width: "100%" }}
                    />
                  </div>
                </div>

                <ul className="mt-4 mb-5 flex flex-col gap-[11px] text-[13px] font-semibold leading-[1.4] text-[#3F3F46]">
                  <li className="flex items-start gap-[9px]">
                    <span className="mt-[1px] inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FEF2F2] text-[#C50000]">
                      <Check className="h-3 w-3 stroke-[2.6]" aria-hidden="true" />
                    </span>
                    <span>
                      <strong className="font-extrabold text-[#141414]">
                        1x AI CV Builder ATS
                      </strong>{" "}
                      ({creditCosts.CV_BUILDER} Kredit)
                    </span>
                  </li>
                  <li className="flex items-start gap-[9px]">
                    <span className="mt-[1px] inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FEF2F2] text-[#C50000]">
                      <Check className="h-3 w-3 stroke-[2.6]" aria-hidden="true" />
                    </span>
                    <span>
                      <strong className="font-extrabold text-[#141414]">
                        4x Cek &amp; Bedah CV
                      </strong>{" "}
                      Lengkap ({creditCosts.CV_REVIEW * 4} Kredit)
                    </span>
                  </li>
                  <li className="flex items-start gap-[9px]">
                    <span className="mt-[1px] inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FEF2F2] text-[#C50000]">
                      <Check className="h-3 w-3 stroke-[2.6]" aria-hidden="true" />
                    </span>
                    <span>
                      <strong className="font-extrabold text-[#141414]">Sisa 25 Kredit</strong>{" "}
                      untuk AI Search &amp; Tips HRD
                    </span>
                  </li>
                </ul>

                <Link
                  href="/credits"
                  className="mt-auto inline-flex h-[44px] w-full items-center justify-center gap-1.5 rounded-[12px] bg-[#141414] px-4 text-[13.5px] font-extrabold text-white transition-colors hover:bg-[#27272A]"
                >
                  <span>Pilih Paket All-Out &rarr;</span>
                </Link>
              </div>
            </article>
          </div>

          {/* 2 Volume Besar Cards (> 160 Kredit · Hubungi Admin) */}
          <div className="mt-6">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <span className="text-[11px] font-extrabold tracking-[0.06em] text-[#C50000] uppercase">
                BUTUH LEBIH DARI 160 KREDIT?
              </span>
              <span className="text-[12.5px] font-semibold text-[#52525B]">
                Aktivasi paket volume besar dibantu langsung oleh admin (bukan checkout otomatis).
              </span>
            </div>

            <div className="mt-3 grid grid-cols-1 items-stretch gap-[18px] desktop:grid-cols-2">
              {/* Volume Card 1: Paket Pro Intensif */}
              <article className="relative flex flex-col gap-[14px] overflow-hidden rounded-[22px] border border-[#E4E6EB] bg-white px-6 py-[22px] shadow-[0_10px_26px_rgba(20,20,20,0.04)]">
                <div className="relative z-10 flex items-center justify-between gap-2.5">
                  <span className="inline-flex items-center rounded-full border border-[#FECACA] bg-white px-2.5 py-1 text-[10.5px] font-extrabold tracking-[0.04em] text-[#C50000] uppercase">
                    &gt; 160 KREDIT &middot; HUBUNGI ADMIN
                  </span>
                  <span className="inline-flex shrink-0 items-baseline gap-1 rounded-full border border-[#E4E6EB] bg-white px-[11px] py-[5px] text-xs font-bold whitespace-nowrap text-[#52525B]">
                    <strong className="tnum-strict text-[15px] font-extrabold text-[#141414]">
                      350
                    </strong>{" "}
                    Kredit
                  </span>
                </div>

                <div className="relative z-10">
                  <h3 className="text-[19px] font-extrabold tracking-[-0.015em] text-[#141414]">
                    Paket Pro Intensif
                  </h3>
                  <ul className="mt-3 flex flex-col gap-2 text-[13px] font-semibold leading-[1.4] text-[#3F3F46]">
                    <li className="flex items-start gap-[9px]">
                      <span className="mt-[1px] inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FEF2F2] text-[#C50000]">
                        <Check className="h-3 w-3 stroke-[2.6]" aria-hidden="true" />
                      </span>
                      <span>
                        <strong className="font-extrabold text-[#141414]">
                          10x Cek &amp; Bedah CV
                        </strong>{" "}
                        ({creditCosts.CV_REVIEW * 10} cr) +{" "}
                        <strong className="font-extrabold text-[#141414]">
                          2x AI CV Builder ATS
                        </strong>{" "}
                        ({creditCosts.CV_BUILDER * 2} cr) +{" "}
                        <strong className="font-extrabold text-[#141414]">
                          {350 - creditCosts.CV_REVIEW * 10 - creditCosts.CV_BUILDER * 2} cr
                        </strong>{" "}
                        AI Search / Saran Taktis
                      </span>
                    </li>
                    <li className="flex items-start gap-[9px]">
                      <span className="mt-[1px] inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FEF2F2] text-[#C50000]">
                        <Check className="h-3 w-3 stroke-[2.6]" aria-hidden="true" />
                      </span>
                      <span>Aktivasi saldo dibantu admin tanpa biaya tambahan</span>
                    </li>
                  </ul>
                </div>

                <div className="relative z-10 mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-[#E4E6EB] pt-[14px]">
                  <div>
                    <strong className="block text-[18px] font-extrabold tracking-[-0.015em] text-[#141414]">
                      Harga Khusus
                    </strong>
                    <span className="mt-0.5 block text-xs font-semibold text-[#71717A]">
                      ~Rp 340 / kredit &middot; Aktivasi via Admin
                    </span>
                  </div>
                  <a
                    href="mailto:halo@latihkarir.id?subject=Request%20Paket%20Pro%20Intensif%20350%20Kredit"
                    className="inline-flex h-[42px] items-center justify-center gap-1.5 rounded-[12px] bg-[#141414] px-5 text-[13.5px] font-extrabold text-white transition-colors hover:bg-[#27272A]"
                  >
                    <span>Hubungi Admin &rarr;</span>
                  </a>
                </div>
              </article>

              {/* Volume Card 2: Paket Kampus & Komunitas (Enterprise Dark Gradient + Geometric SVG) */}
              <article className="relative flex flex-col gap-[14px] overflow-hidden rounded-[22px] border border-[#141414] bg-[linear-gradient(135deg,#141414_0%,#240A0A_62%,#680000_100%)] px-6 py-[22px] text-white shadow-[0_18px_36px_rgba(20,20,20,0.18)]">
                <svg
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  viewBox="0 0 520 220"
                  preserveAspectRatio="xMidYMid slice"
                  aria-hidden="true"
                >
                  <g stroke="rgba(255, 255, 255, 0.08)" strokeWidth="1" fill="none">
                    <line x1="-20" y1="220" x2="180" y2="0" />
                    <line x1="140" y1="220" x2="340" y2="0" />
                    <line x1="300" y1="220" x2="500" y2="0" />
                    <circle cx="460" cy="40" r="76" />
                    <circle cx="460" cy="40" r="126" />
                  </g>
                </svg>

                <div className="relative z-10 flex items-center justify-between gap-2.5">
                  <span className="inline-flex items-center rounded-full bg-[#C50000] px-2.5 py-1 text-[10.5px] font-extrabold tracking-[0.05em] text-white uppercase">
                    CUSTOM VOLUME &middot; HUBUNGI ADMIN
                  </span>
                  <span className="inline-flex shrink-0 items-baseline gap-1 rounded-full border border-white/24 bg-white/14 px-[11px] py-[5px] text-xs font-bold whitespace-nowrap text-white/86">
                    <strong className="tnum-strict text-[15px] font-extrabold text-white">
                      1.000+
                    </strong>{" "}
                    Kredit
                  </span>
                </div>

                <div className="relative z-10">
                  <h3 className="text-[19px] font-extrabold tracking-[-0.015em] text-white">
                    Paket Kampus &amp; Komunitas
                  </h3>
                  <ul className="mt-3 flex flex-col gap-2 text-[13px] font-semibold leading-[1.4] text-white/88">
                    <li className="flex items-start gap-[9px]">
                      <span className="mt-[1px] inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[rgba(231,0,0,0.24)] text-[#FCA5A5]">
                        <Check className="h-3 w-3 stroke-[2.6]" aria-hidden="true" />
                      </span>
                      <span>
                        <strong className="font-extrabold text-white">
                          Distribusi voucher kredit massal
                        </strong>{" "}
                        untuk peserta kampus / bootcamp
                      </span>
                    </li>
                    <li className="flex items-start gap-[9px]">
                      <span className="mt-[1px] inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[rgba(231,0,0,0.24)] text-[#FCA5A5]">
                        <Check className="h-3 w-3 stroke-[2.6]" aria-hidden="true" />
                      </span>
                      <span>
                        <strong className="font-extrabold text-white">
                          40+ sesi Bedah CV AI &amp; AI CV Builder
                        </strong>{" "}
                        + pendampingan admin khusus
                      </span>
                    </li>
                  </ul>
                </div>

                <div className="relative z-10 mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-white/16 pt-[14px]">
                  <div>
                    <strong className="block text-[18px] font-extrabold tracking-[-0.015em] text-white">
                      Custom Volume
                    </strong>
                    <span className="mt-0.5 block text-xs font-semibold text-white/72">
                      Diskon grosir hingga 40% &middot; Invoice resmi
                    </span>
                  </div>
                  <a
                    href="mailto:halo@latihkarir.id?subject=Request%20Paket%20Kampus%201000%2B%20Kredit"
                    className="inline-flex h-[42px] items-center justify-center gap-1.5 rounded-[12px] bg-white px-5 text-[13.5px] font-extrabold text-[#C50000] shadow-sm transition-colors hover:bg-[#FFF5F5]"
                  >
                    <span>Konsultasi Admin &rarr;</span>
                  </a>
                </div>
              </article>
            </div>
          </div>
          {/* Quiet Trust & Payment Bar */}
          <div className="mt-6 flex flex-col justify-between gap-4 rounded-[18px] border border-hairline bg-surface px-5 py-4 shadow-card tablet:flex-row tablet:items-center">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-xs font-extrabold text-ink-muted uppercase">
                Metode Pembayaran
              </span>
              {["QRIS Instan", "GoPay", "ShopeePay", "Virtual Account"].map((method) => (
                <span
                  key={method}
                  className="rounded-full border border-hairline bg-canvas-alt px-3 py-1 text-xs font-bold text-ink-secondary"
                >
                  {method}
                </span>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-ink">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-crimson" aria-hidden="true" />
                <span>Kredit Aktif Selamanya</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-match" aria-hidden="true" />
                <span>Refund 100% Jika Error</span>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2 & 3: LIVE KREDIT CALCULATOR + FAQ */}
      <PricingCalculator tariffs={tariffs} />
    </div>
  );
}
