"use client";

import type { DetectedFilterChip } from "@lamarin/ai";
import type { HybridSearchFilters } from "@lamarin/db";
import {
  AlertTriangle,
  ArrowRight,
  Compass,
  Info,
  Loader2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import type { SavedBookmarkRef } from "@/components/catalog/JobBookmarkButton";
import { MonogramJobCard } from "@/components/catalog/MonogramJobCard";
import { AiSearchCardSkeleton } from "@/components/search/AiSearchSkeletons";
import type { AiSearchErrorState } from "@/components/search/useAiJobSearch";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { cn } from "@/components/ui/cn";
import { AI_SEARCH_MAX_RESULTS, type AiSearchResponseData } from "@/lib/search/ai-search";

const TRANSPARENCY_STEPS = [
  {
    step: "01",
    title: "Tulis Keinginanmu",
    description:
      "Ketik posisi, keahlian, lokasi, atau cara kerja yang kamu incar dengan kalimat sehari-hari.",
    sample: "“magang ui/ux remote”",
    icon: Sparkles,
  },
  {
    step: "02",
    title: "Deteksi Filter Otomatis",
    description:
      "Sistem memecah peran, bidang karier, mode kerja, kota, dan skill menjadi filter yang bisa kamu lepas kapan saja.",
    sample: "Magang · UI/UX · Remote",
    icon: SlidersHorizontal,
  },
  {
    step: "03",
    title: "Urutan Paling Relevan",
    description:
      "Lowongan diurutkan berdasarkan kedekatan makna pencarian, kecocokan skill, dan kelengkapan info.",
    sample: "Cocok dengan profilmu",
    icon: Compass,
  },
] as const;
export interface AiSearchResultsPanelProps {
  isAuthenticated: boolean;
  isVerifiedUser: boolean;
  userEmail?: string | null;
  aiQueryInput: string;
  activeQuery: string;
  searchResult: AiSearchResponseData | null;
  detectedChips: readonly DetectedFilterChip[];
  hasSearched: boolean;
  isLoading: boolean;
  isLoadingMore?: boolean;
  loadMoreError?: string | null;
  hasMore?: boolean;
  totalAvailable?: number;
  errorState: AiSearchErrorState | null;
  savedJobMap: Record<string, SavedBookmarkRef>;
  preferredSalaryMin?: number | null;
  nowMs: number;
  onSavedChange: (jobId: string, next: SavedBookmarkRef | null) => void;
  onRetry: () => void;
  onLoadMore?: () => void;
  onClearDetectedFilters: () => void;
  onReset: () => void;
  onSwitchToCatalog: () => void;
}

export function buildAiLoginHref(rawQuery: string): string {
  const trimmed = rawQuery.trim().slice(0, 300);
  const nextPath =
    trimmed.length > 0 ? `/jobs?tab=ai&q=${encodeURIComponent(trimmed)}` : "/jobs?tab=ai";
  return `/login?next=${encodeURIComponent(nextPath)}`;
}

export function buildVerifyEmailHref(email?: string | null): string {
  const clean = email?.trim();
  return clean && clean.length > 0
    ? `/verify-email?email=${encodeURIComponent(clean)}`
    : "/verify-email";
}

export function AiSearchResultsPanel({
  isAuthenticated,
  isVerifiedUser,
  aiQueryInput,
  activeQuery,
  searchResult,
  detectedChips,
  hasSearched,
  isLoading,
  isLoadingMore = false,
  loadMoreError = null,
  hasMore,
  totalAvailable,
  errorState,
  savedJobMap,
  preferredSalaryMin = null,
  nowMs,
  onSavedChange,
  onRetry,
  onLoadMore,
  onClearDetectedFilters,
  onReset,
  onSwitchToCatalog,
}: AiSearchResultsPanelProps) {
  const loginHref = buildAiLoginHref(aiQueryInput);
  if (!isVerifiedUser) {
    return (
      <section
        aria-label="Cara Kerja Pencarian Pintar"
        className="overflow-hidden rounded-[24px] bg-surface shadow-[0_14px_38px_rgba(20,20,20,0.06)] ring-1 ring-hairline"
      >
        <div className="grid grid-cols-1 lg:grid-cols-[330px_1fr] xl:grid-cols-[360px_1fr]">
          {/* Left Obsidian Editorial Anchor — High Contrast, Zero Generic Top Border, Zero Duplicate CTA */}
          <div className="bg-obsidian-surface relative flex flex-col justify-between gap-6 overflow-hidden p-6 text-white sm:p-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-20 -left-16 h-56 w-56 rounded-full bg-crimson-bright/22 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.22)_1px,transparent_1px)] bg-[length:20px_20px] opacity-[0.07]"
            />

            <div className="relative z-10">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/8 px-3 py-1 text-[10.5px] font-extrabold tracking-[0.11em] text-white/90 uppercase">
                <span className="h-1.5 w-1.5 rounded-full bg-crimson-bright" aria-hidden="true" />
                <span>Cara Kerja Pencarian Pintar</span>
              </span>

              <h2 className="mt-4 text-[21px] font-extrabold leading-[1.2] tracking-[-0.025em] text-white sm:text-[23px]">
                {!isAuthenticated
                  ? "Cari lowongan cukup lewat satu kalimat alami."
                  : "Verifikasi email untuk membuka Pencarian Pintar AI."}
              </h2>

              <p className="mt-2.5 text-[13.5px] leading-relaxed text-white/70">
                {!isAuthenticated
                  ? "Tak perlu centang puluhan filter satu per satu — AI membaca niat kariermu dan langsung menyusun loker paling relevan."
                  : "Konfirmasi alamat emailmu sekali saja untuk mengklaim +20 kredit awal dan mencari lowongan dengan bahasa sehari-hari."}
              </p>
            </div>

            {/* Subtle Trust & Effort-Reduction Proof Pills */}
            <div className="relative z-10 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4 text-[11px] font-bold text-white/80">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/8 px-2.5 py-1">
                <Sparkles className="h-3 w-3 text-crimson-bright" aria-hidden="true" />
                <span>+20 Kredit Awal</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/8 px-2.5 py-1">
                <SlidersHorizontal className="h-3 w-3 text-white/70" aria-hidden="true" />
                <span>Filter Transparan</span>
              </span>
            </div>
          </div>

          {/* Right Connected 3-Step Visual Progression Flow (Zero Overlap on Step Numbers) */}
          <div className="relative flex flex-col justify-center bg-surface p-6 sm:p-8">
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-3 sm:gap-5 lg:gap-6">
              {TRANSPARENCY_STEPS.map((item, idx) => {
                const Icon = item.icon;
                const isMiddle = idx === 1;
                const isLast = idx === 2;

                return (
                  <div key={item.step} className="relative flex flex-col justify-between gap-4">
                    <div>
                      {/* Clean Step Header: Icon + Pill Number + Non-overlapping Connector Rail */}
                      <div className="flex items-center gap-2.5">
                        <span
                          className={cn(
                            "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] shadow-xs",
                            isLast
                              ? "bg-obsidian text-white"
                              : isMiddle
                                ? "bg-crimson-soft text-crimson ring-1 ring-crimson-border"
                                : "bg-canvas-alt text-ink ring-1 ring-hairline",
                          )}
                        >
                          <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                        </span>

                        <span
                          className={cn(
                            "tnum-strict inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-extrabold tracking-[0.04em]",
                            isLast
                              ? "bg-obsidian/8 text-obsidian"
                              : isMiddle
                                ? "bg-crimson-soft text-crimson"
                                : "bg-canvas-alt text-ink-muted ring-1 ring-inset ring-hairline",
                          )}
                        >
                          {item.step}
                        </span>

                        {!isLast ? (
                          <span
                            aria-hidden="true"
                            className="hidden h-[1.5px] flex-1 rounded-full bg-gradient-to-r from-crimson-border/90 to-hairline sm:block"
                          />
                        ) : null}
                      </div>

                      <h3 className="mt-4 text-[14.5px] font-extrabold tracking-[-0.015em] text-ink">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-muted">
                        {item.description}
                      </p>
                    </div>

                    {/* Concrete Micro-Example Chip */}
                    <div className="pt-1">
                      <span
                        className={cn(
                          "inline-flex max-w-full items-center truncate rounded-[9px] px-2.5 py-1 text-[11px] font-bold",
                          isLast
                            ? "bg-obsidian/6 text-obsidian"
                            : isMiddle
                              ? "bg-crimson-soft text-crimson"
                              : "bg-canvas-alt text-ink-secondary ring-1 ring-inset ring-hairline",
                        )}
                      >
                        {item.sample}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    );
  }

  const items = searchResult?.items ?? [];
  const currentFilters: HybridSearchFilters | null = searchResult?.detectedFilters ?? null;
  const resolvedTotalAvailable = Math.min(
    AI_SEARCH_MAX_RESULTS,
    Math.max(items.length, totalAvailable ?? searchResult?.totalAvailable ?? items.length),
  );
  const canLoadMore =
    Boolean(hasMore ?? searchResult?.hasMore) && items.length < resolvedTotalAvailable;
  const isNarrowExactResult =
    !canLoadMore &&
    items.length > 0 &&
    items.length < 12 &&
    !searchResult?.relaxed &&
    detectedChips.length > 0;

  return (
    <div className="space-y-5">
      {/* Status Banners */}
      {errorState ? (
        <div
          role="alert"
          className={cn(
            "relative overflow-hidden rounded-[22px] bg-surface shadow-[0_12px_30px_rgba(20,20,20,0.06)] ring-1",
            errorState.isRateOrQuotaLimit ? "ring-accent-gap-border" : "ring-crimson-border",
          )}
        >
          <div className="flex flex-col items-center gap-4 p-5 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
            <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start sm:gap-3.5">
              <span
                className={cn(
                  "flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px]",
                  errorState.isRateOrQuotaLimit
                    ? "bg-accent-gap-soft text-accent-gap ring-1 ring-accent-gap-border"
                    : "bg-gradient-to-br from-[#E70000] to-[#C50000] text-white shadow-[0_8px_18px_rgba(197,0,0,0.22)] ring-4 ring-crimson-soft sm:ring-0",
                )}
              >
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 space-y-1 text-sm">
                <p className="font-extrabold tracking-[-0.015em] text-ink">{errorState.message}</p>
                {errorState.isInsufficientCredits ? (
                  <p className="text-xs leading-relaxed text-ink-muted">
                    Kumpulkan kredit gratis lewat check-in &amp; misi, top up instan, atau pakai
                    Cari Katalog gratis kapan saja.
                  </p>
                ) : errorState.isRateOrQuotaLimit ? (
                  <p className="text-xs leading-relaxed text-ink-muted">
                    Katalog lowongan reguler tetap bebas dipakai kapan saja tanpa batas.
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {errorState.isInsufficientCredits ? (
                <>
                  <Link
                    href="/credits#misi"
                    className={buttonVariants({
                      variant: "secondary",
                      size: "sm",
                      className: "min-h-[40px] rounded-[10px] sm:min-h-[36px]",
                    })}
                  >
                    Klaim Misi Gratis
                  </Link>
                  <Link
                    href="/credits#topup"
                    className={buttonVariants({
                      variant: "primary",
                      size: "sm",
                      className: "min-h-[40px] rounded-[10px] sm:min-h-[36px]",
                    })}
                  >
                    Top Up Kredit
                  </Link>
                </>
              ) : null}

              {errorState.isAuthError ? (
                <Link
                  href={loginHref}
                  className={buttonVariants({
                    variant: "primary",
                    size: "sm",
                    className: "min-h-[40px] rounded-[10px] sm:min-h-[36px]",
                  })}
                >
                  Masuk Ulang
                </Link>
              ) : null}

              {!errorState.isRateOrQuotaLimit &&
              !errorState.isAuthError &&
              activeQuery.length >= 3 ? (
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={onRetry}
                  className="min-h-[40px] rounded-[10px] sm:min-h-[36px]"
                >
                  Coba Lagi
                </Button>
              ) : null}

              <Button
                type="button"
                variant={
                  errorState.isRateOrQuotaLimit && !errorState.isInsufficientCredits
                    ? "primary"
                    : "secondary"
                }
                size="sm"
                onClick={onSwitchToCatalog}
                className="min-h-[40px] rounded-[10px] sm:min-h-[36px]"
              >
                <span>Cari Katalog Gratis</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {!isLoading && !errorState && searchResult?.relaxed && searchResult.relaxationMessage ? (
        <div
          role="status"
          className="flex flex-wrap items-center gap-2.5 rounded-[16px] border border-accent-gap-border bg-surface px-4 py-3 text-sm text-ink shadow-xs"
        >
          <Chip variant="amber" className="font-bold">
            LONGGAR
          </Chip>
          <span className="font-medium text-ink-secondary">{searchResult.relaxationMessage}</span>
        </div>
      ) : null}

      {!isLoading && !errorState && searchResult?.degradedMode && searchResult.degradedNotice ? (
        <div
          role="status"
          className="flex flex-wrap items-center gap-2.5 rounded-[16px] border border-hairline bg-surface px-4 py-3 text-sm text-ink-secondary shadow-xs"
        >
          <Chip variant="amber" className="gap-1 font-bold">
            <Info className="h-3 w-3" aria-hidden="true" />
            <span>MODE CADANGAN</span>
          </Chip>
          <span>{searchResult.degradedNotice}</span>
        </div>
      ) : null}

      {/* Results / Loading / Empty States */}
      {isLoading ? (
        <div role="status" aria-live="polite" className="space-y-4">
          <div className="flex items-center gap-2 text-sm font-medium text-crimson">
            <Sparkles className="h-4 w-4 animate-pulse" aria-hidden="true" />
            <span>Mendeteksi filter &amp; mencocokkan lowongan paling relevan...</span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            <AiSearchCardSkeleton />
            <AiSearchCardSkeleton />
            <AiSearchCardSkeleton />
            <AiSearchCardSkeleton />
            <AiSearchCardSkeleton />
            <AiSearchCardSkeleton />
          </div>
        </div>
      ) : !hasSearched && !errorState ? (
        <section
          aria-label="Cara Kerja Pencarian Pintar"
          className="overflow-hidden rounded-[24px] bg-surface shadow-[0_14px_38px_rgba(20,20,20,0.06)] ring-1 ring-hairline"
        >
          <div className="grid grid-cols-1 lg:grid-cols-[330px_1fr] xl:grid-cols-[360px_1fr]">
            <div className="bg-obsidian-surface relative flex flex-col justify-between gap-6 overflow-hidden p-6 text-white sm:p-8">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-20 -left-16 h-56 w-56 rounded-full bg-crimson-bright/22 blur-3xl"
              />
              <div className="relative z-10">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/8 px-3 py-1 text-[10.5px] font-extrabold tracking-[0.11em] text-white/90 uppercase">
                  <span className="h-1.5 w-1.5 rounded-full bg-crimson-bright" aria-hidden="true" />
                  <span>Cara Kerja Pencarian Pintar</span>
                </span>
                <h2 className="mt-4 text-[21px] font-extrabold leading-[1.2] tracking-[-0.025em] text-white sm:text-[23px]">
                  Mulai dengan satu kalimat pencarian alami.
                </h2>
                <p className="mt-2.5 text-[13.5px] leading-relaxed text-white/70">
                  Pilih salah satu contoh di atas atau tulis kebutuhan kariermu sendiri di kolom
                  pencarian.
                </p>
              </div>

              <div className="relative z-10 border-t border-white/10 pt-4">
                <button
                  type="button"
                  onClick={onSwitchToCatalog}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-white/80 transition-colors hover:text-white"
                >
                  <span>Lihat Semua Katalog</span>
                  <ArrowRight className="h-3.5 w-3.5 text-crimson-bright" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="relative flex flex-col justify-center bg-surface p-6 sm:p-8">
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-3 sm:gap-5 lg:gap-6">
                {TRANSPARENCY_STEPS.map((item, idx) => {
                  const Icon = item.icon;
                  const isMiddle = idx === 1;
                  const isLast = idx === 2;

                  return (
                    <div key={item.step} className="relative flex flex-col justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2.5">
                          <span
                            className={cn(
                              "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] shadow-xs",
                              isLast
                                ? "bg-obsidian text-white"
                                : isMiddle
                                  ? "bg-crimson-soft text-crimson ring-1 ring-crimson-border"
                                  : "bg-canvas-alt text-ink ring-1 ring-hairline",
                            )}
                          >
                            <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                          </span>
                          <span
                            className={cn(
                              "tnum-strict inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-extrabold tracking-[0.04em]",
                              isLast
                                ? "bg-obsidian/8 text-obsidian"
                                : isMiddle
                                  ? "bg-crimson-soft text-crimson"
                                  : "bg-canvas-alt text-ink-muted ring-1 ring-inset ring-hairline",
                            )}
                          >
                            {item.step}
                          </span>
                          {!isLast ? (
                            <span
                              aria-hidden="true"
                              className="hidden h-[1.5px] flex-1 rounded-full bg-gradient-to-r from-crimson-border/90 to-hairline sm:block"
                            />
                          ) : null}
                        </div>
                        <h3 className="mt-4 text-[14.5px] font-extrabold tracking-[-0.015em] text-ink">
                          {item.title}
                        </h3>
                        <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-muted">
                          {item.description}
                        </p>
                      </div>
                      <div className="pt-1">
                        <span
                          className={cn(
                            "inline-flex max-w-full items-center truncate rounded-[9px] px-2.5 py-1 text-[11px] font-bold",
                            isLast
                              ? "bg-obsidian/6 text-obsidian"
                              : isMiddle
                                ? "bg-crimson-soft text-crimson"
                                : "bg-canvas-alt text-ink-secondary ring-1 ring-inset ring-hairline",
                          )}
                        >
                          {item.sample}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      ) : hasSearched && !errorState && items.length === 0 ? (
        <div className="rounded-[20px] border border-hairline bg-white px-5 py-10 text-center shadow-card sm:px-8 sm:py-12">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-crimson-border bg-crimson-soft text-crimson">
            <Search className="h-6 w-6" aria-hidden="true" />
          </div>

          <h2 className="mt-4 text-lg font-bold tracking-tight text-ink">
            Belum ada lowongan yang pas untuk pencarian ini
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-ink-muted">
            Coba hapus sebagian filter yang terdeteksi, ubah kata kunci lebih umum, atau telusuri
            seluruh katalog lowongan aktif secara gratis.
          </p>

          <div className="mt-6 flex flex-col items-center justify-center gap-2.5 sm:flex-row sm:flex-wrap">
            {detectedChips.length > 0 ? (
              <Button
                type="button"
                variant="primary"
                size="lg"
                onClick={onClearDetectedFilters}
                className="min-h-[44px] w-full sm:w-auto"
              >
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                <span>Lepas Filter Terdeteksi</span>
              </Button>
            ) : null}

            <Button
              type="button"
              variant={detectedChips.length > 0 ? "secondary" : "primary"}
              size="lg"
              onClick={onReset}
              className="min-h-[44px] w-full sm:w-auto"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Atur Ulang Pencarian</span>
            </Button>

            <Button
              type="button"
              variant="soft"
              size="lg"
              onClick={onSwitchToCatalog}
              className="min-h-[44px] w-full sm:w-auto"
            >
              <span>Jelajahi Katalog Gratis</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      ) : !errorState && items.length > 0 ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium text-ink-secondary">
              {resolvedTotalAvailable > items.length ? (
                <>
                  Menampilkan{" "}
                  <span className="tnum-strict font-bold text-ink">{items.length}</span> dari{" "}
                  <span className="tnum-strict font-bold text-ink">
                    {resolvedTotalAvailable}
                  </span>{" "}
                  lowongan paling relevan untuk{" "}
                  <span className="font-semibold text-ink">
                    &ldquo;{searchResult?.query}&rdquo;
                  </span>
                </>
              ) : (
                <>
                  Menampilkan{" "}
                  <span className="tnum-strict font-bold text-ink">{items.length}</span>{" "}
                  lowongan paling relevan untuk{" "}
                  <span className="font-semibold text-ink">
                    &ldquo;{searchResult?.query}&rdquo;
                  </span>
                </>
              )}
            </p>

            {currentFilters && detectedChips.length === 0 ? (
              <span className="text-xs text-ink-muted">
                Pencarian bebas tanpa batas filter khusus
              </span>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {items.map((item) => {
              const roundedRelevance = Math.max(0, Math.min(100, Math.round(item.relevanceScore)));
              const highlightTerms = item.matchedTerms.slice(0, 3);

              return (
                <div
                  key={item.id}
                  className="flex h-full flex-col overflow-hidden rounded-[16px] border border-hairline bg-white shadow-card transition hover:border-crimson-border hover:shadow-elevated"
                >
                  <div className="flex items-center justify-between gap-2.5 border-b border-hairline bg-canvas-alt px-4 py-2.5">
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-crimson-border bg-crimson-soft px-2.5 py-0.5 text-xs font-semibold text-crimson">
                      <span>Relevansi</span>
                      <span className="tnum-strict font-extrabold">{roundedRelevance}%</span>
                    </span>

                    {highlightTerms.length > 0 ? (
                      <p
                        title={item.matchedTerms.join(", ")}
                        className="min-w-0 truncate text-xs text-ink-muted"
                      >
                        Cocok:{" "}
                        <span className="font-semibold text-ink-secondary">
                          {highlightTerms.join(" · ")}
                        </span>
                      </p>
                    ) : null}
                  </div>

                  <MonogramJobCard
                    job={item}
                    nowMs={nowMs}
                    savedApplication={savedJobMap[item.id] ?? null}
                    canBookmark={isVerifiedUser}
                    bookmarkLoginHref={
                      !isAuthenticated ? `/login?next=/jobs/${item.id}` : "/verify-email"
                    }
                    preferredSalaryMin={currentFilters?.salaryMin ?? preferredSalaryMin ?? null}
                    onSavedChange={onSavedChange}
                    className="flex-1 rounded-none border-0 shadow-none hover:shadow-none"
                  />
                </div>
              );
            })}
          </div>

          {canLoadMore ? (
            <div className="flex flex-col gap-3 rounded-[16px] border border-hairline bg-white px-4 py-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <p className="text-xs font-medium text-ink-muted">
                  Menampilkan{" "}
                  <span className="tnum-strict font-bold text-ink">{items.length}</span> dari{" "}
                  <span className="tnum-strict font-bold text-ink">
                    {resolvedTotalAvailable}
                  </span>{" "}
                  lowongan teratas
                </p>
                {loadMoreError ? (
                  <p role="alert" className="text-xs font-medium text-danger">
                    {loadMoreError}
                  </p>
                ) : null}
              </div>

              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={onLoadMore}
                disabled={isLoadingMore || !onLoadMore}
                className="min-h-[44px] w-full shrink-0 sm:w-auto"
              >
                {isLoadingMore ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Memuat Lowongan…</span>
                  </>
                ) : (
                  <span>{loadMoreError ? "Coba Muat Lagi" : "Muat Lebih Banyak"}</span>
                )}
              </Button>
            </div>
          ) : isNarrowExactResult ? (
            <div className="flex flex-col gap-3 rounded-[16px] border border-hairline bg-white px-4 py-4 shadow-card lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-ink">
                  Hanya ada <span className="tnum-strict font-bold">{items.length}</span> kecocokan
                  persis untuk seluruh filter aktif
                </p>
                <p className="text-xs leading-relaxed text-ink-muted">
                  Lepas salah satu chip filter di atas (atau lepas semua filter sekaligus) untuk
                  menampilkan lebih banyak lowongan relevan, atau jelajahi katalog reguler.
                </p>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center lg:shrink-0">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={onClearDetectedFilters}
                  className="min-h-[44px] w-full sm:min-h-[38px] sm:w-auto"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Lepas Filter Terdeteksi</span>
                </Button>

                <Button
                  type="button"
                  variant="soft"
                  size="sm"
                  onClick={onSwitchToCatalog}
                  className="min-h-[44px] w-full sm:min-h-[38px] sm:w-auto"
                >
                  <span>Jelajahi Katalog Gratis</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          ) : items.length < 12 ? (
            <div className="flex flex-col gap-3 rounded-[16px] border border-hairline bg-white px-4 py-4 shadow-card lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-ink">
                  Menampilkan <span className="tnum-strict font-bold">{items.length}</span> lowongan
                  paling relevan yang tersedia saat ini
                </p>
                <p className="text-xs leading-relaxed text-ink-muted">
                  Coba kata kunci yang lebih umum atau telusuri seluruh lowongan aktif di katalog
                  gratis.
                </p>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center lg:shrink-0">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={onReset}
                  className="min-h-[44px] w-full sm:min-h-[38px] sm:w-auto"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Atur Ulang Pencarian</span>
                </Button>

                <Button
                  type="button"
                  variant="soft"
                  size="sm"
                  onClick={onSwitchToCatalog}
                  className="min-h-[44px] w-full sm:min-h-[38px] sm:w-auto"
                >
                  <span>Jelajahi Katalog Gratis</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-between gap-3 rounded-[16px] border border-hairline bg-white px-4 py-4 shadow-card sm:flex-row">
              <p className="text-xs font-medium text-ink-muted">
                Menampilkan{" "}
                <span className="tnum-strict font-bold text-ink">{items.length}</span>{" "}
                lowongan · Semua hasil teratas yang paling relevan sudah ditampilkan
              </p>

              <Button
                type="button"
                variant="soft"
                size="sm"
                onClick={onSwitchToCatalog}
                className="min-h-[44px] w-full shrink-0 sm:min-h-[36px] sm:w-auto"
              >
                <span>Jelajahi Katalog Gratis</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
