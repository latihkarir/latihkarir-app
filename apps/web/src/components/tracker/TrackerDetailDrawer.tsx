"use client";

import type {
  ApplicationStatus,
  CoverLetterLanguage,
  CoverLetterTone,
  ExperienceLevel,
} from "@lamarin/db";
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Loader2,
  MapPin,
  Sparkles,
  StickyNote,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import Link from "next/link";
import { type KeyboardEvent as ReactKeyboardEvent, useEffect, useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { cn } from "@/components/ui/cn";
import { Monogram } from "@/components/ui/Monogram";
import {
  CLUSTER_META,
  formatCatalogSalaryDisplay,
  formatEmploymentExperienceText,
  getPortalDisplayLabel,
  sanitizeSummaryShortDisplay,
  WORK_MODE_LABELS,
} from "@/lib/catalog/format";
import { safeExternalUrl } from "@/lib/security/url";
import { CoverLetterCard } from "./CoverLetterCard";
import type { NoteSaveState, TrackerDrawerTab } from "./TrackerCard";
import {
  formatShortDateId,
  NOTE_QUICK_TEMPLATES,
  TRACKER_COLUMN_MAP,
  TRACKER_COLUMNS,
  type TrackerApplicationItem,
} from "./tracker-constants";

interface DrawerJobEnrichment {
  summaryShort: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string;
  experienceLevel: ExperienceLevel;
  matchedSkills: string[];
  missingSkills: string[];
  latestCoverLetter: {
    content: string;
    language: CoverLetterLanguage;
    tone: CoverLetterTone;
  } | null;
}

export interface TrackerDetailDrawerProps {
  item: TrackerApplicationItem | null;
  activeTab: TrackerDrawerTab;
  onTabChange: (tab: TrackerDrawerTab) => void;
  onClose: () => void;
  noteText: string;
  noteSaveState: NoteSaveState;
  isStatusPending: boolean;
  isDeletePending: boolean;
  hasPrev?: boolean;
  hasNext?: boolean;
  positionLabel?: string;
  onNavigate?: (direction: "prev" | "next") => void;
  onStatusChange: (applicationId: string, nextStatus: ApplicationStatus) => void;
  onNotesChange: (applicationId: string, nextValue: string) => void;
  onNotesBlur: (applicationId: string) => void;
  onInsertNoteTemplate: (applicationId: string, snippet: string) => void;
  onDeleteConfirm: (applicationId: string) => void;
  onCoverLetterReady: (jobId: string) => void;
  focusNotesRequestKey?: number;
}

function parseJobEnrichment(payload: unknown): DrawerJobEnrichment | null {
  if (!payload || typeof payload !== "object" || !("data" in payload)) {
    return null;
  }
  const data = payload.data as Record<string, unknown> | null;
  if (!data || typeof data !== "object") {
    return null;
  }

  const userContext =
    data.userContext && typeof data.userContext === "object"
      ? (data.userContext as Record<string, unknown>)
      : null;

  const matchReview =
    userContext?.matchReview && typeof userContext.matchReview === "object"
      ? (userContext.matchReview as Record<string, unknown>)
      : null;

  const latestRaw =
    userContext?.latestCoverLetter && typeof userContext.latestCoverLetter === "object"
      ? (userContext.latestCoverLetter as Record<string, unknown>)
      : null;

  const rawLanguage = latestRaw?.language;
  const language: CoverLetterLanguage = rawLanguage === "en" ? "en" : "id";
  const rawTone = latestRaw?.tone;
  const tone: CoverLetterTone =
    rawTone === "formal" || rawTone === "semi-formal" || rawTone === "startup"
      ? rawTone
      : "semi-formal";

  const latestCoverLetter =
    typeof latestRaw?.content === "string" && latestRaw.content.trim().length > 0
      ? {
          content: latestRaw.content,
          language,
          tone,
        }
      : null;

  const exp = data.experienceLevel;
  const experienceLevel: ExperienceLevel =
    exp === "intern" ||
    exp === "fresh_grad" ||
    exp === "junior" ||
    exp === "mid" ||
    exp === "senior"
      ? exp
      : "fresh_grad";

  return {
    summaryShort: typeof data.summaryShort === "string" ? data.summaryShort : null,
    salaryMin: typeof data.salaryMin === "number" ? data.salaryMin : null,
    salaryMax: typeof data.salaryMax === "number" ? data.salaryMax : null,
    salaryCurrency: typeof data.salaryCurrency === "string" ? data.salaryCurrency : "IDR",
    experienceLevel,
    matchedSkills: Array.isArray(matchReview?.matchedSkills)
      ? matchReview.matchedSkills.filter((s): s is string => typeof s === "string")
      : [],
    missingSkills: Array.isArray(matchReview?.missingSkills)
      ? matchReview.missingSkills.filter((s): s is string => typeof s === "string")
      : [],
    latestCoverLetter,
  };
}

export function TrackerDetailDrawer({
  item,
  activeTab,
  onTabChange,
  onClose,
  noteText,
  noteSaveState,
  isStatusPending,
  isDeletePending,
  hasPrev = false,
  hasNext = false,
  positionLabel,
  onNavigate,
  onStatusChange,
  onNotesChange,
  onNotesBlur,
  onInsertNoteTemplate,
  onDeleteConfirm,
  onCoverLetterReady,
  focusNotesRequestKey,
}: TrackerDetailDrawerProps) {
  const [enrichment, setEnrichment] = useState<DrawerJobEnrichment | null>(null);
  const [isLoadingJob, setIsLoadingJob] = useState<boolean>(false);
  const [jobLoadError, setJobLoadError] = useState<string | null>(null);
  const [confirmingDeleteForId, setConfirmingDeleteForId] = useState<string | null>(null);
  const drawerRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const drawerNotesTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  const focusNotesRequestKeyRef = useRef(focusNotesRequestKey);
  focusNotesRequestKeyRef.current = focusNotesRequestKey;
  const lastAppliedFocusNotesKeyRef = useRef<number>(0);

  const itemId = item?.id ?? null;
  const jobId = item?.jobId ?? null;
  const isOpen = Boolean(itemId);
  const confirmingDelete = itemId !== null && confirmingDeleteForId === itemId;
  const confirmingDeleteRef = useRef(confirmingDelete);
  confirmingDeleteRef.current = confirmingDelete;

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const previousFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (!(focusNotesRequestKeyRef.current && activeTabRef.current === "notes")) {
      closeButtonRef.current?.focus({ preventScroll: true });
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (confirmingDeleteRef.current) {
          setConfirmingDeleteForId(null);
          return;
        }
        onCloseRef.current();
        return;
      }

      if (event.key === "Tab") {
        const container = drawerRef.current;
        if (!container) {
          return;
        }
        const focusables = Array.from(
          container.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => el.offsetParent !== null || el === document.activeElement);
        if (focusables.length === 0) {
          event.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey) {
          if (document.activeElement === first || !container.contains(document.activeElement)) {
            event.preventDefault();
            last?.focus();
          }
        } else if (document.activeElement === last || !container.contains(document.activeElement)) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      previousFocused?.focus({ preventScroll: true });
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || activeTab !== "notes" || !focusNotesRequestKey) {
      return;
    }
    if (lastAppliedFocusNotesKeyRef.current === focusNotesRequestKey) {
      return;
    }
    lastAppliedFocusNotesKeyRef.current = focusNotesRequestKey;

    const rafId = window.requestAnimationFrame(() => {
      const textarea = drawerNotesTextareaRef.current;
      if (!textarea) {
        return;
      }
      textarea.focus({ preventScroll: true });
      const len = textarea.value.length;
      textarea.setSelectionRange(len, len);
      textarea.scrollIntoView({ block: "nearest" });
    });

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [isOpen, activeTab, focusNotesRequestKey]);

  useEffect(() => {
    if (!jobId) {
      setEnrichment(null);
      setIsLoadingJob(false);
      setJobLoadError(null);
      return;
    }

    const controller = new AbortController();
    setEnrichment(null);
    setIsLoadingJob(true);
    setJobLoadError(null);

    void fetch(`/api/jobs/${encodeURIComponent(jobId)}`, {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const json: unknown = await response.json().catch(() => null);
        if (controller.signal.aborted) {
          return;
        }
        if (!response.ok) {
          setJobLoadError("Ringkasan lowongan dan riwayat surat belum dapat dimuat.");
          return;
        }
        const parsed = parseJobEnrichment(json);
        setEnrichment(parsed);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        if (!controller.signal.aborted) {
          setJobLoadError("Koneksi terputus saat memuat detail lowongan.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingJob(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [jobId]);

  if (!item) {
    return null;
  }

  const colMeta = TRACKER_COLUMN_MAP[item.status];
  const safePortalUrl = safeExternalUrl(item.sourceUrl);
  const workModeLabel = WORK_MODE_LABELS[item.workMode] ?? item.workMode;
  const locationLabel = item.city?.trim() || item.locationRaw?.trim() || "Indonesia";
  const clusterMeta = CLUSTER_META[item.categoryCluster];
  const createdLabel = formatShortDateId(item.createdAt);
  const appliedLabel = formatShortDateId(item.appliedAt);

  const salaryDisplay = enrichment
    ? formatCatalogSalaryDisplay({
        salaryMin: enrichment.salaryMin,
        salaryMax: enrichment.salaryMax,
        salaryCurrency: enrichment.salaryCurrency,
      })
    : null;

  const employmentText = formatEmploymentExperienceText(
    item.employmentType,
    enrichment?.experienceLevel ?? "fresh_grad",
    "full",
  );

  const summaryText = enrichment
    ? sanitizeSummaryShortDisplay(
        enrichment.summaryShort,
        `Posisi ${item.jobTitle} di ${item.companyName} (${workModeLabel} · ${locationLabel}).`,
      )
    : null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end tablet:items-stretch">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Tutup latar panel detail lamaran"
        onClick={onClose}
        className="fixed inset-0 bg-obsidian/55 backdrop-blur-[2px] transition-opacity"
      />

      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tracker-drawer-title"
        className="relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[24px] border-t border-hairline bg-canvas shadow-elevated tablet:h-full tablet:max-h-none tablet:max-w-[560px] tablet:rounded-none tablet:rounded-l-[24px] tablet:border-t-0 tablet:border-l"
      >
        {/* Top Accent Bar */}
        <div className={cn("h-1 w-full shrink-0", colMeta.topStripClass)} aria-hidden="true" />

        {/* Drawer Header */}
        <div className="border-b border-hairline bg-surface px-4 py-4 tablet:px-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <Monogram name={item.companyName} size="md" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Chip variant={colMeta.chipVariant}>{colMeta.label}</Chip>
                  {item.matchOverallScore !== null ? (
                    <Chip
                      variant={
                        item.matchOverallScore >= 70
                          ? "match"
                          : item.matchOverallScore >= 50
                            ? "amber"
                            : "neutral"
                      }
                    >
                      <span className="tnum-strict">{Math.round(item.matchOverallScore)}%</span>
                      <span>Cocok</span>
                    </Chip>
                  ) : null}
                </div>
                <h2
                  id="tracker-drawer-title"
                  className="mt-1.5 text-base font-extrabold leading-snug text-ink tablet:text-lg"
                >
                  {item.jobTitle}
                </h2>
                <p className="mt-0.5 text-xs font-semibold text-ink-secondary">
                  {item.companyName} · {getPortalDisplayLabel(item.sourcePortal)}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {onNavigate ? (
                <div className="mr-0.5 inline-flex items-center gap-0.5 rounded-full border border-hairline bg-canvas p-0.5">
                  <button
                    type="button"
                    disabled={!hasPrev}
                    onClick={() => onNavigate("prev")}
                    aria-label="Lamaran sebelumnya"
                    title="Lamaran sebelumnya"
                    className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-surface hover:text-ink disabled:cursor-not-allowed disabled:opacity-35 tablet:h-7 tablet:w-7 tablet:min-h-[28px] tablet:min-w-[28px]"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  {positionLabel ? (
                    <span className="tnum-strict px-1 text-[11px] font-semibold text-ink-muted">
                      {positionLabel}
                    </span>
                  ) : null}
                  <button
                    type="button"
                    disabled={!hasNext}
                    onClick={() => onNavigate("next")}
                    aria-label="Lamaran berikutnya"
                    title="Lamaran berikutnya"
                    className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-surface hover:text-ink disabled:cursor-not-allowed disabled:opacity-35 tablet:h-7 tablet:w-7 tablet:min-h-[28px] tablet:min-w-[28px]"
                  >
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ) : null}

              <button
                ref={closeButtonRef}
                type="button"
                onClick={onClose}
                aria-label="Tutup panel detail lamaran"
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-hairline bg-canvas text-ink-secondary transition-colors hover:bg-mist hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson tablet:min-h-[36px] tablet:min-w-[36px]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* 1-Tap Stage Rail */}
          <fieldset className="no-scrollbar mt-3.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <legend className="sr-only">Pindah tahap lamaran cepat</legend>
            {TRACKER_COLUMNS.map((stage) => {
              const isCurrent = item.status === stage.status;
              return (
                <button
                  key={stage.status}
                  type="button"
                  disabled={isStatusPending || isCurrent}
                  aria-pressed={isCurrent}
                  onClick={() => onStatusChange(item.id, stage.status)}
                  className={cn(
                    "inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[11.5px] font-semibold whitespace-nowrap transition-colors disabled:cursor-default tablet:min-h-[30px] tablet:px-2.5",
                    isCurrent
                      ? "border-crimson bg-crimson-soft text-crimson"
                      : "border-hairline bg-surface text-ink-secondary hover:border-crimson-border hover:bg-canvas hover:text-ink disabled:opacity-50",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn("h-2 w-2 shrink-0 rounded-full", stage.dotClass)}
                  />
                  <span>{stage.shortLabel}</span>
                </button>
              );
            })}
          </fieldset>

          {/* Quick Actions */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {safePortalUrl ? (
              <a
                href={safePortalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({
                  variant: "primary",
                  size: "sm",
                  className: "min-h-[44px] flex-1 tablet:min-h-[36px] tablet:flex-initial",
                })}
              >
                <span>Buka Portal</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            ) : null}

            <Link
              href={`/jobs/${item.jobId}`}
              className={buttonVariants({
                variant: "secondary",
                size: "sm",
                className: "min-h-[44px] flex-1 tablet:min-h-[36px] tablet:flex-initial",
              })}
            >
              <span>Detail Lowongan</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {/* Drawer Sub-Tabs */}
          <div
            role="tablist"
            aria-label="Menu detail lamaran"
            className="mt-4 grid grid-cols-2 gap-1.5 rounded-full border border-hairline bg-canvas p-1"
          >
            <button
              type="button"
              role="tab"
              data-drawer-tab="notes"
              aria-selected={activeTab === "notes"}
              onClick={() => onTabChange("notes")}
              onKeyDown={(event: ReactKeyboardEvent<HTMLButtonElement>) => {
                if (
                  event.key === "ArrowRight" ||
                  event.key === "ArrowLeft" ||
                  event.key === "End"
                ) {
                  event.preventDefault();
                  const tablist = event.currentTarget.parentElement;
                  onTabChange("cover-letter");
                  window.requestAnimationFrame(() => {
                    tablist
                      ?.querySelector<HTMLButtonElement>('button[data-drawer-tab="cover-letter"]')
                      ?.focus();
                  });
                }
              }}
              className={cn(
                "inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-xs font-bold transition-colors tablet:min-h-[36px]",
                activeTab === "notes"
                  ? "bg-surface text-crimson shadow-xs"
                  : "text-ink-secondary hover:text-ink",
              )}
            >
              <StickyNote className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ringkasan &amp; Catatan</span>
            </button>

            <button
              type="button"
              role="tab"
              data-drawer-tab="cover-letter"
              aria-selected={activeTab === "cover-letter"}
              onClick={() => onTabChange("cover-letter")}
              onKeyDown={(event: ReactKeyboardEvent<HTMLButtonElement>) => {
                if (
                  event.key === "ArrowLeft" ||
                  event.key === "ArrowRight" ||
                  event.key === "Home"
                ) {
                  event.preventDefault();
                  const tablist = event.currentTarget.parentElement;
                  onTabChange("notes");
                  window.requestAnimationFrame(() => {
                    tablist
                      ?.querySelector<HTMLButtonElement>('button[data-drawer-tab="notes"]')
                      ?.focus();
                  });
                }
              }}
              className={cn(
                "inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-xs font-bold transition-colors tablet:min-h-[36px]",
                activeTab === "cover-letter"
                  ? "bg-surface text-crimson shadow-xs"
                  : "text-ink-secondary hover:text-ink",
              )}
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Surat Lamaran</span>
              {item.hasCoverLetter ? (
                <span className="h-2 w-2 rounded-full bg-match" aria-hidden="true" />
              ) : null}
            </button>
          </div>
        </div>

        {/* Scrollable Drawer Body */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 tablet:px-6">
          {item.jobStatus === "archived" ? (
            <div className="flex items-start gap-2.5 rounded-[14px] border border-accent-gap-border bg-accent-gap-soft px-3.5 py-3 text-xs font-medium text-accent-gap">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Lowongan ini telah diarsipkan dari katalog aktif. Cek status terbarunya langsung di
                portal resmi sebelum mengirim berkas lanjutan.
              </span>
            </div>
          ) : null}

          {activeTab === "notes" ? (
            <>
              {/* Fact Grid */}
              <div className="grid grid-cols-1 gap-2.5 tablet:grid-cols-3">
                <div className="rounded-[14px] border border-hairline bg-surface p-3 shadow-card">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-muted">
                    <MapPin className="h-3.5 w-3.5 text-crimson" aria-hidden="true" />
                    <span>Lokasi &amp; Sistem</span>
                  </div>
                  <p className="mt-1 text-xs font-bold text-ink">
                    {workModeLabel} · {locationLabel}
                  </p>
                </div>

                <div className="rounded-[14px] border border-hairline bg-surface p-3 shadow-card">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-muted">
                    <Briefcase className="h-3.5 w-3.5 text-crimson" aria-hidden="true" />
                    <span>Tipe &amp; Bidang</span>
                  </div>
                  <p className="mt-1 text-xs font-bold text-ink">
                    {employmentText} · {clusterMeta?.label ?? item.categoryCluster}
                  </p>
                </div>

                <div className="rounded-[14px] border border-hairline bg-surface p-3 shadow-card">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-muted">
                    <Wallet className="h-3.5 w-3.5 text-crimson" aria-hidden="true" />
                    <span>Estimasi Gaji</span>
                  </div>
                  <p
                    className={cn(
                      "mt-1 text-xs font-bold",
                      salaryDisplay?.hasExplicitSalary ? "text-crimson" : "text-ink-muted",
                    )}
                  >
                    {isLoadingJob
                      ? "Memuat..."
                      : (salaryDisplay?.text ?? "Lihat di detail lowongan")}
                  </p>
                </div>
              </div>

              {/* Timeline Dates & Role Summary */}
              <div className="rounded-[16px] border border-hairline bg-surface p-4 shadow-card">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
                  {createdLabel ? (
                    <span>
                      Disimpan:{" "}
                      <strong className="font-semibold text-ink">{createdLabel}</strong>
                    </span>
                  ) : null}
                  {appliedLabel ? (
                    <span>
                      Dilamar:{" "}
                      <strong className="font-semibold text-crimson">{appliedLabel}</strong>
                    </span>
                  ) : null}
                </div>

                {summaryText ? (
                  <p className="mt-2.5 border-t border-hairline pt-2.5 text-xs leading-relaxed text-ink-secondary">
                    {summaryText}
                  </p>
                ) : isLoadingJob ? (
                  <p className="mt-2.5 flex items-center gap-1.5 border-t border-hairline pt-2.5 text-xs text-ink-muted">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-crimson" />
                    <span>Memuat ringkasan peran dan kecocokan skill...</span>
                  </p>
                ) : jobLoadError ? (
                  <p className="mt-2.5 border-t border-hairline pt-2.5 text-xs text-accent-gap">
                    {jobLoadError}
                  </p>
                ) : null}

                {enrichment &&
                (enrichment.matchedSkills.length > 0 || enrichment.missingSkills.length > 0) ? (
                  <div className="mt-3 space-y-2 border-t border-hairline pt-3">
                    {enrichment.matchedSkills.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold text-match">
                          Skill cocok:
                        </span>
                        {enrichment.matchedSkills.slice(0, 6).map((skill) => (
                          <Chip key={skill} variant="match">
                            {skill}
                          </Chip>
                        ))}
                      </div>
                    ) : null}
                    {enrichment.missingSkills.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold text-accent-gap">
                          Perlu disiapkan:
                        </span>
                        {enrichment.missingSkills.slice(0, 4).map((skill) => (
                          <Chip key={skill} variant="amber">
                            {skill}
                          </Chip>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>

              {/* Spacious Notes Editor */}
              <div className="rounded-[16px] border border-hairline bg-surface p-4 shadow-card">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <label
                    htmlFor={`drawer-notes-${item.id}`}
                    className="text-xs font-bold text-ink"
                  >
                    Catatan Progres &amp; Tindak Lanjut
                  </label>

                  <span className="inline-flex items-center gap-1 text-[11px] font-medium">
                    {noteSaveState === "saving" ? (
                      <span className="inline-flex items-center gap-1 text-crimson">
                        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                        <span>Menyimpan...</span>
                      </span>
                    ) : noteSaveState === "saved" ? (
                      <span className="inline-flex items-center gap-1 text-match">
                        <Check className="h-3 w-3" aria-hidden="true" />
                        <span>Tersimpan</span>
                      </span>
                    ) : noteSaveState === "dirty" ? (
                      <span className="text-ink-muted">Menunggu ketikan...</span>
                    ) : noteSaveState === "error" ? (
                      <span className="text-danger">Gagal menyimpan</span>
                    ) : (
                      <span className="text-ink-muted">Simpan otomatis</span>
                    )}
                  </span>
                </div>

                <textarea
                  ref={drawerNotesTextareaRef}
                  id={`drawer-notes-${item.id}`}
                  rows={6}
                  maxLength={2000}
                  value={noteText}
                  onChange={(event) => onNotesChange(item.id, event.target.value)}
                  onBlur={() => onNotesBlur(item.id)}
                  placeholder="Catat kontak rekruter, jadwal wawancara, tautan tugas teknis, atau poin persiapan pertanyaan..."
                  className="w-full resize-y rounded-[12px] border border-input-border bg-surface-input px-3 py-2.5 text-xs leading-relaxed text-ink placeholder:text-ink-muted focus:border-crimson focus:bg-surface focus:outline-none focus:ring-2 focus:ring-crimson/20 tablet:text-[13px]"
                />

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {NOTE_QUICK_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          onInsertNoteTemplate(item.id, tpl.snippet);
                          window.requestAnimationFrame(() => {
                            const textarea = drawerNotesTextareaRef.current;
                            if (textarea) {
                              textarea.focus({ preventScroll: true });
                              const len = textarea.value.length;
                              textarea.setSelectionRange(len, len);
                            }
                          });
                        }}
                        className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-full border border-border bg-canvas px-2.5 text-[11px] font-semibold text-ink-secondary transition-colors hover:border-crimson-border hover:bg-crimson-soft hover:text-crimson tablet:min-h-[28px]"
                      >
                        <Sparkles className="h-3 w-3 text-crimson" aria-hidden="true" />
                        <span>+ {tpl.label}</span>
                      </button>
                    ))}
                  </div>
                  <span className="tnum-strict text-[11px] text-ink-muted">
                    {noteText.length}/2000
                  </span>
                </div>
              </div>
            </>
          ) : isLoadingJob ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-[16px] border border-hairline bg-surface py-14 text-sm text-ink-muted shadow-card">
              <Loader2 className="h-5 w-5 animate-spin text-crimson" aria-hidden="true" />
              <span>Memuat studio draf surat lamaran...</span>
            </div>
          ) : (
            <div className="space-y-3">
              {jobLoadError ? (
                <div className="flex items-start gap-2 rounded-[14px] border border-accent-gap-border bg-accent-gap-soft px-3.5 py-2.5 text-xs font-medium text-accent-gap">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Riwayat draf sebelumnya belum dapat dimuat, tetapi kamu tetap bisa membuat draf
                    surat baru di bawah ini.
                  </span>
                </div>
              ) : null}

              <CoverLetterCard
                key={item.jobId}
                jobId={item.jobId}
                initialDraft={enrichment?.latestCoverLetter ?? null}
                canGenerate={true}
                embedded={true}
                onDraftGenerated={(draft) => {
                  setEnrichment((prev) =>
                    prev
                      ? {
                          ...prev,
                          latestCoverLetter: {
                            content: draft.content,
                            language: draft.language,
                            tone: draft.tone,
                          },
                        }
                      : prev,
                  );
                  onCoverLetterReady(item.jobId);
                }}
              />
            </div>
          )}
        </div>

        {/* Drawer Footer */}
        <div className="border-t border-hairline bg-surface px-4 py-3 tablet:px-6">
          {confirmingDelete ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-danger-border bg-danger-soft px-3 py-2">
              <span className="text-xs font-semibold text-danger">
                Hapus lamaran &amp; catatan dari pelacak?
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  disabled={isDeletePending}
                  onClick={() => {
                    setConfirmingDeleteForId(null);
                    onDeleteConfirm(item.id);
                    onClose();
                  }}
                  className="min-h-[44px] tablet:min-h-[34px]"
                >
                  {isDeletePending ? "Menghapus..." : "Ya, Hapus"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={isDeletePending}
                  onClick={() => setConfirmingDeleteForId(null)}
                  className="min-h-[44px] tablet:min-h-[34px]"
                >
                  Batal
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={isDeletePending}
                onClick={() => setConfirmingDeleteForId(item.id)}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-danger-border bg-danger-soft px-3.5 text-xs font-bold text-danger transition-colors hover:bg-crimson-tint disabled:opacity-50 tablet:min-h-[36px]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hapus dari Pelacak</span>
              </button>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={onClose}
                className="min-h-[44px] tablet:min-h-[36px]"
              >
                Selesai
              </Button>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
