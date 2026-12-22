"use client";

import { ArrowRight, Minus, Plus, RotateCcw, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { buttonVariants } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";

export interface PricingCalculatorTariffs {
  cvBuilder: number;
  cvReview: number;
  deepMatch: number;
  nlSearch: number;
  welcomeBonus: number;
  starterCredits: number;
  starterPriceIdr: number;
  pejuangCredits: number;
  pejuangPriceIdr: number;
  alloutCredits: number;
  alloutPriceIdr: number;
}

interface PricingCalculatorProps {
  tariffs: PricingCalculatorTariffs;
}

type FeatureKey = "cvBuilder" | "cvReview" | "deepMatch" | "nlSearch";

interface QuantMap {
  cvBuilder: number;
  cvReview: number;
  deepMatch: number;
  nlSearch: number;
}

type PresetKey = "trial" | "apply" | "intensive" | null;

const FAQ_ITEMS = [
  {
    q: "Apakah mencari lowongan kerja dan membuat surat lamaran benar-benar gratis?",
    a: "Ya, 100% gratis tanpa biaya Kredit. Kamu bisa mencari ribuan lowongan dari 9 portal resmi, menyimpan loker, memantau progres di Tracker, membuat CV PDF siap HRD, dan menyalin surat lamaran ID/EN kapan saja.",
  },
  {
    q: "Apakah sisa Kredit punya masa berlaku atau ada biaya langganan otomatis?",
    a: "Tidak ada langganan bulanan dan tidak ada penagihan berulang. Kredit yang kamu beli atau dapatkan dari bonus aktif selamanya tanpa masa kedaluwarsa.",
  },
  {
    q: "Apakah AI CV Review, AI CV Builder, dan Wawancara AI terpisah?",
    a: "Ya, ketiganya terpisah. AI CV Builder menyusun CV ATS rapi dari data profilmu, AI CV Review menilai 4 pilar kualitas CV dan mencocokkannya dengan lowongan, sementara Simulasi Wawancara Video AI (40 Kredit/sesi) menghadirkan online meeting suara interaktif berbasis CV lengkap dengan rapor evaluasi 6 bagian.",
  },
  {
    q: "Bagaimana jika CV PDF dari Canva gagal terbaca atau sesi error?",
    a: "Sistem kami membaca CV desain Canva maupun PDF standar secara terstruktur. Jika terjadi kegagalan pembacaan file atau error sistem, Kredit yang terpotong otomatis dikembalikan 100% ke saldomu.",
  },
  {
    q: "Apakah aman masuk menggunakan akun Google dan bagaimana privasi file CV?",
    a: "Aman. Kami hanya membaca nama dan alamat email untuk akun pribadimu, tidak pernah mengirim email spam atau mengakses Google Drive. File CV bersifat privat dan bisa dihapus permanen kapan saja dalam 1 klik.",
  },
] as const;

function formatIdr(amount: number): string {
  return `Rp ${amount.toLocaleString("id-ID")}`;
}

export function PricingCalculator({ tariffs }: PricingCalculatorProps) {
  const [quantities, setQuantities] = useState<QuantMap>({
    cvBuilder: 0,
    cvReview: 1,
    deepMatch: 0,
    nlSearch: 0,
  });
  const [activePreset, setActivePreset] = useState<PresetKey>("trial");
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const features: ReadonlyArray<{
    key: FeatureKey;
    title: string;
    subtitle: string;
    unitLabel: string;
    cost: number;
  }> = useMemo(
    () => [
      {
        key: "cvBuilder",
        title: "AI CV Builder ATS",
        subtitle: "Susun CV ATS siap HRD otomatis dari profil & riwayat kerjamu",
        unitLabel: "draft",
        cost: tariffs.cvBuilder,
      },
      {
        key: "cvReview",
        title: "Cek & Bedah CV Lengkap",
        subtitle: "Nilai 4 pilar CV + rekomendasi lowongan paling cocok",
        unitLabel: "analisis",
        cost: tariffs.cvReview,
      },
      {
        key: "deepMatch",
        title: "Saran Taktis & Analisis Kecocokan Mendalam",
        subtitle: "Peta skill cocok, celah keahlian, dan taktik wawancara per loker",
        unitLabel: "sesi",
        cost: tariffs.deepMatch,
      },
      {
        key: "nlSearch",
        title: "Cari Loker Pakai Bahasa Sendiri",
        subtitle: "Pencarian cerdas berbasis kriteria kalimat sehari-hari",
        unitLabel: "pencarian",
        cost: tariffs.nlSearch,
      },
    ],
    [tariffs],
  );

  const totalCredits = useMemo(
    () =>
      quantities.cvBuilder * tariffs.cvBuilder +
      quantities.cvReview * tariffs.cvReview +
      quantities.deepMatch * tariffs.deepMatch +
      quantities.nlSearch * tariffs.nlSearch,
    [quantities, tariffs],
  );

  const recommendation = useMemo(() => {
    if (totalCredits === 0) {
      return {
        priceLabel: "Rp 0",
        title: "Seluruh Fitur Dasar Gratis · 0 Kredit",
        remain: "Tambah fitur AI di daftar tarif untuk simulasi kebutuhan Kredit",
        ctaLabel: "Jelajahi Loker Gratis",
        ctaHref: "/jobs",
        isExternal: false,
      };
    }
    if (totalCredits <= tariffs.welcomeBonus) {
      const rem = tariffs.welcomeBonus - totalCredits;
      return {
        priceLabel: "Rp 0",
        title: `Bonus Akun Baru (+${tariffs.welcomeBonus} Kredit) · Rp 0`,
        remain:
          rem > 0
            ? `Sisa +${rem} Kredit tetap aktif selamanya`
            : "Pas 100% tertutup bonus akun baru gratis!",
        ctaLabel: `Klaim +${tariffs.welcomeBonus} Kredit Gratis`,
        ctaHref: "/register",
        isExternal: false,
      };
    }
    if (totalCredits <= tariffs.pejuangCredits) {
      const rem = tariffs.pejuangCredits - totalCredits;
      return {
        priceLabel: formatIdr(tariffs.pejuangPriceIdr),
        title: `Paket Pejuang Kerja (${tariffs.pejuangCredits} Kredit) · ${formatIdr(tariffs.pejuangPriceIdr)}`,
        remain:
          rem > 0
            ? `Sisa +${rem} Kredit tetap aktif selamanya`
            : "Pas 100% dengan Paket Pejuang Kerja!",
        ctaLabel: "Pilih Paket Pejuang Kerja",
        ctaHref: "/credits",
        isExternal: false,
      };
    }
    if (totalCredits <= tariffs.alloutCredits) {
      const rem = tariffs.alloutCredits - totalCredits;
      return {
        priceLabel: formatIdr(tariffs.alloutPriceIdr),
        title: `Paket All-Out Karier (${tariffs.alloutCredits} Kredit) · ${formatIdr(tariffs.alloutPriceIdr)}`,
        remain:
          rem > 0
            ? `Sisa +${rem} Kredit tetap aktif selamanya`
            : "Pas 100% dengan Paket All-Out Karier!",
        ctaLabel: "Pilih Paket All-Out Karier",
        ctaHref: "/credits",
        isExternal: false,
      };
    }
    return {
      priceLabel: "Custom",
      title: "Paket Pro Intensif (350+ Kredit) · Harga Khusus",
      remain: "Hubungi admin untuk aktivasi saldo volume besar dengan diskon khusus",
      ctaLabel: "Hubungi Admin via Email",
      ctaHref: `mailto:halo@latihkarir.id?subject=${encodeURIComponent(`Request Paket Volume Besar (${totalCredits} Kredit)`)}`,
      isExternal: true,
    };
  }, [totalCredits, tariffs]);

  const gaugePercent = Math.min(100, Math.round((totalCredits / tariffs.alloutCredits) * 100));

  function updateStep(key: FeatureKey, delta: number) {
    setActivePreset(null);
    setQuantities((prev) => ({
      ...prev,
      [key]: Math.max(0, Math.min(10, prev[key] + delta)),
    }));
  }

  function applyPreset(preset: Exclude<PresetKey, null>) {
    setActivePreset(preset);
    if (preset === "trial") {
      setQuantities({ cvBuilder: 0, cvReview: 1, deepMatch: 0, nlSearch: 0 });
    } else if (preset === "apply") {
      setQuantities({ cvBuilder: 0, cvReview: 2, deepMatch: 2, nlSearch: 1 });
    } else {
      setQuantities({ cvBuilder: 1, cvReview: 4, deepMatch: 1, nlSearch: 1 });
    }
  }

  function resetCalculator() {
    setActivePreset(null);
    setQuantities({ cvBuilder: 0, cvReview: 0, deepMatch: 0, nlSearch: 0 });
  }

  const presetTrialPts = tariffs.cvReview;
  const presetApplyPts = tariffs.cvReview * 2 + tariffs.deepMatch * 2 + tariffs.nlSearch;
  const presetIntensivePts =
    tariffs.cvBuilder + tariffs.cvReview * 4 + tariffs.deepMatch + tariffs.nlSearch;

  const activeItems = features.filter((f) => quantities[f.key] > 0);

  return (
    <>
      {/* SECTION 2: INTERACTIVE TARIFF LEDGER & LIVE KREDIT CALCULATOR */}
      <section className="py-10 sm:py-14">
        <div className="mx-auto w-full max-w-[1320px] px-4 sm:px-6">
          <div className="max-w-2xl">
            <span className="inline-block text-xs font-extrabold tracking-[0.12em] text-crimson uppercase">
              Rincian Tarif Per Fitur
            </span>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Tahu Persis Biaya Setiap Fitur Sebelum Pakai
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary sm:text-base">
              Atur jumlah pemakaian di daftar tarif untuk melihat estimasi Kredit dan paket paling
              hemat secara otomatis.
            </p>
          </div>

          <div className="mt-7 grid grid-cols-1 items-start gap-6 desktop:grid-cols-12 desktop:gap-8">
            {/* Left: Interactive Tariff Ledger */}
            <div className="space-y-5 desktop:col-span-7">
              {/* Free Group */}
              <div className="overflow-hidden rounded-[20px] border border-hairline bg-surface shadow-card">
                <div className="border-b border-hairline bg-match-soft/70 px-5 py-3">
                  <span className="text-[11px] font-extrabold tracking-[0.12em] text-match uppercase">
                    Selalu Gratis · 0 Kredit
                  </span>
                </div>
                <div className="divide-y divide-hairline">
                  <div className="flex items-center justify-between gap-4 px-5 py-4">
                    <div className="min-w-0">
                      <strong className="block text-sm font-extrabold text-ink">
                        Katalog Lowongan 9 Portal &amp; Pelacak Lamaran
                      </strong>
                      <span className="mt-0.5 block text-xs text-ink-secondary">
                        Saring 9 portal resmi, simpan loker &amp; catat jadwal wawancara
                      </span>
                    </div>
                    <span className="tnum-strict shrink-0 rounded-full border border-match-border bg-match-soft px-3 py-1 text-xs font-extrabold text-match">
                      0 Kredit
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4 px-5 py-4">
                    <div className="min-w-0">
                      <strong className="block text-sm font-extrabold text-ink">
                        Buat CV PDF Siap HRD &amp; Surat Lamaran
                      </strong>
                      <span className="mt-0.5 block text-xs text-ink-secondary">
                        Template ATS + draf surat lamaran ID / EN tanpa batas
                      </span>
                    </div>
                    <span className="tnum-strict shrink-0 rounded-full border border-match-border bg-match-soft px-3 py-1 text-xs font-extrabold text-match">
                      0 Kredit
                    </span>
                  </div>
                </div>
              </div>

              {/* Paid AI Features Group */}
              <div className="overflow-hidden rounded-[20px] border border-hairline bg-surface shadow-card">
                <div className="border-b border-hairline bg-canvas-alt px-5 py-3">
                  <span className="text-[11px] font-extrabold tracking-[0.12em] text-ink-secondary uppercase">
                    Fitur AI · Klik + / &minus; Untuk Simulasi
                  </span>
                </div>
                <div className="divide-y divide-hairline">
                  {features.map((feat) => {
                    const qty = quantities[feat.key];
                    return (
                      <div
                        key={feat.key}
                        className={cn(
                          "flex flex-col justify-between gap-3.5 px-5 py-4 transition-colors sm:flex-row sm:items-center",
                          qty > 0 ? "bg-crimson-soft/45" : "bg-surface",
                        )}
                      >
                        <div className="min-w-0">
                          <strong className="block text-sm font-extrabold text-ink">
                            {feat.title}
                          </strong>
                          <span className="mt-0.5 block text-xs leading-relaxed text-ink-secondary">
                            {feat.subtitle} ·{" "}
                            <strong className="text-crimson">
                              <span className="tnum-strict">{feat.cost}</span> Kredit /{" "}
                              {feat.unitLabel}
                            </strong>
                          </span>
                        </div>

                        <div className="inline-flex shrink-0 items-center gap-2 self-start rounded-full border border-hairline bg-surface p-1 sm:self-center">
                          <button
                            type="button"
                            onClick={() => updateStep(feat.key, -1)}
                            disabled={qty === 0}
                            aria-label={`Kurangi ${feat.title}`}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-canvas-alt text-ink transition-colors hover:bg-mist disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <span className="tnum-strict w-7 text-center text-sm font-extrabold text-ink">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateStep(feat.key, 1)}
                            disabled={qty >= 10}
                            aria-label={`Tambah ${feat.title}`}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-obsidian text-white transition-colors hover:bg-crimson disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right: Live Kredit Estimator Console */}
            <aside
              aria-label="Kalkulator Estimasi Kredit"
              className="overflow-hidden rounded-[24px] border border-[#E4E6EB] bg-white shadow-[0_18px_40px_rgba(20,20,20,0.08)] desktop:sticky desktop:top-24 desktop:col-span-5"
            >
              {/* Obsidian-to-Crimson Display Header with Geometric SVG Backdrop */}
              <div className="relative overflow-hidden bg-[linear-gradient(135deg,#141414_0%,#240A0A_62%,#6E0000_100%)] px-[22px] pt-5 pb-[18px] text-white">
                <svg
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  viewBox="0 0 420 200"
                  preserveAspectRatio="xMidYMid slice"
                  aria-hidden="true"
                >
                  <g stroke="rgba(255, 255, 255, 0.08)" strokeWidth="1" fill="none">
                    <line x1="-20" y1="200" x2="140" y2="0" />
                    <line x1="120" y1="200" x2="280" y2="0" />
                    <line x1="260" y1="200" x2="420" y2="0" />
                    <circle cx="370" cy="34" r="64" />
                    <circle cx="370" cy="34" r="108" />
                  </g>
                </svg>

                <div className="relative z-10 flex items-center justify-between gap-2.5">
                  <span className="inline-flex items-center gap-[7px] text-[11px] font-extrabold tracking-[0.07em] text-white/80 uppercase">
                    <span
                      className="h-[7px] w-[7px] rounded-full bg-[#E70000] shadow-[0_0_0_3px_rgba(231,0,0,0.25)]"
                      aria-hidden="true"
                    />
                    <span>Simulator Kebutuhan</span>
                  </span>
                  <button
                    type="button"
                    onClick={resetCalculator}
                    className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-full border border-white/18 bg-white/10 px-3 py-1.5 text-[11.5px] font-bold text-white/88 transition-colors hover:bg-white/20 hover:text-white"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>Atur Ulang</span>
                  </button>
                </div>

                <div className="relative z-10 mt-3.5 flex items-end justify-between gap-3">
                  <div>
                    <span className="block text-[11.5px] font-semibold text-white/68">
                      Estimasi Saldo
                    </span>
                    <strong className="mt-0.5 block text-[32px] font-extrabold leading-[1.08] tracking-[-0.025em] text-white">
                      <span className="tnum-strict">{totalCredits}</span> Kredit
                    </strong>
                  </div>
                  <span className="rounded-full border border-white/24 bg-white/12 px-3 py-1.5 text-[13px] font-extrabold whitespace-nowrap text-[#FCA5A5]">
                    {recommendation.priceLabel}
                  </span>
                </div>

                {/* Tier Gauge */}
                <div className="relative z-10 mt-4">
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/14">
                    <div
                      className="h-full rounded-full bg-[#E70000] transition-all duration-300"
                      style={{ width: `${gaugePercent}%` }}
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] font-bold">
                    <span
                      className={
                        totalCredits >= tariffs.welcomeBonus ? "text-[#FCA5A5]" : "text-white/55"
                      }
                    >
                      {tariffs.welcomeBonus} Gratis
                    </span>
                    <span
                      className={
                        totalCredits >= tariffs.pejuangCredits ? "text-[#FCA5A5]" : "text-white/55"
                      }
                    >
                      {tariffs.pejuangCredits} Pejuang
                    </span>
                    <span
                      className={
                        totalCredits >= tariffs.alloutCredits ? "text-[#FCA5A5]" : "text-white/55"
                      }
                    >
                      {tariffs.alloutCredits} All-Out
                    </span>
                  </div>
                </div>
              </div>

              {/* Console Body */}
              <div className="space-y-4 p-5 sm:p-6">
                {/* 3 Quick Presets */}
                <fieldset className="grid grid-cols-3 gap-2">
                  <legend className="sr-only">Contoh skenario pemakaian</legend>
                  <button
                    type="button"
                    onClick={() => applyPreset("trial")}
                    className={cn(
                      "cursor-pointer rounded-[12px] border p-2.5 text-left transition-all",
                      activePreset === "trial"
                        ? "border-crimson bg-crimson-soft text-crimson"
                        : "border-hairline bg-canvas-alt text-ink hover:border-border-strong",
                    )}
                  >
                    <strong className="block text-xs font-extrabold">Coba Gratis</strong>
                    <span className="mt-0.5 block text-[11px] font-semibold opacity-80">
                      {presetTrialPts} Kredit
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset("apply")}
                    className={cn(
                      "cursor-pointer rounded-[12px] border p-2.5 text-left transition-all",
                      activePreset === "apply"
                        ? "border-crimson bg-crimson-soft text-crimson"
                        : "border-hairline bg-canvas-alt text-ink hover:border-border-strong",
                    )}
                  >
                    <strong className="block text-xs font-extrabold">Siap Lamar</strong>
                    <span className="mt-0.5 block text-[11px] font-semibold opacity-80">
                      {presetApplyPts} Kredit
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset("intensive")}
                    className={cn(
                      "cursor-pointer rounded-[12px] border p-2.5 text-left transition-all",
                      activePreset === "intensive"
                        ? "border-crimson bg-crimson-soft text-crimson"
                        : "border-hairline bg-canvas-alt text-ink hover:border-border-strong",
                    )}
                  >
                    <strong className="block text-xs font-extrabold">Paket Intensif</strong>
                    <span className="mt-0.5 block text-[11px] font-semibold opacity-80">
                      {presetIntensivePts} Kredit
                    </span>
                  </button>
                </fieldset>

                {/* Selected Items Breakdown */}
                <div className="space-y-2 border-y border-hairline py-3.5">
                  {activeItems.length === 0 ? (
                    <p className="text-xs text-ink-muted">
                      Belum ada fitur AI dipilih. Klik tombol + di daftar tarif atau pilih skenario
                      di atas.
                    </p>
                  ) : (
                    activeItems.map((item) => {
                      const qty = quantities[item.key];
                      return (
                        <div
                          key={item.key}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="flex min-w-0 items-center gap-2 text-ink-secondary">
                            <span className="tnum-strict rounded bg-canvas-alt px-1.5 py-0.5 font-extrabold text-ink">
                              {qty}x
                            </span>
                            <span className="truncate font-semibold text-ink">{item.title}</span>
                          </span>
                          <strong className="shrink-0 font-extrabold text-ink">
                            <span className="tnum-strict">{qty * item.cost}</span> Kredit
                          </strong>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Recommendation Box */}
                <div className="rounded-[14px] border border-crimson-border bg-crimson-soft p-3.5">
                  <span className="block text-[11px] font-extrabold tracking-wide text-crimson uppercase">
                    Rekomendasi Paling Hemat
                  </span>
                  <strong className="mt-1 block text-sm font-extrabold text-ink">
                    {recommendation.title}
                  </strong>
                  <span className="mt-0.5 block text-xs text-ink-secondary">
                    {recommendation.remain}
                  </span>
                </div>

                {recommendation.isExternal ? (
                  <a
                    href={recommendation.ctaHref}
                    className={buttonVariants({
                      variant: "primary",
                      size: "lg",
                      className: "w-full",
                    })}
                  >
                    <span>{recommendation.ctaLabel}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                ) : (
                  <Link
                    href={recommendation.ctaHref}
                    className={buttonVariants({
                      variant: "primary",
                      size: "lg",
                      className: "w-full",
                    })}
                  >
                    <span>{recommendation.ctaLabel}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* SECTION 3: FOCUSED BILLING & KREDIT FAQ */}
      <section id="faq" className="border-t border-hairline bg-surface/65 py-10 sm:py-14">
        <div className="mx-auto w-full max-w-[1320px] px-4 sm:px-6">
          <div className="grid grid-cols-1 gap-8 desktop:grid-cols-12">
            {/* Left Intro + Refund Guarantee Card */}
            <div className="desktop:col-span-5">
              <span className="inline-block text-xs font-extrabold tracking-[0.12em] text-crimson uppercase">
                Tanya Jawab Harga &amp; Kredit
              </span>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                Pertanyaan Seputar Kredit &amp; Pembayaran
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                Semua hal tentang saldo Kredit, pengembalian otomatis, pembayaran QRIS, dan keamanan
                data CV pribadimu.
              </p>

              <div className="mt-6 rounded-[20px] border border-hairline bg-surface p-5 shadow-card">
                <div className="flex items-start gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-match-soft text-match">
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <strong className="block text-sm font-extrabold text-ink">
                      Garansi 100% Pengembalian Kredit
                    </strong>
                    <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                      Jika analisis CV atau proses AI gagal karena kendala sistem, Kreditmu
                      dikembalikan otomatis dalam hitungan detik.
                    </p>
                  </div>
                </div>
                <a
                  href="mailto:halo@latihkarir.id"
                  className={buttonVariants({
                    variant: "secondary",
                    size: "md",
                    className: "mt-4 w-full",
                  })}
                >
                  Hubungi halo@latihkarir.id
                </a>
              </div>
            </div>

            {/* Right FAQ Accordion */}
            <div className="space-y-3 desktop:col-span-7">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div
                    key={item.q}
                    className="overflow-hidden rounded-[16px] border border-hairline bg-surface shadow-card"
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left text-sm font-extrabold text-ink transition-colors hover:bg-canvas-alt"
                    >
                      <span>{item.q}</span>
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-hairline bg-canvas-alt text-ink-secondary">
                        {isOpen ? (
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </span>
                    </button>
                    {isOpen ? (
                      <div className="border-t border-hairline px-5 py-4 text-sm leading-relaxed text-ink-secondary">
                        {item.a}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
