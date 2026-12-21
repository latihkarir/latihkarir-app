"use client";

import {
  ArrowRight,
  Briefcase,
  Building2,
  Globe,
  GraduationCap,
  Search,
  Sparkles,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type SyntheticEvent, useState } from "react";
import { cn } from "@/components/ui/cn";

const QUICK_DISCOVERY_CHIPS = [
  { label: "Butuh Cepat", href: "/jobs?posted_days=3", icon: Zap },
  { label: "Perusahaan Top", href: "/jobs?featured=1", icon: Building2 },
  { label: "Kerja Remote", href: "/jobs?mode=remote", icon: Globe },
  { label: "Magang / MT", href: "/jobs?type=internship", icon: Briefcase },
  { label: "Fresh Graduate", href: "/jobs?level=fresh_grad", icon: GraduationCap },
] as const;

const AI_PROMPT_EXAMPLES = [
  "Backend engineer remote Jakarta",
  "Data analyst fresh grad Jakarta",
  "UI/UX designer hybrid",
  "Digital marketing magang",
] as const;

export function HomeHeroSearch() {
  const router = useRouter();
  const [mode, setMode] = useState<"catalog" | "ai">("catalog");
  const [query, setQuery] = useState("");

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = query.trim();
    if (mode === "ai") {
      router.push(clean ? `/jobs?tab=ai&q=${encodeURIComponent(clean)}` : "/jobs?tab=ai");
      return;
    }
    router.push(clean ? `/jobs?q=${encodeURIComponent(clean)}` : "/jobs");
  }

  function handleAiExample(example: string) {
    setMode("ai");
    setQuery(example);
    router.push(`/jobs?tab=ai&q=${encodeURIComponent(example)}`);
  }

  return (
    <div className="mt-6">
      {/* 2-Mode Sculptural Pure-White Command Search Dock */}
      <div className="w-full">
        {/* Top Joined Pure-White Mode Tabs + Inverted Fillet */}
        <div className="relative z-10 -mb-[1px] flex items-end">
          <div
            role="tablist"
            aria-label="Mode Pencarian"
            className="inline-flex items-center gap-1 rounded-t-[15px] bg-surface px-[6px] pt-[6px] pb-[4px]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "catalog"}
              onClick={() => setMode("catalog")}
              className={cn(
                "inline-flex h-[30px] cursor-pointer items-center gap-1.5 rounded-[9px] px-[13px] text-[12px] font-bold transition-all",
                mode === "catalog"
                  ? "bg-gradient-to-br from-[#E70000] to-[#C50000] text-white shadow-[0_4px_12px_rgba(197,0,0,0.24)]"
                  : "text-[#52525B] hover:bg-canvas-alt hover:text-ink",
              )}
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cari Loker</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "ai"}
              onClick={() => setMode("ai")}
              className={cn(
                "inline-flex h-[30px] cursor-pointer items-center gap-1.5 rounded-[9px] px-[13px] text-[12px] font-bold transition-all",
                mode === "ai"
                  ? "bg-gradient-to-br from-[#E70000] to-[#C50000] text-white shadow-[0_4px_12px_rgba(197,0,0,0.24)]"
                  : "text-[#52525B] hover:bg-canvas-alt hover:text-ink",
              )}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cari Pakai AI</span>
            </button>
          </div>
          {/* Smooth Inverted White Fillet Corner */}
          <svg
            className="-ml-[1px] block h-[15px] w-[15px] shrink-0"
            viewBox="0 0 18 18"
            fill="none"
            aria-hidden="true"
          >
            <path d="M0 0V18H18C8.06 18 0 9.94 0 0Z" fill="#FFFFFF" />
          </svg>
        </div>

        {/* Pure-White Asymmetric Sculpted Search Body */}
        <div className="relative rounded-[0_20px_24px_18px] border border-white bg-[radial-gradient(rgba(20,20,20,0.045)_1px,transparent_1px)] bg-[length:14px_14px] bg-surface p-2 text-ink shadow-[0_22px_46px_rgba(60,0,0,0.26),inset_0_1px_0_#FFFFFF]">
          <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex min-w-0 flex-1 items-center">
              {mode === "ai" ? (
                <Sparkles
                  className="pointer-events-none absolute left-3.5 h-4 w-4 text-crimson"
                  aria-hidden="true"
                />
              ) : (
                <Search
                  className="pointer-events-none absolute left-3.5 h-4 w-4 text-ink-muted"
                  aria-hidden="true"
                />
              )}
              <input
                id="home-hero-search"
                name="q"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                maxLength={140}
                aria-label={
                  mode === "ai"
                    ? "Cari lowongan pakai bahasa sendiri"
                    : "Cari posisi, skill, atau perusahaan"
                }
                placeholder={
                  mode === "ai"
                    ? "Tulis kalimat bebas: Fresh grad admin hybrid Jakarta minimal 6 juta..."
                    : "Posisi, skill, atau perusahaan (mis. Admin, UI/UX, GoTo)..."
                }
                className="h-[46px] w-full rounded-[12px] border border-[#E5E7EB] bg-[#F8F9FA] pr-3.5 pl-10 text-[13.5px] text-ink placeholder:text-ink-muted transition-all focus:border-crimson-bright/45 focus:bg-surface focus:outline-none focus:ring-3 focus:ring-crimson-bright/10"
              />
            </div>

            <button
              type="submit"
              className="group inline-flex h-[46px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-[12px_15px_18px_12px] bg-gradient-to-br from-[#E70000] to-[#C50000] px-5 text-[13.5px] font-extrabold text-white shadow-[0_8px_20px_rgba(197,0,0,0.28)] transition-all hover:-translate-y-[1px] hover:from-[#C50000] hover:to-[#9E0000] hover:shadow-[0_10px_24px_rgba(158,0,0,0.34)] active:scale-[0.98]"
            >
              <span>{mode === "ai" ? "Terapkan AI" : "Cari Loker"}</span>
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>
          </form>

          {mode === "ai" ? (
            <div className="mt-2.5 space-y-2.5 border-t border-hairline px-1 pt-2.5">
              {/* Prompt Examples: Horizontal Swipe Rail on Mobile (Zero Jagged Wrap) -> Inline Wrap on Desktop */}
              <div className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-center">
                <span className="shrink-0 text-[10.5px] font-extrabold tracking-[0.06em] text-ink-muted uppercase sm:text-xs sm:font-bold sm:tracking-normal sm:normal-case">
                  Contoh:
                </span>
                <div className="no-scrollbar -mx-1 flex flex-nowrap items-center gap-1.5 overflow-x-auto px-1 pb-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
                  {AI_PROMPT_EXAMPLES.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => handleAiExample(prompt)}
                      className="inline-flex min-h-[32px] shrink-0 cursor-pointer items-center whitespace-nowrap rounded-full border border-crimson-border bg-crimson-soft px-3 py-1 text-[11.5px] font-semibold text-crimson transition-colors hover:bg-crimson hover:text-white sm:min-h-0 sm:px-2.5"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>

              {/* 3-Step Mini-Guide: Symmetrical 3-Col Grid on Mobile (Zero Orphan) -> Inline Strip on Desktop */}
              <div className="grid grid-cols-3 gap-1.5 rounded-[12px] bg-canvas-alt/80 p-2 ring-1 ring-inset ring-hairline sm:flex sm:flex-wrap sm:items-center sm:gap-x-4 sm:gap-y-1 sm:rounded-none sm:bg-transparent sm:p-0 sm:ring-0">
                <div className="flex flex-col items-center gap-1 text-center sm:flex-row sm:items-center sm:gap-1.5 sm:text-left">
                  <strong className="tnum-strict inline-flex h-5 min-w-[24px] items-center justify-center rounded-full bg-crimson-soft px-1.5 text-[10px] font-extrabold text-crimson sm:h-auto sm:min-w-0 sm:bg-transparent sm:p-0 sm:text-[11px] sm:text-ink">
                    01
                  </strong>
                  <span className="text-[10.5px] font-semibold leading-tight text-ink-secondary sm:text-[11px] sm:font-normal sm:text-ink-muted">
                    Tulis Keinginanmu
                  </span>
                </div>
                <div className="flex flex-col items-center gap-1 border-x border-hairline/80 px-1 text-center sm:flex-row sm:items-center sm:gap-1.5 sm:border-x-0 sm:px-0 sm:text-left">
                  <strong className="tnum-strict inline-flex h-5 min-w-[24px] items-center justify-center rounded-full bg-crimson-soft px-1.5 text-[10px] font-extrabold text-crimson sm:h-auto sm:min-w-0 sm:bg-transparent sm:p-0 sm:text-[11px] sm:text-ink">
                    02
                  </strong>
                  <span className="text-[10.5px] font-semibold leading-tight text-ink-secondary sm:text-[11px] sm:font-normal sm:text-ink-muted">
                    Deteksi Filter Otomatis
                  </span>
                </div>
                <div className="flex flex-col items-center gap-1 text-center sm:flex-row sm:items-center sm:gap-1.5 sm:text-left">
                  <strong className="tnum-strict inline-flex h-5 min-w-[24px] items-center justify-center rounded-full bg-obsidian px-1.5 text-[10px] font-extrabold text-white sm:h-auto sm:min-w-0 sm:bg-transparent sm:p-0 sm:text-[11px] sm:text-ink">
                    03
                  </strong>
                  <span className="text-[10.5px] font-semibold leading-tight text-ink-secondary sm:text-[11px] sm:font-normal sm:text-ink-muted">
                    Urutan Paling Relevan
                  </span>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* 5 Asymmetric Quick Discovery Chips: 1-Row Horizontal Swipe on Mobile (Zero Orphan), 1-Row Desktop */}
      <nav
        className="no-scrollbar -mx-1 mt-3.5 flex flex-nowrap items-center gap-2 overflow-x-auto px-1 pb-0.5 [mask-image:linear-gradient(90deg,black_calc(100%-28px),transparent)] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 sm:[mask-image:none]"
        aria-label="Filter Cepat"
      >
        {QUICK_DISCOVERY_CHIPS.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              prefetch={false}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[12px_6px_12px_6px] border border-white/28 bg-white/14 px-[13px] py-[8px] text-[12px] font-bold text-white backdrop-blur-sm transition-all hover:-translate-y-[1.5px] hover:border-white/56 hover:bg-white/26 sm:py-[7px]"
            >
              <Icon className="h-3.5 w-3.5 shrink-0 text-white" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
        <Link
          href={
            query.trim().length > 0
              ? `/jobs?tab=ai&q=${encodeURIComponent(query.trim())}`
              : "/jobs?tab=ai"
          }
          prefetch={false}
          className="sr-only"
        >
          Pencarian Pintar AI
        </Link>
      </nav>
    </div>
  );
}
