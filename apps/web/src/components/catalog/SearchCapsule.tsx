"use client";

import type { DetectedFilterChip } from "@lamarin/ai";
import type {
  AiQuotaStatus,
  CategoryCluster,
  EmploymentType,
  RelaxedFilterKey,
  WorkMode,
} from "@lamarin/db";
import { CREDIT_COSTS } from "@lamarin/db/credits";
import { AlertCircle, ArrowRight, Coins, Info, RotateCcw, Search, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type SyntheticEvent, useEffect, useRef, useState } from "react";
import { buildAiLoginHref, buildVerifyEmailHref } from "@/components/search/AiSearchResultsPanel";
import { AI_SAMPLE_PROMPTS } from "@/components/search/useAiJobSearch";
import { Button, buttonVariants } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";

export type JobsSearchTab = "catalog" | "ai";

export interface QuickSearchPreset {
  label: string;
  q: string;
  cluster?: CategoryCluster | "all";
  employmentTypes?: EmploymentType[];
  workModes?: WorkMode[];
  city?: string;
}

const QUICK_SEARCH_PRESETS: readonly QuickSearchPreset[] = [
  {
    label: "Software Engineer Jakarta",
    q: "Software",
    cluster: "software-it",
    city: "Jakarta",
  },
  {
    label: "Remote Data Analyst",
    q: "Data Analyst",
    cluster: "data-analytics",
    workModes: ["remote"],
  },
  {
    label: "UI/UX Designer",
    q: "Designer",
    cluster: "uiux-design",
  },
  {
    label: "Finance & Akuntansi",
    q: "Finance",
    cluster: "finance-admin",
  },
] as const;

export interface SearchCapsuleProps {
  activeTab: JobsSearchTab;
  onTabChange: (tab: JobsSearchTab) => void;
  catalogValue: string;
  onCatalogSearchChange: (q: string) => void;
  onQuickPreset?: (preset: QuickSearchPreset) => void;
  isCatalogLoading?: boolean;
  hideQuickPresets?: boolean;
  aiValue: string;
  onAiValueChange: (q: string) => void;
  onAiSubmit: () => void;
  onAiClear?: () => void;
  onAiSamplePromptClick?: (promptText: string) => void;
  onAiRemoveChip?: (chip: DetectedFilterChip) => void;
  onAiReset?: () => void;
  detectedChips?: readonly DetectedFilterChip[];
  relaxedFilters?: readonly RelaxedFilterKey[];
  aiQuota?: AiQuotaStatus | null;
  creditBalance?: number | null;
  nlSearchCost?: number;
  aiDisabledMessage?: string | null;
  isAiLoading?: boolean;
  aiValidationError?: string | null;
  hasAiError?: boolean;
  isAuthenticated: boolean;
  isVerifiedUser: boolean;
  userEmail?: string | null;
  className?: string;
}

