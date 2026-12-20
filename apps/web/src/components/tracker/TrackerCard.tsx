"use client";

import type { ApplicationStatus } from "@lamarin/db";
import {
  Archive,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  GripVertical,
  Loader2,
  MapPin,
  PanelRightOpen,
  Pencil,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import {
  type DragEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { cn } from "@/components/ui/cn";
import { Monogram } from "@/components/ui/Monogram";
import {
  formatCatalogSalaryDisplay,
  getPortalDisplayLabel,
  WORK_MODE_LABELS,
} from "@/lib/catalog/format";
import { safeExternalUrl } from "@/lib/security/url";
import {
  APPLICATION_STATUS_LABELS,
  formatShortDateId,
  TRACKER_COLUMN_MAP,
  TRACKER_STATUS_SEQUENCE,
  type TrackerApplicationItem,
} from "./tracker-constants";

export type NoteSaveState = "idle" | "dirty" | "saving" | "saved" | "error";
export type TrackerViewMode = "kanban" | "list";
export type TrackerDrawerTab = "notes" | "cover-letter";

export interface TrackerCardProps {
  item: TrackerApplicationItem;
  mode: TrackerViewMode;
  noteText: string;
  isStatusPending: boolean;
  isDeletePending: boolean;
  isDragging?: boolean;
  isJustMoved?: boolean;
  onDragStartCard?: (event: DragEvent<HTMLElement>, item: TrackerApplicationItem) => void;
  onDragEndCard?: () => void;
  onStatusChange: (
    applicationId: string,
    nextStatus: ApplicationStatus,
    options?: { viaGripKeyboard?: boolean },
  ) => void;
  onDeleteConfirm: (applicationId: string) => void;
  onOpenDrawer: (
    item: TrackerApplicationItem,
    initialTab?: TrackerDrawerTab,
    options?: { focusNotes?: boolean },
  ) => void;
  onOpenStagePicker?: (item: TrackerApplicationItem) => void;
}

export function TrackerCard({
  item,
  mode,
  noteText,
  isStatusPending,
  isDeletePending,
  isDragging = false,
  isJustMoved = false,
  onDragStartCard,
  onDragEndCard,
  onStatusChange,
  onDeleteConfirm,
  onOpenDrawer,
  onOpenStagePicker,
}: TrackerCardProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const cardRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!confirmingDelete) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setConfirmingDelete(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [confirmingDelete]);

  const colMeta = TRACKER_COLUMN_MAP[item.status];
  const safePortalUrl = safeExternalUrl(item.sourceUrl);
  const workModeLabel = WORK_MODE_LABELS[item.workMode] ?? item.workMode;
  const locationLabel = item.city?.trim() || item.locationRaw?.trim() || "Indonesia";
  const activityDateLabel = formatShortDateId(item.appliedAt ?? item.createdAt);
  const salaryInfo = formatCatalogSalaryDisplay({
    salaryMin: item.salaryMin ?? null,
    salaryMax: item.salaryMax ?? null,
    salaryCurrency: item.salaryCurrency ?? "IDR",
    sourcePortal: item.sourcePortal,
  });
  const salaryBadgeLabel = salaryInfo.hasExplicitSalary
    ? salaryInfo.text.replace(/\/bln$/i, "")
    : "Tidak Ditampilkan";

  const currentStatusIndex = TRACKER_STATUS_SEQUENCE.indexOf(item.status);
  const prevStatus =
    currentStatusIndex > 0 ? TRACKER_STATUS_SEQUENCE[currentStatusIndex - 1] : undefined;
  const nextStatus =
    currentStatusIndex >= 0 && currentStatusIndex < TRACKER_STATUS_SEQUENCE.length - 1
      ? TRACKER_STATUS_SEQUENCE[currentStatusIndex + 1]
      : undefined;

  const canDrag = mode === "kanban" && !isStatusPending && !isDeletePending && !confirmingDelete;
  const hasNotes = noteText.trim().length > 0;
  const matchScore = item.matchOverallScore !== null ? Math.round(item.matchOverallScore) : null;

  function handleCardDragStart(event: DragEvent<HTMLElement>) {
    if (!canDrag) {
      event.preventDefault();
      return;
    }
    const target = event.target;
    if (
      target instanceof HTMLElement &&
      target.closest("a, button, textarea, input, select, option") &&
      !target.closest("[data-drag-handle='true']")
    ) {
      event.preventDefault();
      return;
    }
    if (cardRef.current) {
      const rect = cardRef.current.getBoundingClientRect();
      const offsetX =
        event.clientX > 0 ? Math.max(12, Math.min(rect.width - 12, event.clientX - rect.left)) : 24;
      const offsetY =
        event.clientY > 0 ? Math.max(12, Math.min(rect.height - 12, event.clientY - rect.top)) : 24;
      event.dataTransfer.setDragImage(cardRef.current, offsetX, offsetY);
    }
    onDragStartCard?.(event, item);
  }

  function handleGripKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (isStatusPending) {
      return;
    }
    if (event.key === "ArrowLeft" && prevStatus) {
      event.preventDefault();
      onStatusChange(item.id, prevStatus, { viaGripKeyboard: true });
    } else if (event.key === "ArrowRight" && nextStatus) {
      event.preventDefault();
      onStatusChange(item.id, nextStatus, { viaGripKeyboard: true });
    }
  }

  return (
    <article
      ref={cardRef}
      data-tracker-card-id={item.id}
      data-tracker-status={item.status}
      draggable={canDrag}
      onDragStart={handleCardDragStart}
      onDragEnd={onDragEndCard}
      aria-roledescription={mode === "kanban" ? "Kartu lamaran dapat diseret" : undefined}
      className={cn(
        "group min-w-0 rounded-[18px] border bg-surface transition-all duration-150",
        mode === "kanban" ? "p-3.5" : "p-4 tablet:p-5",
        canDrag && "cursor-grab active:cursor-grabbing",
        isDragging
          ? "scale-[0.98] border-dashed border-crimson bg-crimson-soft/65 opacity-40 shadow-none"
          : isJustMoved
            ? "border-crimson bg-crimson-soft/40 ring-2 ring-crimson/25 shadow-crimson"
            : "border-obsidian/[0.07] bg-white shadow-[0_2px_6px_rgba(20,20,20,0.03),0_10px_22px_rgba(20,20,20,0.045)] hover:-translate-y-0.5 hover:border-crimson/28 hover:bg-[radial-gradient(200px_100px_at_96%_4%,rgba(231,0,0,0.045),transparent_72%)] hover:shadow-[0_14px_28px_rgba(20,20,20,0.09)]",
      )}
    >
      <div
        className={cn(
          "flex flex-col gap-2.5",
          mode === "list" &&
            "desktop:flex-row desktop:items-start desktop:justify-between desktop:gap-5",
        )}
      >
        {/* Identity + Role Info */}
        <div className="min-w-0 flex-1">
          {mode === "kanban" ? (
            <>
              {/* Kanban Row 1: Drag Grip + Monogram + Portal + Match Pill + Quick Remove */}
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex min-w-0 flex-1 items-center gap-1.5">
                  <button
                    type="button"
                    data-drag-handle="true"
                    draggable={canDrag}
                    onKeyDown={handleGripKeyDown}
                    aria-keyshortcuts="ArrowLeft ArrowRight"
                    aria-label={`Pindahkan ${item.jobTitle} dengan tombol panah kiri atau kanan, atau seret kartu`}
                    title="Seret kartu atau tekan panah kiri/kanan untuk pindah tahap"
                    className="hidden h-6 w-3.5 shrink-0 cursor-grab items-center justify-center rounded text-[#C4C4CC] transition-colors group-hover:text-ink-secondary hover:bg-crimson-soft focus-visible:text-crimson focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-crimson active:cursor-grabbing tablet:inline-flex"
                  >
                    <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  <Monogram
                    name={item.companyName}
                    size="sm"
                    className="h-6 w-6 rounded-[7px] text-[10px]"
                  />

                  <span className="min-w-0 truncate text-xs font-bold text-ink-secondary">
                    {getPortalDisplayLabel(item.sourcePortal)}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {matchScore !== null ? (
                    <span
                      title="Skor kecocokan dengan CV aktif"
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-extrabold",
                        matchScore >= 70
                          ? "border-match-border bg-match-soft text-match"
                          : matchScore >= 50
                            ? "border-accent-gap-border bg-accent-gap-soft text-accent-gap"
                            : "border-hairline bg-canvas text-ink-secondary",
                      )}
                    >
                      <span aria-hidden="true">&#10003;</span>
                      <span className="tnum-strict">{matchScore}%</span>
                      <span>Cocok</span>
                    </span>
                  ) : null}

                  <button
                    type="button"
                    disabled={isDeletePending}
                    onClick={() => setConfirmingDelete(true)}
                    aria-label="Hapus lamaran dari pelacak"
                    title="Hapus dari pelacak"
                    className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-danger-soft hover:text-danger disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Kanban Row 2: Job Title + Company Name */}
              <div className="mt-2 min-w-0">
                {item.jobStatus === "archived" ? (
                  <div className="mb-1">
                    <Chip
                      variant="amber"
                      className="px-1.5 py-0 text-[10px] leading-4"
                      title="Lowongan ini telah diarsipkan dari katalog aktif"
                    >
                      <Archive className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                      <span>Diarsipkan</span>
                    </Chip>
                  </div>
                ) : null}

                <h3 className="text-[14px] font-extrabold leading-snug text-ink">
                  <Link
                    href={`/jobs/${item.jobId}`}
                    draggable={false}
                    className="flex min-h-[44px] items-center transition-colors hover:text-crimson focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson tablet:block tablet:min-h-0"
                  >
                    <span className="line-clamp-2 min-w-0">{item.jobTitle}</span>
                  </Link>
                </h3>
                <p title={item.companyName} className="mt-0.5 truncate text-xs text-ink-secondary">
                  {item.companyName}
                </p>
              </div>

              {/* Kanban Row 3: Location + Salary Chip Strip */}
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5">
                <span className="inline-flex min-w-0 items-center gap-1 rounded-[8px] bg-[#F4F5F7] px-2 py-1 text-[11px] font-semibold text-[#52525B]">
                  <MapPin className="h-3 w-3 shrink-0 text-ink-muted" aria-hidden="true" />
                  <span className="truncate">
                    {workModeLabel} &middot; {locationLabel}
                  </span>
                </span>
                <span className="tnum-strict inline-flex shrink-0 items-center rounded-[8px] border border-[#E4E6EB] bg-[#FAFAFA] px-2 py-1 text-[11px] font-extrabold text-ink">
                  {salaryBadgeLabel}
                </span>
              </div>

              {/* Kanban Row 4: Inline Note Strip */}
              <button
                type="button"
                data-note-preview="true"
                onClick={() => onOpenDrawer(item, "notes", { focusNotes: true })}
                title="Klik untuk buka & edit catatan"
                className="mt-2.5 flex w-full cursor-pointer items-center gap-2 rounded-[10px] border border-transparent bg-[#F4F5F7] px-2.5 py-1.5 text-left text-[11.5px] text-ink-secondary transition-colors hover:border-crimson/40 hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson"
              >
                <Pencil className="h-3 w-3 shrink-0 text-ink-muted" aria-hidden="true" />
                <span className="line-clamp-1 min-w-0 flex-1">
                  {hasNotes ? noteText : "Tambahkan catatan lamaran..."}
                </span>
              </button>
            </>
          ) : (
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <Monogram name={item.companyName} size="md" />

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-1.5">
                      <Chip variant={colMeta.chipVariant}>{colMeta.label}</Chip>
                      {item.jobStatus === "archived" ? (
                        <Chip
                          variant="amber"
                          title="Lowongan ini telah diarsipkan dari katalog aktif"
                        >
                          <Archive className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>Diarsipkan</span>
                        </Chip>
                      ) : null}
                    </div>

                    <h3 className="text-sm font-bold leading-snug text-ink">
                      <Link
                        href={`/jobs/${item.jobId}`}
                        draggable={false}
                        className="flex min-h-[44px] items-center transition-colors hover:text-crimson focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson tablet:block tablet:min-h-0"
                      >
                        <span className="line-clamp-2 min-w-0">{item.jobTitle}</span>
                      </Link>
                    </h3>

                    <p className="mt-0.5 truncate text-xs font-semibold text-ink-secondary">
                      {item.companyName}
                    </p>
                  </div>

                  {matchScore !== null ? (
                    <span
                      title="Skor kecocokan dengan CV aktif"
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold",
                        matchScore >= 70
                          ? "border-match-border bg-match-soft text-match"
                          : matchScore >= 50
                            ? "border-accent-gap-border bg-accent-gap-soft text-accent-gap"
                            : "border-hairline bg-canvas text-ink-secondary",
                      )}
                    >
                      <span className="tnum-strict">{matchScore}%</span>
                      <span>Cocok</span>
                    </span>
                  ) : null}
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-ink-muted">
                  <span className="inline-flex min-w-0 items-center gap-1">
                    <MapPin className="h-3 w-3 shrink-0 text-crimson" aria-hidden="true" />
                    <span className="truncate">
                      {locationLabel} · {workModeLabel}
                    </span>
                  </span>
                  <span aria-hidden="true" className="text-border-strong">
                    ·
                  </span>
                  <span>{getPortalDisplayLabel(item.sourcePortal)}</span>
                  {activityDateLabel ? (
                    <>
                      <span aria-hidden="true" className="text-border-strong">
                        ·
                      </span>
                      <span>
                        {item.appliedAt ? "Dilamar" : "Disimpan"} {activityDateLabel}
                      </span>
                    </>
                  ) : null}
                </div>
              </div>
            </div>
          )}

          {/* Soft Signal Chips (List Mode only — Kanban shows inline note + footer pill) */}
          {mode === "list" && (item.hasCoverLetter || hasNotes) ? (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 tablet:pl-[56px]">
              {item.hasCoverLetter ? (
                <button
                  type="button"
                  onClick={() => onOpenDrawer(item, "cover-letter")}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-full border border-match-border bg-match-soft px-2.5 py-0.5 text-[11px] font-semibold text-match transition-colors hover:bg-match-soft/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-match tablet:min-h-[26px]"
                >
                  <FileText className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Draf Surat ✓</span>
                </button>
              ) : null}

              {hasNotes ? (
                <button
                  type="button"
                  data-note-preview="true"
                  onClick={() => onOpenDrawer(item, "notes", { focusNotes: true })}
                  title="Klik untuk buka & edit catatan di detail"
                  className="inline-flex min-h-[44px] max-w-full cursor-pointer items-center gap-1.5 rounded-full border border-hairline bg-canvas px-2.5 py-0.5 text-left text-[11px] text-ink-secondary transition-colors hover:bg-mist focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson tablet:min-h-[26px]"
                >
                  <StickyNote className="h-3 w-3 shrink-0 text-crimson" aria-hidden="true" />
                  <span className="line-clamp-1">{noteText}</span>
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Controls */}
        <div
          className={cn(
            "flex flex-col gap-2",
            mode === "kanban"
              ? "pt-0"
              : "border-t border-hairline pt-2.5 desktop:w-[330px] desktop:shrink-0 desktop:border-t-0 desktop:pt-0",
          )}
        >
          {confirmingDelete ? (
            <fieldset className="flex flex-col gap-2 rounded-[12px] border border-danger-border bg-danger-soft p-2.5">
              <legend className="sr-only">Konfirmasi hapus lamaran</legend>
              <p className="text-[11.5px] font-semibold text-danger">
                Hapus lamaran &amp; catatan dari pelacak?
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  disabled={isDeletePending}
                  onClick={() => {
                    setConfirmingDelete(false);
                    onDeleteConfirm(item.id);
                  }}
                  className="h-auto min-h-[44px] flex-1 tablet:min-h-[32px]"
                >
                  {isDeletePending ? "Menghapus..." : "Ya, Hapus"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={isDeletePending}
                  onClick={() => setConfirmingDelete(false)}
                  className="h-auto min-h-[44px] flex-1 tablet:min-h-[32px]"
                >
                  Batal
                </Button>
              </div>
            </fieldset>
          ) : mode === "kanban" ? (
            <div className="mt-0.5 flex flex-col gap-2 border-t border-dashed border-[#E2E4E9] pt-2.5">
              {/* Full-Width Obsidian Advance Stage CTA */}
              {nextStatus ? (
                <button
                  type="button"
                  disabled={isStatusPending}
                  onClick={() => onStatusChange(item.id, nextStatus)}
                  className="inline-flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-[11px] bg-obsidian px-3 py-2 text-xs font-extrabold text-white transition-colors hover:bg-crimson disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson"
                >
                  {isStatusPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : null}
                  <span>
                    {item.status === "saved"
                      ? "Tandai Dilamar"
                      : item.status === "applied"
                        ? "Masuk Wawancara"
                        : "Dapat Penawaran"}{" "}
                    &rarr;
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenDrawer(item, "notes")}
                  className="inline-flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-[11px] bg-obsidian px-3 py-2 text-xs font-extrabold text-white transition-colors hover:bg-crimson focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson"
                >
                  <span>Detail &amp; Catatan &rarr;</span>
                </button>
              )}

              {/* Footer: Draf Surat pill + Compact Stage Select */}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onOpenDrawer(item, "cover-letter")}
                  title="Detail & Surat"
                  className="inline-flex min-h-[30px] cursor-pointer items-center gap-1.5 rounded-[8px] border border-crimson-border bg-crimson-soft px-2.5 py-1 text-[11.5px] font-extrabold text-crimson transition-colors hover:bg-crimson-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson"
                >
                  <FileText className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>{item.hasCoverLetter ? "Draf Surat ✓" : "Draf Surat"}</span>
                </button>

                <div className="relative">
                  <select
                    id={`tracker-card-status-${item.id}`}
                    name="status"
                    value={item.status}
                    disabled={isStatusPending}
                    onChange={(event) => {
                      const chosen = event.target.value as ApplicationStatus;
                      onStatusChange(item.id, chosen);
                    }}
                    aria-label="Ubah status lamaran"
                    className="min-h-[30px] cursor-pointer appearance-none rounded-[8px] border border-[#E4E6EB] bg-white pr-6 pl-2.5 text-[11.5px] font-bold text-ink transition-colors hover:border-border-strong focus:border-crimson focus:outline-none disabled:cursor-wait disabled:opacity-60"
                  >
                    {TRACKER_STATUS_SEQUENCE.map((statusOption) => (
                      <option key={statusOption} value={statusOption}>
                        {TRACKER_COLUMN_MAP[statusOption].shortLabel}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute top-1/2 right-1.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                    aria-hidden="true"
                  />
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Mobile Tactile Stage Picker Trigger (uses BottomSheet when provided) */}
              {onOpenStagePicker ? (
                <button
                  type="button"
                  disabled={isStatusPending}
                  onClick={() => onOpenStagePicker(item)}
                  aria-label={`Ubah tahap lamaran ${item.jobTitle} (saat ini ${colMeta.label})`}
                  className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-full border border-border bg-canvas px-3.5 text-xs font-bold text-ink transition-colors hover:bg-mist disabled:cursor-wait disabled:opacity-60 tablet:hidden"
                >
                  <span className="inline-flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className={cn("h-2 w-2 shrink-0 rounded-full", colMeta.dotClass)}
                    />
                    <span>Tahap: {colMeta.label}</span>
                  </span>
                  {isStatusPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-crimson" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                  )}
                </button>
              ) : null}

              {/* Unified Segmented Stage Stepper */}
              <div
                className={cn(
                  "items-center rounded-full border border-border bg-canvas p-0.5",
                  onOpenStagePicker ? "hidden tablet:flex" : "flex",
                )}
              >
                <button
                  type="button"
                  disabled={!prevStatus || isStatusPending}
                  onClick={() => {
                    if (prevStatus) {
                      onStatusChange(item.id, prevStatus);
                    }
                  }}
                  aria-label="Mundurkan tahap lamaran"
                  title={
                    prevStatus
                      ? `Pindah ke ${APPLICATION_STATUS_LABELS[prevStatus]}`
                      : "Sudah di tahap awal"
                  }
                  className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-surface hover:text-ink disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-crimson tablet:h-7 tablet:w-7 tablet:min-h-[28px] tablet:min-w-[28px]"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </button>

                <div className="relative min-w-0 flex-1 border-x border-border">
                  <select
                    id={`tracker-card-status-${item.id}`}
                    name="status"
                    value={item.status}
                    disabled={isStatusPending}
                    onChange={(event) => {
                      const chosen = event.target.value as ApplicationStatus;
                      onStatusChange(item.id, chosen);
                    }}
                    aria-label="Ubah status lamaran"
                    className="min-h-[44px] w-full cursor-pointer appearance-none bg-transparent pl-2.5 pr-6 text-xs font-semibold text-ink transition-colors focus:bg-surface focus:outline-none focus:ring-2 focus:ring-inset focus:ring-crimson/25 disabled:cursor-wait disabled:opacity-60 tablet:h-7 tablet:min-h-[28px]"
                  >
                    {TRACKER_STATUS_SEQUENCE.map((statusOption) => (
                      <option key={statusOption} value={statusOption}>
                        {APPLICATION_STATUS_LABELS[statusOption]}
                      </option>
                    ))}
                  </select>
                  {isStatusPending ? (
                    <Loader2
                      className="pointer-events-none absolute top-1/2 right-1.5 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-crimson"
                      aria-hidden="true"
                    />
                  ) : (
                    <ChevronDown
                      className="pointer-events-none absolute top-1/2 right-1.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                      aria-hidden="true"
                    />
                  )}
                </div>

                <button
                  type="button"
                  disabled={!nextStatus || isStatusPending}
                  onClick={() => {
                    if (nextStatus) {
                      onStatusChange(item.id, nextStatus);
                    }
                  }}
                  aria-label="Majukan tahap lamaran"
                  title={
                    nextStatus
                      ? `Pindah ke ${APPLICATION_STATUS_LABELS[nextStatus]}`
                      : "Sudah di tahap akhir"
                  }
                  className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-surface hover:text-ink disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-crimson tablet:h-7 tablet:w-7 tablet:min-h-[28px] tablet:min-w-[28px]"
                >
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              {/* Single-Line Compact Utility Row */}
              <div className="flex flex-wrap items-center justify-between gap-1 tablet:flex-nowrap">
                <button
                  type="button"
                  onClick={() => onOpenDrawer(item, "notes")}
                  title="Buka detail, catatan & draf surat"
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-crimson-border bg-crimson-soft px-3 text-[11px] font-bold whitespace-nowrap text-crimson transition-colors hover:bg-crimson-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson tablet:min-h-[28px]"
                >
                  <PanelRightOpen className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Detail &amp; Surat</span>
                </button>

                <div className="flex shrink-0 items-center gap-0.5">
                  {safePortalUrl ? (
                    <a
                      href={safePortalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      draggable={false}
                      aria-label={`Buka lowongan ${item.jobTitle} di portal ${getPortalDisplayLabel(item.sourcePortal)}`}
                      title={`Buka di ${getPortalDisplayLabel(item.sourcePortal)}`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-canvas hover:text-crimson focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson tablet:h-7 tablet:w-7 tablet:min-h-[28px] tablet:min-w-[28px]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  ) : null}

                  <button
                    type="button"
                    disabled={isDeletePending}
                    onClick={() => setConfirmingDelete(true)}
                    aria-label="Hapus lamaran dari pelacak"
                    title="Hapus dari pelacak"
                    className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-danger-soft hover:text-danger disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger tablet:h-7 tablet:w-7 tablet:min-h-[28px] tablet:min-w-[28px]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </article>
  );
}
