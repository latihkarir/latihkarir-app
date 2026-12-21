"use client";

import { Check, Coins, FilePenLine, FileSearch, Share2 } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";

export interface CvStudioStepItem {
  num: string;
  label: string;
  state: "idle" | "active" | "done";
}

export interface CvStudioHeroBarProps {
  mode: "review" | "builder";
  title: string;
  description: string;
  creditCost: number;
  creditCostLabel?: string;
  creditBalance?: number | null;
  showShareButton?: boolean;
  steps?: readonly CvStudioStepItem[];
  hideStepsOnMobile?: boolean;
  className?: string;
}

const DEFAULT_STEPS: readonly CvStudioStepItem[] = [
  { num: "01", label: "PDF → Teks Mentah", state: "active" },
  { num: "02", label: "Profil Terstruktur", state: "idle" },
  { num: "03", label: "Skor & Loker Cocok", state: "idle" },
];

export function CvStudioHeroBar({
  mode,
  title,
  description,
  creditCost,
  creditCostLabel,
  creditBalance = null,
  showShareButton = false,
  steps = DEFAULT_STEPS,
  hideStepsOnMobile = false,
  className,
}: CvStudioHeroBarProps) {
  const eyebrowAction = creditCostLabel ?? (mode === "review" ? "ANALISIS" : "SUSUN AI");

  return (
    <section
      aria-label={
        mode === "review" ? "Ringkasan Studio AI CV Review" : "Ringkasan Studio CV Builder ATS"
      }
      className={cn(
        "bg-crimson-hero relative overflow-hidden rounded-[22px] text-white shadow-elevated",
        className,
      )}
    >
      {/* Subtle editorial geometric motif */}
      <svg
        aria-hidden="true"
        viewBox="0 0 800 220"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-90"
      >
        <circle
          cx="720"
          cy="36"
          r="140"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="1"
          fill="none"
        />
        <circle
          cx="720"
          cy="36"
          r="210"
          stroke="rgba(255,255,255,0.07)"
          strokeWidth="1"
          fill="none"
        />
        <path d="M540 0H800V220H460L540 0Z" fill="rgba(20,20,20,0.14)" />
      </svg>

      <div className="relative z-10 px-5 py-5 tablet:px-6 tablet:py-6">
        <div className="flex flex-col gap-4 desktop:flex-row desktop:items-center desktop:justify-between">
          {/* Left copy */}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/14 px-3 py-1 text-[11px] font-bold tracking-[0.06em] text-white uppercase backdrop-blur-sm">
                <span>STUDIO CV LATIH KARIR</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/14 px-3 py-1 text-[11px] font-bold tracking-[0.06em] text-white uppercase backdrop-blur-sm">
                <span className="tnum-strict">{creditCost}</span>
                <span>KREDIT / {eyebrowAction}</span>
              </span>

              {typeof creditBalance === "number" ? (
                <Link
                  href="/credits"
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-white/20 bg-obsidian/35 px-3 py-1.5 text-[11px] font-semibold text-cream transition-colors hover:bg-obsidian/55"
                >
                  <Coins className="h-3.5 w-3.5 text-cream" aria-hidden="true" />
                  <span>Saldo:</span>
                  <span className="tnum-strict font-bold">{creditBalance}</span>
                  <span>Kredit</span>
                </Link>
              ) : null}
            </div>

            <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-white tablet:text-[28px]">
              {title}
            </h1>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-white/85">{description}</p>
          </div>

          {/* Right mode tabs + share CTA */}
          <div className="flex flex-wrap items-center gap-2.5">
            <nav
              aria-label="Mode Studio CV"
              className="inline-flex items-center rounded-full border border-white/25 bg-obsidian/25 p-1 backdrop-blur-sm"
            >
              <Link
                href="/cv"
                aria-current={mode === "review" ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all",
                  mode === "review"
                    ? "bg-surface text-ink shadow-card"
                    : "text-white/90 hover:bg-white/10 hover:text-white",
                )}
              >
                <FileSearch className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Review CV PDF</span>
              </Link>
              <Link
                href="/cv/builder"
                aria-current={mode === "builder" ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all",
                  mode === "builder"
                    ? "bg-surface text-ink shadow-card"
                    : "text-white/90 hover:bg-white/10 hover:text-white",
                )}
              >
                <FilePenLine className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Buat CV ATS</span>
              </Link>
            </nav>

            {showShareButton ? (
              <Link
                href="/cv/share"
                className={buttonVariants({
                  variant: "glass",
                  size: "md",
                  className: "min-h-[42px] px-4 text-xs",
                })}
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Kartu Skor Sosmed</span>
              </Link>
            ) : null}
          </div>
        </div>

        {/* Integrated 3-Step Connected Progress Rail */}
        {steps.length > 0 ? (
          <section
            aria-label="Alur Studio CV"
            className={cn(
              "mt-5 border-t border-white/18 pt-4",
              hideStepsOnMobile ? "hidden tablet:block" : "block",
            )}
          >
            <ol className="flex flex-col gap-2.5 tablet:flex-row tablet:items-center tablet:gap-3">
              {steps.map((step, index) => {
                const isDone = step.state === "done";
                const isActive = step.state === "active";
                const hasNext = index < steps.length - 1;
                return (
                  <li
                    key={step.num}
                    className={cn(
                      "flex items-center gap-2.5 text-[12.5px]",
                      hasNext ? "tablet:flex-1" : "tablet:shrink-0",
                    )}
                  >
                    <div
                      className={cn(
                        "inline-flex min-w-0 shrink-0 items-center gap-2 transition-colors",
                        isDone || isActive ? "text-white" : "text-white/70",
                      )}
                    >
                      <span
                        className={cn(
                          "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold transition-colors",
                          isDone
                            ? "bg-match-bright text-obsidian"
                            : isActive
                              ? "bg-surface text-crimson shadow-sm"
                              : "bg-white/15 text-white/85",
                        )}
                      >
                        {isDone ? (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <span className="tnum-strict">{step.num}</span>
                        )}
                      </span>
                      <span
                        className={cn(
                          "truncate",
                          isDone || isActive ? "font-extrabold" : "font-bold",
                        )}
                      >
                        {step.label}
                      </span>
                    </div>

                    {hasNext ? (
                      <>
                        <span
                          aria-hidden="true"
                          className={cn(
                            "hidden h-[2px] flex-1 rounded-full transition-colors tablet:block",
                            isDone ? "bg-white/70" : "bg-white/20",
                          )}
                        />
                        <span className="sr-only">lanjut ke tahap berikutnya</span>
                      </>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </section>
        ) : null}
      </div>
    </section>
  );
}
