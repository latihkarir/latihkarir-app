"use client";

import { ArrowRight, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cn } from "@/components/ui/cn";
import { SmartScrollRail } from "@/components/ui/SmartScrollRail";

const FEATURED_COMPANIES = [
  {
    name: "GoTo Financial",
    query: "GoTo",
    mono: "GT",
    color: "bg-[#00AA13]",
    meta: "Fintech & Ekosistem Digital · Hybrid Jakarta",
    tag: "Fintech",
  },
  {
    name: "Ruangguru",
    query: "Ruangguru",
    mono: "RG",
    color: "bg-[#0EA5E9]",
    meta: "EdTech & Akademik · Multi Kota",
    tag: "EdTech",
  },
  {
    name: "Bank Mandiri",
    query: "Bank Mandiri",
    mono: "BM",
    color: "bg-[#0F4C81]",
    meta: "Perbankan & BUMN · Fresh Grad / MT",
    tag: "BUMN",
  },
  {
    name: "Xendit Indonesia",
    query: "Xendit",
    mono: "XN",
    color: "bg-[#2563EB]",
    meta: "Payment Infrastructure · Remote Friendly",
    tag: "Tech",
  },
  {
    name: "Tokopedia",
    query: "Tokopedia",
    mono: "TP",
    color: "bg-[#16A34A]",
    meta: "E-Commerce & Data · Hybrid Jakarta",
    tag: "E-Commerce",
  },
  {
    name: "Shopee Indonesia",
    query: "Shopee",
    mono: "SP",
    color: "bg-[#EA580C]",
    meta: "Tech, Ops & Marketing · Jakarta",
    tag: "Tech & Ops",
  },
] as const;

const TOOLKIT_STEPS = [
  {
    num: "01",
    title: "Cek & Rapikan CV AI",
    description:
      "Unggah CV PDF atau ekspor Canva untuk dapat skor kesiapan 4 bagian HRD beserta saran perbaikan kata kunci secara instan.",
    ctaLabel: "Buka Cek CV AI",
    ctaHref: "/cv",
    img: "/images/genz-ai-search.jpg",
    tag: "01 · ANALISIS CV AI",
    caption: "Skor 4 bagian HRD untuk CV PDF & ekspor Canva",
  },
  {
    num: "02",
    title: "Draf Surat Lamaran ID / EN",
    description:
      "Susun surat lamaran dan body email profesional Bahasa Indonesia maupun Inggris sesuai posisi target — gratis 0 kredit selamanya.",
    ctaLabel: "Jelajahi Loker & Copilot",
    ctaHref: "/jobs",
    img: "/images/genz-career-win.jpg",
    tag: "02 · SURAT LAMARAN GRATIS",
    caption: "Draf lamaran ID & EN siap kirim 0 kredit selamanya",
  },
  {
    num: "03",
    title: "Panduan & Simulasi Wawancara",
    description:
      "Pelajari kisi-kisi pertanyaan wawancara HRD & user, struktur jawaban STAR, serta coba pratinjau studio simulasi wawancara interaktif.",
    ctaLabel: "Buka Panduan & Wawancara",
    ctaHref: "/how-it-works",
    img: "/images/genz-interview.jpg",
    tag: "03 · PERSIAPAN INTERVIEW",
    caption: "Kisi-kisi pertanyaan HRD & studio simulasi wawancara",
  },
] as const;

const DIRECTORY_TABS = [
  {
    id: "kota",
    label: "Kota Populer",
    items: [
      { label: "Lowongan Jakarta", href: "/jobs?city=Jakarta" },
      { label: "Lowongan Bandung", href: "/jobs?city=Bandung" },
      { label: "Lowongan Surabaya", href: "/jobs?city=Surabaya" },
      { label: "Lowongan Yogyakarta", href: "/jobs?city=Yogyakarta" },
      { label: "Lowongan Tangerang", href: "/jobs?city=Tangerang" },
      { label: "Lowongan Semarang", href: "/jobs?city=Semarang" },
      { label: "Lowongan Bali / Denpasar", href: "/jobs?city=Bali" },
    ],
  },
  {
    id: "bidang",
    label: "Bidang Kerja",
    items: [
      { label: "Software & IT", href: "/jobs?cluster=software-it" },
      { label: "Data & Analytics", href: "/jobs?cluster=data-analytics" },
      { label: "UI/UX & Desain", href: "/jobs?cluster=uiux-design" },
      { label: "Digital Marketing", href: "/jobs?cluster=digital-marketing" },
      { label: "Product & Operations", href: "/jobs?cluster=product-ops" },
      { label: "Finance & Admin", href: "/jobs?cluster=finance-admin" },
    ],
  },
  {
    id: "program",
    label: "Program Khusus",
    items: [
      { label: "Magang / Internship", href: "/jobs?type=internship" },
      { label: "Fresh Graduate", href: "/jobs?level=fresh_grad" },
      { label: "Kerja Remote / WFH", href: "/jobs?mode=remote" },
      { label: "Kerja Hybrid", href: "/jobs?mode=hybrid" },
      { label: "Full-time Permanen", href: "/jobs?type=full_time" },
      { label: "Lowongan Gaji Terbuka", href: "/jobs?has_salary=1" },
    ],
  },
] as const;