export function SearchCapsule({
  activeTab,
  onTabChange,
  catalogValue,
  onCatalogSearchChange,
  onQuickPreset,
  isCatalogLoading = false,
  hideQuickPresets = false,
  aiValue,
  onAiValueChange,
  onAiSubmit,
  onAiClear,
  onAiSamplePromptClick,
  onAiRemoveChip,
  onAiReset,
  detectedChips = [],
  relaxedFilters = [],
  aiQuota = null,
  creditBalance = null,
  nlSearchCost = CREDIT_COSTS.NL_SEARCH,
  aiDisabledMessage = null,
  isAiLoading = false,
  aiValidationError = null,
  hasAiError = false,
  isAuthenticated,
  isVerifiedUser,
  userEmail = null,
  className,
}: SearchCapsuleProps) {
  const router = useRouter();
  const [catalogInputValue, setCatalogInputValue] = useState(catalogValue);
  const debounceTimerRef = useRef<number | undefined>(undefined);
  const latestCommittedCatalogRef = useRef(catalogValue);

  useEffect(() => {
    if (catalogValue !== latestCommittedCatalogRef.current) {
      latestCommittedCatalogRef.current = catalogValue;
      setCatalogInputValue(catalogValue);
    }
  }, [catalogValue]);

  useEffect(() => {
    return () => {
      window.clearTimeout(debounceTimerRef.current);
    };
  }, []);

  function clearPendingDebounce() {
    window.clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = undefined;
  }

  const isAiTab = activeTab === "ai";
  const currentInputValue = isAiTab ? aiValue : catalogInputValue;
  const loginHref = buildAiLoginHref(aiValue);
  const verifyEmailHref = buildVerifyEmailHref(userEmail);

  function handleInputChange(nextValue: string) {
    if (isAiTab) {
      onAiValueChange(nextValue);
      return;
    }

    setCatalogInputValue(nextValue);
    clearPendingDebounce();

    debounceTimerRef.current = window.setTimeout(() => {
      const catalogQuery = nextValue.trim().slice(0, 120);
      if (catalogQuery !== latestCommittedCatalogRef.current.trim()) {
        latestCommittedCatalogRef.current = catalogQuery;
        onCatalogSearchChange(catalogQuery);
      }
    }, 300);
  }

  function handleClear() {
    if (isAiTab) {
      if (onAiClear) {
        onAiClear();
      } else {
        onAiValueChange("");
      }
      return;
    }

    clearPendingDebounce();
    setCatalogInputValue("");
    if (latestCommittedCatalogRef.current.trim() !== "") {
      latestCommittedCatalogRef.current = "";
      onCatalogSearchChange("");
    }
  }

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    clearPendingDebounce();

    if (isAiTab) {
      if (!isAuthenticated) {
        router.push(loginHref);
        return;
      }
      if (!isVerifiedUser) {
        router.push(verifyEmailHref);
        return;
      }
      onAiSubmit();
      return;
    }

    const catalogQuery = catalogInputValue.trim().slice(0, 120);
    latestCommittedCatalogRef.current = catalogQuery;
    onCatalogSearchChange(catalogQuery);
  }

  function handleQuickPillClick(preset: QuickSearchPreset) {
    clearPendingDebounce();
    onTabChange("catalog");
    if (onQuickPreset) {
      latestCommittedCatalogRef.current = preset.q;
      setCatalogInputValue(preset.q);
      onQuickPreset(preset);
      return;
    }
    latestCommittedCatalogRef.current = preset.q;
    setCatalogInputValue(preset.q);
    onCatalogSearchChange(preset.q);
  }

  function handleTabClick(nextTab: JobsSearchTab) {
    clearPendingDebounce();
    onTabChange(nextTab);
  }

  return (
    <div className={cn("space-y-3", className)}>
      {/* Sculptural Folder-Tab Search Dock matching Latih Karir Hero Geometry */}
      <div className="w-full">
        <div className="relative z-10 -mb-[1px] flex flex-wrap items-end justify-between gap-2">
          <div className="flex items-end">
            <div
              role="tablist"
              aria-label="Mode pencarian lowongan"
              className="inline-flex max-w-full flex-nowrap items-center gap-1 rounded-t-[16px] bg-surface px-1.5 pt-1.5 pb-1 shadow-[0_-6px_18px_rgba(60,0,0,0.08)]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={!isAiTab}
                onClick={() => handleTabClick("catalog")}
                className={cn(
                  "inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[10px] px-2.5 text-[11.5px] font-bold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson sm:min-h-[34px] sm:px-3.5 sm:text-xs",
                  !isAiTab
                    ? "bg-gradient-to-br from-[#E70000] to-[#C50000] text-white shadow-[0_4px_12px_rgba(197,0,0,0.24)]"
                    : "text-ink-secondary hover:bg-canvas-alt hover:text-ink",
                )}
              >
                <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Cari Katalog<span className="hidden sm:inline"> &middot; Gratis</span>
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isAiTab}
                onClick={() => handleTabClick("ai")}
                className={cn(
                  "inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[10px] px-2.5 text-[11.5px] font-bold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson sm:min-h-[34px] sm:px-3.5 sm:text-xs",
                  isAiTab
                    ? "bg-gradient-to-br from-[#E70000] to-[#C50000] text-white shadow-[0_4px_12px_rgba(197,0,0,0.24)]"
                    : "text-ink-secondary hover:bg-canvas-alt hover:text-ink",
                )}
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="sm:hidden">Cari AI</span>
                <span className="hidden sm:inline">Pencarian Pintar AI</span>
              </button>
            </div>
            <svg
              className="-ml-[1px] hidden h-[16px] w-[16px] shrink-0 sm:block"
              viewBox="0 0 18 18"
              fill="none"
              aria-hidden="true"
            >
              <path d="M0 0V18H18C8.06 18 0 9.94 0 0Z" fill="#FFFFFF" />
            </svg>
          </div>

          {!isAiTab && isCatalogLoading ? (
            <span className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold text-crimson shadow-xs">
              <span
                className="h-1.5 w-1.5 animate-pulse rounded-full bg-crimson"
                aria-hidden="true"
              />
              Memperbarui hasil…
            </span>
          ) : null}
        </div>

        {/* Pure-White Dot-Grid Sculpted Command Body */}
        <div className="relative rounded-[0_20px_22px_20px] border border-hairline bg-[radial-gradient(rgba(20,20,20,0.035)_1px,transparent_1px)] bg-[length:14px_14px] bg-surface p-3 shadow-[0_16px_38px_rgba(20,20,20,0.08)] sm:p-3.5">
          {/* AI Status / Credit Strip (Only shown in AI mode) */}
          {isAiTab ? (
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              {isVerifiedUser ? (
                <div className="flex flex-wrap items-center gap-2 font-medium text-ink-muted">
                  {aiDisabledMessage ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-accent-gap-border bg-accent-gap-soft px-2.5 py-0.5 font-semibold text-accent-gap">
                      Pemeliharaan Sementara
                    </span>
                  ) : null}
                  <span className="inline-flex items-center gap-1 rounded-full border border-crimson-border bg-crimson-soft px-2.5 py-0.5 font-bold text-crimson">
                    <Coins className="h-3 w-3" aria-hidden="true" />
                    <span>
                      <span className="tnum-strict">{nlSearchCost}</span> Kredit / kueri baru
                    </span>
                  </span>
                  {typeof creditBalance === "number" ? (
                    <span>
                      Saldo:{" "}
                      <Link
                        href="/credits"
                        prefetch={false}
                        className={cn(
                          "font-bold hover:underline",
                          creditBalance < nlSearchCost ? "text-danger" : "text-crimson",
                        )}
                      >
                        <span className="tnum-strict">{creditBalance}</span> kredit
                      </Link>
                    </span>
                  ) : aiQuota ? (
                    <span>
                      Sisa:{" "}
                      <span className="tnum-strict font-semibold text-crimson">
                        {aiQuota.remaining}
                      </span>
                    </span>
                  ) : null}
                </div>
              ) : isAuthenticated ? (
                <div className="inline-flex flex-wrap items-center gap-2 rounded-full bg-canvas-alt py-1 pr-3.5 pl-1.5 text-xs ring-1 ring-inset ring-hairline">
                  <span className="inline-flex items-center gap-1 rounded-full bg-accent-gap px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                    Verifikasi Email
                  </span>
                  <span className="font-medium text-ink-secondary">
                    untuk mengklaim +20 kredit &amp; aktifkan Pencarian Pintar AI
                  </span>
                </div>
              ) : (
                <div className="inline-flex flex-wrap items-center gap-2 rounded-full bg-canvas-alt py-1 pr-3.5 pl-1.5 text-xs ring-1 ring-inset ring-hairline">
                  <span className="inline-flex items-center gap-1 rounded-full bg-obsidian px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                    <Sparkles className="h-3 w-3 text-crimson-bright" aria-hidden="true" />
                    <span>+20 Kredit Gratis</span>
                  </span>
                  <span className="font-medium text-ink-secondary">
                    saat daftar &amp; verifikasi (+10 lengkapi profil)
                  </span>
                </div>
              )}
            </div>
          ) : null}
          {/* Search input & submit row */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex min-w-0 flex-1 items-center">
              {isAiTab ? (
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
                type="search"
                name={isAiTab ? "ai_query" : "q"}
                value={currentInputValue}
                onChange={(event) => handleInputChange(event.target.value)}
                maxLength={isAiTab ? 300 : 120}
                aria-label={
                  isAiTab
                    ? "Ceritakan lowongan yang kamu cari dengan bahasa sehari-hari"
                    : "Cari posisi, perusahaan, atau keahlian"
                }
                placeholder={
                  isAiTab
                    ? "Misal: backend engineer golang yang bisa remote di Jakarta..."
                    : "Posisi, skill, atau perusahaan (mis. Admin, UI/UX, GoTo)..."
                }
                className="h-11 min-h-[44px] w-full rounded-[12px] border border-[#E5E7EB] bg-[#F8F9FA] pl-10 pr-11 text-sm text-ink placeholder:text-ink-muted transition-all focus:border-crimson-bright/45 focus:bg-white focus:outline-none focus:ring-3 focus:ring-crimson-bright/10"
              />
              {currentInputValue.length > 0 ? (
                <button
                  type="button"
                  onClick={handleClear}
                  aria-label="Hapus kata kunci pencarian"
                  className="absolute right-1 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            {isAiTab && !isAuthenticated ? (
              <Link
                href={loginHref}
                prefetch={false}
                className={buttonVariants({
                  variant: "primary",
                  size: "lg",
                  className:
                    "min-h-[44px] w-full shrink-0 rounded-[12px_15px_18px_12px] bg-gradient-to-br from-[#E70000] to-[#C50000] px-5 shadow-[0_8px_18px_rgba(197,0,0,0.22)] hover:from-[#C50000] hover:to-[#9E0000] sm:w-auto",
                })}
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Masuk &amp; Cari Pakai AI &rarr;</span>
              </Link>
            ) : isAiTab && !isVerifiedUser ? (
              <Link
                href={verifyEmailHref}
                prefetch={false}
                className={buttonVariants({
                  variant: "primary",
                  size: "lg",
                  className:
                    "min-h-[44px] w-full shrink-0 rounded-[12px_15px_18px_12px] bg-gradient-to-br from-[#E70000] to-[#C50000] px-5 shadow-[0_8px_18px_rgba(197,0,0,0.22)] hover:from-[#C50000] hover:to-[#9E0000] sm:w-auto",
                })}
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Verifikasi Email &amp; Cari &rarr;</span>
              </Link>
            ) : (
              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={isAiTab && (isAiLoading || Boolean(aiDisabledMessage))}
                className="min-h-[44px] w-full shrink-0 rounded-[12px_15px_18px_12px] bg-gradient-to-br from-[#E70000] to-[#C50000] px-5 shadow-[0_8px_18px_rgba(197,0,0,0.22)] hover:from-[#C50000] hover:to-[#9E0000] sm:w-auto"
              >
                <span>Temukan Loker</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            )}
          </form>

          {/* Enhanced Inline Alerts */}
          {isAiTab && aiDisabledMessage ? (
            <div
              role="status"
              className="mt-3 flex items-start gap-2.5 rounded-[12px] border border-accent-gap-border border-l-4 border-l-amber-500 bg-accent-gap-soft/75 px-3.5 py-2.5 text-xs text-accent-gap"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p className="font-semibold leading-relaxed">{aiDisabledMessage}</p>
            </div>
          ) : null}

          {isAiTab && aiValidationError ? (
            <div
              role="alert"
              className="mt-3 flex items-start gap-2.5 rounded-[12px] border border-crimson-border border-l-4 border-l-crimson bg-crimson-soft/80 px-3.5 py-2.5 text-xs text-crimson-dark"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-crimson" aria-hidden="true" />
              <p className="font-semibold leading-relaxed">{aiValidationError}</p>
            </div>
          ) : null}

          {/* Verified AI Search: Detected Filter Chips Bar */}
          {isAiTab && isVerifiedUser && detectedChips.length > 0 && !hasAiError ? (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-hairline pt-3">
              <span className="text-xs font-bold text-ink-secondary">Filter terdeteksi:</span>

              {detectedChips.map((chip) => {
                const isRelaxedChip =
                  chip.key !== "skill" && relaxedFilters.includes(chip.key as RelaxedFilterKey);

                return (
                  <span
                    key={`${chip.key}:${chip.value}`}
                    title={
                      isRelaxedChip
                        ? "Filter ini dilonggarkan otomatis agar hasil relevan tetap muncul"
                        : undefined
                    }
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border py-0 pl-3 pr-0.5 text-xs font-semibold sm:py-0.5 sm:pr-1.5",
                      isRelaxedChip
                        ? "border-dashed border-[#F59E0B] bg-accent-gap-soft text-accent-gap"
                        : "border-crimson-border bg-crimson-soft text-crimson",
                    )}
                  >
                    <span className={isRelaxedChip ? "line-through decoration-[#B45309]/70" : ""}>
                      {chip.label}
                    </span>
                    {isRelaxedChip ? (
                      <span className="text-[10px] font-medium opacity-90">(dilonggarkan)</span>
                    ) : null}
                    <button
                      type="button"
                      disabled={isAiLoading}
                      onClick={() => onAiRemoveChip?.(chip)}
                      aria-label={`Hapus filter ${chip.label}`}
                      className={cn(
                        "inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 disabled:cursor-not-allowed disabled:opacity-50 sm:h-5 sm:w-5 sm:min-h-0 sm:min-w-0",
                        isRelaxedChip
                          ? "text-accent-gap hover:bg-accent-gap-soft hover:text-accent-gap focus-visible:outline-[#B45309]"
                          : "text-crimson hover:bg-crimson-tint hover:text-crimson-dark focus-visible:outline-crimson",
                      )}
                    >
                      <X className="h-3.5 w-3.5 sm:h-3 sm:w-3" aria-hidden="true" />
                    </button>
                  </span>
                );
              })}

              {onAiReset ? (
                <button
                  type="button"
                  disabled={isAiLoading}
                  onClick={onAiReset}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-full px-3 text-xs font-semibold text-ink-muted transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-[32px] sm:px-2.5"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Atur ulang</span>
                </button>
              ) : null}
            </div>
          ) : null}

          {/* Verified AI Search: Quick Sample Prompts */}
          {isAiTab && isVerifiedUser ? (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-hairline pt-3">
              <span className="text-xs font-semibold text-ink-muted">Contoh pencarian:</span>
              {AI_SAMPLE_PROMPTS.map((promptText) => (
                <button
                  key={promptText}
                  type="button"
                  disabled={isAiLoading}
                  onClick={() => onAiSamplePromptClick?.(promptText)}
                  className="inline-flex min-h-[40px] cursor-pointer items-center rounded-[10px] border border-hairline bg-surface-input px-3 text-xs font-semibold text-ink-secondary transition-colors hover:border-crimson-border hover:bg-crimson-soft hover:text-crimson focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-[32px]"
                >
                  {promptText}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {/* Subtle Quick Search Presets (Catalog mode, single uncluttered line) */}
      {!isAiTab && !hideQuickPresets ? (
        <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:flex-wrap md:gap-2 md:overflow-visible md:pb-0">
          <span className="shrink-0 text-[11.5px] font-bold tracking-wide text-ink-muted uppercase">
            Populer:
          </span>
          {QUICK_SEARCH_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => handleQuickPillClick(preset)}
              className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center whitespace-nowrap rounded-[10px] border border-hairline bg-surface px-3 text-xs font-semibold text-ink-secondary transition-all hover:-translate-y-[1px] hover:border-crimson-border hover:bg-crimson-soft hover:text-crimson focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson sm:min-h-[32px]"
            >
              {preset.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
