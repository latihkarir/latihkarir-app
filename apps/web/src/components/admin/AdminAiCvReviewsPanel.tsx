"use client";

import type {
  AdminCvReviewDetailDto,
  AdminCvReviewListItemDto,
  AdminCvReviewSummaryDto,
} from "@lamarin/db";
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  Eye,
  FileText,
  LoaderCircle,
  RefreshCw,
  Search,
  Share2,
  Trash2,
  X,
} from "lucide-react";
import { type SyntheticEvent, useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Chip, type ChipVariant } from "@/components/ui/Chip";
import { cn } from "@/components/ui/cn";

interface SerializedCvReviewItem
  extends Omit<AdminCvReviewListItemDto, "shareUnlockedAt" | "createdAt" | "updatedAt"> {
  shareUnlockedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface SerializedCvReviewDetail
  extends Omit<AdminCvReviewDetailDto, "shareUnlockedAt" | "createdAt" | "updatedAt"> {
  shareUnlockedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface CvReviewsListResponse {
  summary: AdminCvReviewSummaryDto;
  items: SerializedCvReviewItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

function formatWibDateTime(iso: string | null): string {
  if (!iso) {
    return "—";
  }
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) {
    return "—";
  }
  return `${new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date(ts))} WIB`;
}

function readinessVariant(label: string | null): ChipVariant {
  if (label === "Siap Melamar") {
    return "match";
  }
  if (label === "Perlu Poles") {
    return "amber";
  }
  if (label === "Butuh Perbaikan") {
    return "rose";
  }
  return "neutral";
}

export function AdminAiCvReviewsPanel() {
  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState({
    q: "",
    readiness: "all",
    shareStatus: "all",
    activeOnly: false,
    page: 1,
  });
  const [data, setData] = useState<CvReviewsListResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);
  const [busyCvId, setBusyCvId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [selectedPreview, setSelectedPreview] = useState<SerializedCvReviewItem | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<SerializedCvReviewDetail | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  const detailCacheRef = useRef<Map<string, SerializedCvReviewDetail>>(new Map());
  const detailAbortRef = useRef<AbortController | null>(null);

  const loadList = useCallback(async (nextFilters: typeof filters, signal?: AbortSignal) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const params = new URLSearchParams();
      if (nextFilters.q.trim()) {
        params.set("q", nextFilters.q.trim());
      }
      if (nextFilters.readiness !== "all") {
        params.set("readiness", nextFilters.readiness);
      }
      if (nextFilters.shareStatus !== "all") {
        params.set("shareStatus", nextFilters.shareStatus);
      }
      if (nextFilters.activeOnly) {
        params.set("activeOnly", "true");
      }
      params.set("page", String(nextFilters.page));
      params.set("limit", "20");

      const res = await fetch(`/api/admin/ai-usage/cv-reviews?${params.toString()}`, {
        method: "GET",
        cache: "no-store",
        signal,
      });
      const json = (await res.json().catch(() => null)) as {
        data?: CvReviewsListResponse;
        error?: { message?: string };
      } | null;

      if (!res.ok || !json?.data) {
        throw new Error(json?.error?.message ?? "Gagal memuat daftar hasil AI CV Review.");
      }
      if (!signal?.aborted) {
        setData(json.data);
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      if (!signal?.aborted) {
        setErrorMessage(err instanceof Error ? err.message : "Gagal memuat data CV Review.");
      }
    } finally {
      if (!signal?.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      detailAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadList(filters, controller.signal);
    return () => controller.abort();
  }, [filters, loadList]);

  function closeDetailModal() {
    detailAbortRef.current?.abort();
    setSelectedPreview(null);
    setSelectedDetail(null);
    setIsLoadingDetail(false);
  }

  async function openDetail(item: SerializedCvReviewItem, forceRefresh = false) {
    detailAbortRef.current?.abort();
    setErrorMessage(null);
    setSelectedPreview(item);

    const cached = forceRefresh ? undefined : detailCacheRef.current.get(item.id);
    if (cached) {
      setSelectedDetail(cached);
      setIsLoadingDetail(false);
      return;
    }

    const controller = new AbortController();
    detailAbortRef.current = controller;
    if (!forceRefresh) {
      setSelectedDetail(null);
    }
    setIsLoadingDetail(true);
    try {
      const res = await fetch(`/api/admin/ai-usage/cv-reviews/${encodeURIComponent(item.id)}`, {
        method: "GET",
        cache: "no-store",
        signal: controller.signal,
      });
      const json = (await res.json().catch(() => null)) as {
        data?: { detail?: SerializedCvReviewDetail };
        error?: { message?: string };
      } | null;
      if (!res.ok || !json?.data?.detail) {
        throw new Error(json?.error?.message ?? "Gagal memuat detail AI CV Review.");
      }
      detailCacheRef.current.set(item.id, json.data.detail);
      if (!controller.signal.aborted) {
        setSelectedDetail(json.data.detail);
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      if (!controller.signal.aborted) {
        setSelectedPreview(null);
        setErrorMessage(err instanceof Error ? err.message : "Gagal memuat detail CV Review.");
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsLoadingDetail(false);
      }
    }
  }

  async function runAction(cvId: string, action: "reembed" | "unlock_share") {
    setBusyCvId(cvId);
    setErrorMessage(null);
    setNoticeMessage(null);
    try {
      const res = await fetch(`/api/admin/ai-usage/cv-reviews/${encodeURIComponent(cvId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = (await res.json().catch(() => null)) as {
        data?: { action?: string; embeddingModel?: string };
        error?: { message?: string };
      } | null;
      if (!res.ok || !json?.data) {
        throw new Error(json?.error?.message ?? "Gagal menjalankan aksi pada CV.");
      }
      detailCacheRef.current.delete(cvId);
      setNoticeMessage(
        action === "reembed"
          ? "Vektor embedding CV berhasil diperbarui dengan Gemini."
          : "Akses share CV berhasil dibuka secara manual.",
      );
      void loadList(filters);
      if (selectedDetail?.id === cvId) {
        void openDetail(selectedDetail, true);
      } else if (selectedPreview?.id === cvId) {
        void openDetail(selectedPreview, true);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Gagal memperbarui CV.");
    } finally {
      setBusyCvId(null);
    }
  }

  async function handleDelete(cvId: string) {
    setBusyCvId(cvId);
    setErrorMessage(null);
    setNoticeMessage(null);
    try {
      const res = await fetch(`/api/admin/ai-usage/cv-reviews/${encodeURIComponent(cvId)}`, {
        method: "DELETE",
      });
      const json = (await res.json().catch(() => null)) as {
        data?: { deleted?: boolean };
        error?: { message?: string };
      } | null;
      if (!res.ok || !json?.data?.deleted) {
        throw new Error(json?.error?.message ?? "Gagal menghapus profil CV.");
      }
      detailCacheRef.current.delete(cvId);
      setConfirmDeleteId(null);
      if (selectedDetail?.id === cvId || selectedPreview?.id === cvId) {
        closeDetailModal();
      }
      setNoticeMessage("Profil CV Review berhasil dihapus permanen.");
      void loadList(filters);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Gagal menghapus profil CV.");
    } finally {
      setBusyCvId(null);
    }
  }

  function handleSearchSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setFilters((prev) => ({ ...prev, q: searchInput.trim(), page: 1 }));
  }

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-[20px] border border-hairline bg-white p-4 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Total CV</p>
          <p className="tnum-strict mt-1.5 text-2xl font-extrabold text-ink">
            {data?.summary.totalCvs ?? "—"}
          </p>
        </div>
        <div className="rounded-[20px] border border-hairline bg-white p-4 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">CV Aktif</p>
          <p className="tnum-strict mt-1.5 text-2xl font-extrabold text-crimson">
            {data?.summary.activeCvs ?? "—"}
          </p>
        </div>
        <div className="rounded-[20px] border border-hairline bg-white p-4 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Share Terbuka
          </p>
          <p className="tnum-strict mt-1.5 text-2xl font-extrabold text-ink">
            {data?.summary.shareUnlockedCvs ?? "—"}
          </p>
        </div>
        <div className="rounded-[20px] border border-hairline bg-white p-4 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Rata-rata Skor
          </p>
          <p className="tnum-strict mt-1.5 text-2xl font-extrabold text-match">
            {data ? `${data.summary.avgOverallScore}/100` : "—"}
          </p>
        </div>
        <div className="rounded-[20px] border border-hairline bg-white p-4 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Vektor Usang / Kosong
          </p>
          <p
            className={cn(
              "tnum-strict mt-1.5 text-2xl font-extrabold",
              (data?.summary.missingVectorCvs ?? 0) > 0 ? "text-accent-gap" : "text-ink",
            )}
          >
            {data?.summary.missingVectorCvs ?? "—"}
          </p>
        </div>
      </div>

      {noticeMessage ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-match-border bg-match-soft px-4 py-3 text-xs font-semibold text-match"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{noticeMessage}</span>
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-danger-border bg-danger-soft px-4 py-3 text-xs font-semibold text-danger"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {/* Filter Bar */}
      <section className="rounded-[20px] border border-hairline bg-white p-4 shadow-card sm:p-5">
        <form onSubmit={handleSearchSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari email user, nama, target posisi, atau nama file..."
              aria-label="Cari hasil AI CV Review"
              className="min-h-[42px] w-full rounded-lg border border-input-border bg-white pl-9 pr-3 text-sm text-ink"
            />
          </div>

          <select
            aria-label="Filter kesiapan CV"
            value={filters.readiness}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, readiness: e.target.value, page: 1 }))
            }
            className="min-h-[42px] rounded-lg border border-input-border bg-white px-3 text-sm text-ink"
          >
            <option value="all">Semua Label Skor</option>
            <option value="Siap Melamar">Siap Melamar</option>
            <option value="Perlu Poles">Perlu Poles</option>
            <option value="Butuh Perbaikan">Butuh Perbaikan</option>
          </select>

          <select
            aria-label="Filter status share"
            value={filters.shareStatus}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, shareStatus: e.target.value, page: 1 }))
            }
            className="min-h-[42px] rounded-lg border border-input-border bg-white px-3 text-sm text-ink"
          >
            <option value="all">Semua Status Share</option>
            <option value="unlocked">Share Terbuka</option>
            <option value="locked">Belum Share</option>
          </select>

          <div className="flex items-center gap-2">
            <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg border border-hairline bg-canvas px-3 text-xs font-semibold text-ink-secondary">
              <input
                type="checkbox"
                checked={filters.activeOnly}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, activeOnly: e.target.checked, page: 1 }))
                }
                className="h-4 w-4 accent-crimson"
              />
              <span>CV Aktif Saja</span>
            </label>
            <Button type="submit" variant="primary" size="sm" className="min-h-[42px] flex-1">
              Cari
            </Button>
          </div>
        </form>

        {/* Table */}
        <div className="mt-4 overflow-x-auto">
          {isLoading ? (
            <div className="flex items-center gap-2 py-8 text-sm text-ink-muted">
              <LoaderCircle className="h-4 w-4 animate-spin text-crimson" aria-hidden="true" />
              <span>Memuat data AI CV Review...</span>
            </div>
          ) : !data || data.items.length === 0 ? (
            <div className="rounded-xl border border-hairline bg-canvas p-6 text-center text-sm text-ink-muted">
              Tidak ada profil CV Review yang sesuai filter.
            </div>
          ) : (
            <table className="w-full min-w-[820px] border-collapse text-left text-sm [&_thead_th:first-child]:sticky [&_thead_th:first-child]:left-0 [&_thead_th:first-child]:z-10 [&_thead_th:first-child]:bg-canvas [&_tbody_td:first-child]:sticky [&_tbody_td:first-child]:left-0 [&_tbody_td:first-child]:z-10 [&_tbody_td:first-child]:bg-surface">
              <thead>
                <tr className="border-b border-hairline bg-canvas text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  <th className="py-2.5 pr-3 pl-2">Pengguna &amp; File</th>
                  <th className="px-3 py-2.5">Target Posisi</th>
                  <th className="px-3 py-2.5 text-center">Skor</th>
                  <th className="px-3 py-2.5 text-center">Skill / Match</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Dibuat</th>
                  <th className="min-w-[230px] pl-3 pr-2 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {data.items.map((item) => {
                  const isBusy = busyCvId === item.id;
                  const confirmingDelete = confirmDeleteId === item.id;
                  return (
                    <tr key={item.id} className="hover:bg-canvas/70">
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-ink">{item.userEmail}</p>
                        <p className="text-xs text-ink-muted">
                          {item.fileName ?? item.label}{" "}
                          {item.fileSizeBytes
                            ? `· ${Math.max(1, Math.round(item.fileSizeBytes / 1024))} KB`
                            : ""}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-xs">
                        <p className="font-medium text-ink">{item.targetRole ?? "—"}</p>
                        <p className="text-[11px] text-ink-muted">
                          {item.targetRoleSource === "user" ? "Pilihan User" : "Deteksi AI"}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-center">
                        <p className="tnum-strict font-extrabold text-ink">
                          {item.overallScore ?? "—"}/100
                        </p>
                        {item.readinessLabel ? (
                          <div className="mt-1">
                            <Chip variant={readinessVariant(item.readinessLabel)}>
                              {item.readinessLabel}
                            </Chip>
                          </div>
                        ) : null}
                      </td>
                      <td className="tnum-strict px-3 py-3 text-center text-xs text-ink-secondary">
                        {item.skillsCount} skill · {item.matchCount} match
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-1">
                          {item.isActive ? <Chip variant="match">Aktif</Chip> : null}
                          <Chip variant={item.isShareUnlocked ? "teal" : "neutral"}>
                            {item.isShareUnlocked ? "Share Terbuka" : "Locked"}
                          </Chip>
                          <Chip variant={item.hasEmbedding ? "neutral" : "amber"}>
                            {item.hasEmbedding ? "Vector OK" : "No Vector"}
                          </Chip>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs text-ink-muted">
                        {formatWibDateTime(item.createdAt)}
                      </td>
                      <td className="min-w-[230px] pl-3 pr-2 py-3 text-right">
                        <div className="ml-auto flex flex-col items-end gap-1.5">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => void openDetail(item)}
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Inspeksi</span>
                            </Button>
                            <Button
                              type="button"
                              variant="soft"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => void runAction(item.id, "reembed")}
                              title="Buat ulang vektor embedding CV"
                            >
                              <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Re-embed</span>
                            </Button>
                          </div>
                          <div className="flex items-center justify-end gap-1.5">
                            {!item.isShareUnlocked ? (
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => void runAction(item.id, "unlock_share")}
                              >
                                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Unlock</span>
                              </Button>
                            ) : null}
                            {confirmingDelete ? (
                              <>
                                <Button
                                  type="button"
                                  variant="danger"
                                  size="sm"
                                  disabled={isBusy}
                                  onClick={() => void handleDelete(item.id)}
                                >
                                  Konfirmasi Hapus
                                </Button>
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  disabled={isBusy}
                                  onClick={() => setConfirmDeleteId(null)}
                                >
                                  Batal
                                </Button>
                              </>
                            ) : (
                              <Button
                                type="button"
                                variant="danger"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => setConfirmDeleteId(item.id)}
                                aria-label={`Hapus CV ${item.fileName ?? item.id}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </Button>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination */}
        {data && data.totalPages > 1 ? (
          <div className="mt-4 flex items-center justify-between border-t border-hairline pt-3 text-xs text-ink-muted">
            <span>
              Halaman <strong className="tnum-strict">{data.page}</strong> dari{" "}
              <strong className="tnum-strict">{data.totalPages}</strong> (
              <span className="tnum-strict">{data.totalCount}</span> CV)
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={data.page <= 1 || isLoading}
                onClick={() =>
                  setFilters((prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }))
                }
              >
                Sebelumnya
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={data.page >= data.totalPages || isLoading}
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    page: Math.min(data.totalPages, prev.page + 1),
                  }))
                }
              >
                Berikutnya
              </Button>
            </div>
          </div>
        ) : null}
      </section>

      {/* Detail Modal */}
      {selectedPreview || selectedDetail ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Inspeksi Hasil AI CV Review"
          className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/55 p-4 backdrop-blur-[1px]"
        >
          {(() => {
            const modalHeader = selectedDetail ?? selectedPreview;
            if (!modalHeader) {
              return null;
            }
            return (
              <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl border border-hairline bg-white shadow-proof">
                <div className="flex items-center justify-between border-b border-hairline px-5 py-4">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-crimson">
                      Inspeksi AI CV Review
                    </p>
                    <h3 className="truncate text-base font-extrabold text-ink">
                      {modalHeader.userEmail} · {modalHeader.fileName ?? modalHeader.label}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={closeDetailModal}
                    aria-label="Tutup modal detail CV Review"
                    className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-canvas"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>

                {isLoadingDetail || !selectedDetail ? (
                  <div className="flex-1 space-y-4 overflow-y-auto p-5 text-sm">
                    <div className="grid gap-3 sm:grid-cols-4">
                      <div className="rounded-xl border border-hairline bg-canvas/70 p-3">
                        <span className="text-xs text-ink-muted">Skor Keseluruhan</span>
                        <p className="tnum-strict mt-1 text-xl font-extrabold text-crimson">
                          {modalHeader.overallScore ?? 0}/100
                        </p>
                      </div>
                      <div className="h-[74px] animate-pulse rounded-xl bg-canvas" />
                      <div className="h-[74px] animate-pulse rounded-xl bg-canvas" />
                      <div className="h-[74px] animate-pulse rounded-xl bg-canvas" />
                    </div>
                    <div className="flex items-center gap-2 text-xs font-medium text-ink-muted">
                      <LoaderCircle
                        className="h-4 w-4 animate-spin text-crimson"
                        aria-hidden="true"
                      />
                      <span>Memuat detail ulasan AI &amp; ekstrak teks CV...</span>
                    </div>
                    <div className="h-32 animate-pulse rounded-xl bg-canvas" />
                    <div className="h-24 animate-pulse rounded-xl bg-canvas" />
                  </div>
                ) : (
                  <div className="flex-1 space-y-4 overflow-y-auto p-5 text-sm">
                    <div className="grid gap-3 sm:grid-cols-4">
                      <div className="rounded-xl border border-hairline bg-canvas/70 p-3">
                        <span className="text-xs text-ink-muted">Skor Keseluruhan</span>
                        <p className="tnum-strict mt-1 text-xl font-extrabold text-crimson">
                          {selectedDetail.overallScore ?? 0}/100
                        </p>
                      </div>
                      <div className="rounded-xl border border-hairline bg-canvas/70 p-3">
                        <span className="text-xs text-ink-muted">Profil &amp; Kontak</span>
                        <p className="tnum-strict mt-1 text-xl font-extrabold text-ink">
                          {selectedDetail.sectionScores.profile_contact}
                        </p>
                      </div>
                      <div className="rounded-xl border border-hairline bg-canvas/70 p-3">
                        <span className="text-xs text-ink-muted">Pengalaman</span>
                        <p className="tnum-strict mt-1 text-xl font-extrabold text-ink">
                          {selectedDetail.sectionScores.work_experience}
                        </p>
                      </div>
                      <div className="rounded-xl border border-hairline bg-canvas/70 p-3">
                        <span className="text-xs text-ink-muted">Skill &amp; Target</span>
                        <p className="tnum-strict mt-1 text-xl font-extrabold text-ink">
                          {selectedDetail.sectionScores.skills_target_fit}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-hairline bg-white p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                          Ringkasan AI &amp; Metadata Vektor
                        </h4>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="soft"
                            size="sm"
                            disabled={busyCvId === selectedDetail.id}
                            onClick={() => void runAction(selectedDetail.id, "reembed")}
                          >
                            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Re-embed Vektor</span>
                          </Button>
                          {!selectedDetail.isShareUnlocked ? (
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              disabled={busyCvId === selectedDetail.id}
                              onClick={() => void runAction(selectedDetail.id, "unlock_share")}
                            >
                              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Unlock Share</span>
                            </Button>
                          ) : null}
                        </div>
                      </div>
                      <ul className="mt-2.5 space-y-1.5 text-xs text-ink-secondary">
                        {selectedDetail.generalReview.map((line) => (
                          <li key={line}>• {line}</li>
                        ))}
                      </ul>
                      <div className="mt-3 flex flex-wrap gap-2 border-t border-hairline pt-3 text-[11px] text-ink-muted">
                        <span>Model: {selectedDetail.embeddingModel}</span>
                        <span>·</span>
                        <span>Deep Match: {selectedDetail.deepMatchCount}</span>
                        {selectedDetail.fileSha256 ? (
                          <>
                            <span>·</span>
                            <span className="font-mono">
                              SHA-256: {selectedDetail.fileSha256.slice(0, 12)}…
                            </span>
                          </>
                        ) : null}
                      </div>
                    </div>

                    {selectedDetail.parsedProfile.skills.length > 0 ? (
                      <div className="rounded-xl border border-hairline bg-white p-4">
                        <h4 className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                          Skill Terdeteksi ({selectedDetail.parsedProfile.skills.length})
                        </h4>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {selectedDetail.parsedProfile.skills.map((skill) => (
                            <Chip key={skill} variant="crimson">
                              {skill}
                            </Chip>
                          ))}
                        </div>
                      </div>
                    ) : null}

                    {selectedDetail.rewrites.length > 0 ? (
                      <div className="rounded-xl border border-hairline bg-white p-4">
                        <h4 className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                          Saran Penulisan Ulang ({selectedDetail.rewrites.length})
                        </h4>
                        <div className="mt-2.5 space-y-2.5 text-xs">
                          {selectedDetail.rewrites.map((rw) => (
                            <div
                              key={`${rw.section}:${rw.before.slice(0, 40)}`}
                              className="rounded-lg border border-hairline bg-canvas/70 p-3"
                            >
                              <p className="font-bold text-crimson">{rw.section}</p>
                              <p className="mt-1 text-danger">Sebelum: {rw.before}</p>
                              <p className="mt-1 text-match">Sesudah: {rw.after}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}

                    <div className="rounded-xl border border-hairline bg-canvas p-4">
                      <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-ink-muted">
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Cuplikan Teks Ekstrak PDF</span>
                      </div>
                      <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-ink-secondary">
                        {selectedDetail.rawTextPreview || "Tidak ada teks tersimpan."}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      ) : null}
    </div>
  );
}