export function HomeEditorialModules() {
  const [activeStep, setActiveStep] = useState(0);
  const [activeDirTab, setActiveDirTab] = useState<string>("kota");

  const currentStage = TOOLKIT_STEPS[activeStep] ?? TOOLKIT_STEPS[0];
  const currentDir = DIRECTORY_TABS.find((t) => t.id === activeDirTab) ?? DIRECTORY_TABS[0];

  return (
    <>
      {/* SECTION 3A: PERUSAHAAN AKTIF MEREKRUT (HAIRLINE EDITORIAL INDEX) */}
      <section
        aria-label="Perusahaan Aktif Merekrut"
        className="border-y border-hairline bg-surface py-14 tablet:py-16"
      >
        <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 gap-8 px-4 tablet:px-6 desktop:grid-cols-[0.82fr_1.18fr] desktop:gap-14 desktop:px-10">
          <div className="flex flex-col justify-between">
            <div>
              <span className="inline-block text-[11px] font-extrabold tracking-[0.14em] text-crimson uppercase">
                SEDANG GENCAR REKRUT
              </span>
              <h2 className="mt-2.5 text-2xl font-extrabold tracking-[-0.025em] text-ink tablet:text-3xl">
                Perusahaan Pilihan Minggu Ini
              </h2>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-secondary">
                Klik nama perusahaan untuk langsung menyaring lowongan aktif mereka di katalog resmi
                tanpa membuka tab berulang-ulang.
              </p>
            </div>

            <Link
              href="/jobs"
              className="mt-6 inline-flex w-fit items-center gap-2 rounded-full border border-border bg-cream px-4 py-2.5 text-xs font-extrabold text-ink transition-colors hover:border-crimson hover:bg-crimson hover:text-white"
            >
              <span>Lihat semua perusahaan di katalog</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="divide-y divide-hairline border-y border-hairline">
            {FEATURED_COMPANIES.map((company) => (
              <Link
                key={company.name}
                href={`/jobs?q=${encodeURIComponent(company.query)}`}
                prefetch={false}
                className="group flex items-center justify-between gap-4 py-3.5 transition-colors hover:bg-crimson-soft/50 sm:px-3"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <span
                    className={cn(
                      "flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] text-xs font-extrabold tracking-tight text-white shadow-sm",
                      company.color,
                    )}
                  >
                    {company.mono}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-ink transition-colors group-hover:text-crimson">
                      {company.name}
                    </p>
                    <p className="truncate text-xs text-ink-muted">{company.meta}</p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <span className="hidden rounded-full border border-hairline bg-canvas px-2.5 py-0.5 text-[11px] font-bold text-ink-secondary sm:inline-block">
                    {company.tag}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 text-ink-muted transition-transform group-hover:translate-x-1 group-hover:text-crimson"
                    aria-hidden="true"
                  />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 3B: DARK OBSIDIAN INTERACTIVE TOOLKIT STAGE */}
      <section
        aria-label="Alur Persiapan Karier"
        className="bg-obsidian-surface py-14 text-white tablet:py-20"
      >
        <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 items-center gap-10 px-4 tablet:px-6 desktop:grid-cols-[1.05fr_0.95fr] desktop:gap-14 desktop:px-10">
          <div>
            <span className="inline-block text-[11px] font-extrabold tracking-[0.14em] text-crimson-border uppercase">
              DARI LAMAR KE INTERVIEW
            </span>
            <h2 className="mt-2.5 text-2xl font-extrabold leading-tight tracking-[-0.025em] text-white tablet:text-[34px]">
              Siapkan lamaranmu lebih matang sebelum klik kirim.
            </h2>

            <div className="mt-7 divide-y divide-white/12 border-y border-white/12">
              {TOOLKIT_STEPS.map((step, index) => {
                const isActive = activeStep === index;
                return (
                  <div key={step.num} className="py-4">
                    <button
                      type="button"
                      onClick={() => setActiveStep(index)}
                      aria-expanded={isActive}
                      className="flex w-full cursor-pointer items-center justify-between gap-3 text-left"
                    >
                      <span className="flex items-center gap-3.5">
                        <span
                          className={cn(
                            "tnum-strict inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-extrabold transition-colors",
                            isActive
                              ? "bg-crimson text-white"
                              : "border border-white/20 bg-white/8 text-white/70",
                          )}
                        >
                          {step.num}
                        </span>
                        <span
                          className={cn(
                            "text-base font-extrabold tracking-tight transition-colors",
                            isActive ? "text-white" : "text-white/70 hover:text-white",
                          )}
                        >
                          {step.title}
                        </span>
                      </span>
                      <ChevronDown
                        className={cn(
                          "h-4 w-4 shrink-0 text-white/60 transition-transform",
                          isActive && "rotate-180 text-white",
                        )}
                        aria-hidden="true"
                      />
                    </button>

                    {isActive ? (
                      <div className="mt-3 pl-11 pr-2">
                        <p className="text-sm leading-relaxed text-white/75">{step.description}</p>
                        <Link
                          href={step.ctaHref}
                          prefetch={false}
                          className="mt-3.5 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-extrabold text-obsidian transition-colors hover:bg-crimson hover:text-white"
                        >
                          <span>{step.ctaLabel}</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Dynamic Editorial Stage Photo */}
          <div className="relative overflow-hidden rounded-[24px] border border-white/12 bg-obsidian-900 shadow-elevated">
            {/* biome-ignore lint/performance/noImgElement: static local editorial stage image */}
            <img
              src={currentStage.img}
              alt={currentStage.caption}
              loading="lazy"
              className="aspect-[4/3] w-full object-cover"
            />
            <div
              className="absolute inset-0 bg-gradient-to-t from-obsidian/90 via-obsidian/20 to-transparent"
              aria-hidden="true"
            />
            <div className="absolute inset-x-4 bottom-4 rounded-[16px] border border-white/15 bg-obsidian/70 p-4 backdrop-blur-md">
              <span className="text-[10.5px] font-extrabold tracking-widest text-crimson-border uppercase">
                {currentStage.tag}
              </span>
              <p className="mt-1 text-sm font-bold text-white">{currentStage.caption}</p>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3C: OPEN TABBED JOB DIRECTORY */}
      <section aria-label="Direktori Lowongan Kerja" className="bg-canvas-alt py-14 tablet:py-16">
        <div className="mx-auto w-full max-w-[1440px] px-4 tablet:px-6 desktop:px-10">
          <div className="flex flex-col justify-between gap-4 tablet:flex-row tablet:items-end">
            <div>
              <span className="inline-block text-[11px] font-extrabold tracking-[0.14em] text-crimson uppercase">
                TELUSURI BERDASARKAN KATEGORI
              </span>
              <h2 className="mt-2 text-2xl font-extrabold tracking-[-0.025em] text-ink tablet:text-3xl">
                Jelajahi Lowongan Lebih Spesifik
              </h2>
            </div>

            <SmartScrollRail surface="canvas-alt" ariaLabel="Tab Direktori Lowongan">
              <div
                role="tablist"
                aria-label="Tab Direktori Lowongan"
                className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-surface p-1"
              >
                {DIRECTORY_TABS.map((tab) => {
                  const active = tab.id === activeDirTab;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveDirTab(tab.id)}
                      className={cn(
                        "cursor-pointer whitespace-nowrap rounded-full px-4 py-2 text-xs font-extrabold transition-colors",
                        active
                          ? "bg-obsidian text-white shadow-sm"
                          : "text-ink-secondary hover:bg-canvas hover:text-ink",
                      )}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </SmartScrollRail>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2 tablet:grid-cols-3 desktop:grid-cols-4">
            {currentDir.items.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                prefetch={false}
                className="group flex items-center justify-between gap-2 rounded-[14px] border border-hairline bg-surface px-4 py-3.5 text-sm font-bold text-ink transition-all hover:border-crimson-border hover:bg-crimson-soft/40 hover:text-crimson"
              >
                <span className="truncate">{item.label}</span>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-crimson"
                  aria-hidden="true"
                />
              </Link>
            ))}
            <Link
              href="/jobs"
              className="flex items-center justify-between gap-2 rounded-[14px] bg-obsidian px-4 py-3.5 text-sm font-extrabold text-white transition-colors hover:bg-crimson"
            >
              <span>Lihat Semua Loker</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
