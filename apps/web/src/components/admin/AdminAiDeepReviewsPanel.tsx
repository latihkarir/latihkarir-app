"use client";

import type {
  AdminDeepMatchDetailDto,
  AdminDeepMatchListItemDto,
  AdminDeepMatchSummaryDto,
} from "@lamarin/db";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  LoaderCircle,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { type SyntheticEvent, useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { getPortalDisplayLabel } from "@/lib/catalog/format";

interface SerializedDeepMatchItem extends Omit<AdminDeepMatchListItemDto, "createdAt"> {
  createdAt: string;
}

interface SerializedDeepMatchDetail extends Omit<AdminDeepMatchDetailDto, "createdAt"> {
  createdAt: string;
}

interface DeepReviewsListResponse {
  summary: AdminDeepMatchSummaryDto;
  items: SerializedDeepMatchItem[];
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

export function AdminAiDeepReviewsPanel() {
  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState({
    q: "",
    onlyWithAdvice: true,
    page: 1,
  });
  const [data, setData] = useState<DeepReviewsListResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  const [selectedPreview, setSelectedPreview] = useState<SerializedDeepMatchItem | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<SerializedDeepMatchDetail | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  const detailCacheRef = useRef<Map<string, SerializedDeepMatchDetail>>(new Map());
  const detailAbortRef = useRef<AbortController | null>(null);

  const loadList = useCallback(async (nextFilters: typeof filters, signal?: AbortSignal) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const params = new URLSearchParams();
      if (nextFilters.q.trim()) {
        params.set("q", nextFilters.q.trim());
      }
      params.set("onlyWithAdvice", nextFilters.onlyWithAdvice ? "true" : "false");
      params.set("page", String(nextFilters.page));
      params.set("limit", "20");

      const res = await fetch(`/api/admin/ai-usage/deep-reviews?${params.toString()}`, {
        method: "GET",
        cache: "no-store",
        signal,
      });
      const json = (await res.json().catch(() => null)) as {
        data?: DeepReviewsListResponse;
        error?: { message?: string };
      } | null;

      if (!res.ok || !json?.data) {
        throw new Error(json?.error?.message ?? "Gagal memuat daftar hasil AI Deep Review.");
      }
      if (!signal?.aborted) {
        setData(json.data);
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      if (!signal?.aborted) {
        setErrorMessage(err instanceof Error ? err.message : "Gagal memuat data Deep Review.");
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

  async function openDetail(item: SerializedDeepMatchItem) {
    detailAbortRef.current?.abort();
    setErrorMessage(null);
    setSelectedPreview(item);

    const cached = detailCacheRef.current.get(item.id);
    if (cached) {
      setSelectedDetail(cached);
      setIsLoadingDetail(false);
      return;
    }

    const controller = new AbortController();
    detailAbortRef.current = controller;
    setSelectedDetail(null);
    setIsLoadingDetail(true);
    try {
      const res = await fetch(`/api/admin/ai-usage/deep-reviews/${encodeURIComponent(item.id)}`, {
        method: "GET",
        cache: "no-store",
        signal: controller.signal,
      });
      const json = (await res.json().catch(() => null)) as {
        data?: { detail?: SerializedDeepMatchDetail };
        error?: { message?: string };
      } | null;
      if (!res.ok || !json?.data?.detail) {
        throw new Error(json?.error?.message ?? "Gagal memuat detail AI Deep Review.");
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
        setErrorMessage(err instanceof Error ? err.message : "Gagal memuat detail Deep Review.");
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsLoadingDetail(false);
      }
    }
  }

  async function handleResetSingle(reviewId: string) {
    setBusyId(reviewId);
    setErrorMessage(null);
    setNoticeMessage(null);
    try {
      const res = await fetch(`/api/admin/ai-usage/deep-reviews/${encodeURIComponent(reviewId)}`, {
        method: "DELETE",
      });
      const json = (await res.json().catch(() => null)) as {
        data?: { reset?: boolean };
        error?: { message?: string };
      } | null;
      if (!res.ok || !json?.data?.reset) {
        throw new Error(json?.error?.message ?? "Gagal mereset cache Saran Taktis.");
      }
      detailCacheRef.current.delete(reviewId);
      setNoticeMessage(
        "Cache Saran Taktis AI berhasil direset. User dapat membuat saran baru pada lowongan ini.",
      );
      if (selectedDetail?.id === reviewId || selectedPreview?.id === reviewId) {
        closeDetailModal();
      }
      void loadList(filters);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Gagal mereset Deep Review.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleResetAll() {
    setBusyId("ALL");
    setErrorMessage(null);
    setNoticeMessage(null);
    try {
      const res = await fetch("/api/admin/ai-usage/deep-reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset_all_advice" }),
      });
      const json = (await res.json().catch(() => null)) as {
        data?: { affectedCount?: number };
        error?: { message?: string };
      } | null;
      if (!res.ok || !json?.data) {
        throw new Error(json?.error?.message ?? "Gagal mereset seluruh cache Saran Taktis AI.");
      }
      detailCacheRef.current.clear();
      setConfirmResetAll(false);
      closeDetailModal();
      setNoticeMessage(`Berhasil mereset ${json.data.affectedCount ?? 0} cache Saran Taktis AI.`);
      void loadList(filters);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Gagal mereset cache massal.");
    } finally {
      setBusyId(null);
    }
  }

  function handleSearchSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setFilters((prev) => ({ ...prev, q: searchInput.trim(), page: 1 }));
  }

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-[20px] border border-hairline bg-white p-4 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Total Skor Kecocokan Tersimpan
          </p>
          <p className="tnum-strict mt-1.5 text-2xl font-extrabold text-ink">
            {data?.summary.totalMatchRows ?? "—"}
          </p>
        </div>
        <div className="rounded-[20px] border border-hairline bg-white p-4 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Cache Saran Taktis AI Aktif
          </p>
          <p className="tnum-strict mt-1.5 text-2xl font-extrabold text-crimson">
            {data?.summary.withDeepAdviceCount ?? "—"}
          </p>
        </div>
        <div className="rounded-[20px] border border-hairline bg-white p-4 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Rata-rata Skor Match
          </p>
          <p className="tnum-strict mt-1.5 text-2xl font-extrabold text-match">
            {data ? `${data.summary.avgOverallScore}%` : "—"}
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

      <section className="rounded-[20px] border border-hairline bg-white p-4 shadow-card sm:p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-1 flex-wrap items-center gap-2.5"
          >
            <div className="relative min-w-[220px] flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari email user, judul lowongan, atau perusahaan..."
                aria-label="Cari hasil AI Deep Review"
                className="min-h-[42px] w-full rounded-lg border border-input-border bg-white pl-9 pr-3 text-sm text-ink"
              />
            </div>

            <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg border border-hairline bg-canvas px-3 text-xs font-semibold text-ink-secondary">
              <input
                type="checkbox"
                checked={filters.onlyWithAdvice}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    onlyWithAdvice: e.target.checked,
                    page: 1,
                  }))
                }
                className="h-4 w-4 accent-crimson"
              />
              <span>Hanya yang Punya Deep Advice</span>
            </label>

            <Button type="submit" variant="primary" size="sm" className="min-h-[42px]">
              Cari
            </Button>
          </form>

          <div className="flex items-center gap-2">
            {confirmResetAll ? (
              <>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  disabled={busyId === "ALL"}
                  onClick={() => void handleResetAll()}
                  className="min-h-[42px]"
                >
                  Konfirmasi Reset Semua
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={busyId === "ALL"}
                  onClick={() => setConfirmResetAll(false)}
                  className="min-h-[42px]"
                >
                  Batal
                </Button>
              </>
            ) : (
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={(data?.summary.withDeepAdviceCount ?? 0) === 0 || busyId === "ALL"}
                onClick={() => setConfirmResetAll(true)}
                className="min-h-[42px]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset Semua Cache Advice</span>
              </Button>
            )}
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          {isLoading ? (
            <div className="flex items-center gap-2 py-8 text-sm text-ink-muted">
              <LoaderCircle className="h-4 w-4 animate-spin text-crimson" aria-hidden="true" />
              <span>Memuat data AI Deep Review...</span>
            </div>
          ) : !data || data.items.length === 0 ? (
            <div className="rounded-xl border border-hairline bg-canvas p-6 text-center text-sm text-ink-muted">
              Belum ada cache AI Deep Review yang sesuai filter.
            </div>
          ) : (
            <table className="w-full min-w-[820px] border-collapse text-left text-sm [&_thead_th:first-child]:sticky [&_thead_th:first-child]:left-0 [&_thead_th:first-child]:z-10 [&_thead_th:first-child]:bg-canvas [&_tbody_td:first-child]:sticky [&_tbody_td:first-child]:left-0 [&_tbody_td:first-child]:z-10 [&_tbody_td:first-child]:bg-surface">
              <thead>
                <tr className="border-b border-hairline bg-canvas text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  <th className="py-2.5 pr-3">Pengguna &amp; CV</th>
                  <th className="px-3 py-2.5">Lowongan</th>
                  <th className="px-3 py-2.5 text-center">Skor Match (V/S/F)</th>
                  <th className="px-3 py-2.5">Status Cache</th>
                  <th className="px-3 py-2.5">Dibuat</th>
                  <th className="pl-3 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {data.items.map((item) => (
                  <tr key={item.id} className="hover:bg-canvas/70">
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-ink">{item.userEmail}</p>
                      <p className="text-xs text-ink-muted">{item.cvLabel}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-semibold text-ink">{item.jobTitle}</p>
                      <p className="text-xs text-ink-muted">
                        {item.companyName} · {getPortalDisplayLabel(item.sourcePortal)}
                      </p>
                    </td>
                    <td className="tnum-strict px-3 py-3 text-center">
                      <p className="font-extrabold text-crimson">{item.overallScore}%</p>
                      <p className="text-[11px] text-ink-muted">
                        {item.vectorScore} / {item.skillScore} / {item.fitScore}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <Chip variant={item.hasDeepAdvice ? "match" : "neutral"}>
                        {item.hasDeepAdvice ? "Saran Tersimpan" : "Skor Saja"}
                      </Chip>
                    </td>
                    <td className="px-3 py-3 text-xs text-ink-muted">
                      {formatWibDateTime(item.createdAt)}
                    </td>
                    <td className="pl-3 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={busyId === item.id}
                          onClick={() => void openDetail(item)}
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Detail</span>
                        </Button>
                        {item.hasDeepAdvice ? (
                          <Button
                            type="button"
                            variant="danger"
                            size="sm"
                            disabled={busyId === item.id}
                            onClick={() => void handleResetSingle(item.id)}
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Reset Cache</span>
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {data && data.totalPages > 1 ? (
          <div className="mt-4 flex items-center justify-between border-t border-hairline pt-3 text-xs text-ink-muted">
            <span>
              Halaman <strong className="tnum-strict">{data.page}</strong> dari{" "}
              <strong className="tnum-strict">{data.totalPages}</strong> (
              <span className="tnum-strict">{data.totalCount}</span> baris)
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

      {selectedPreview || selectedDetail ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Detail AI Deep Review"
          className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/55 p-4 backdrop-blur-[1px]"
        >
          {(() => {
            const modalHeader = selectedDetail ?? selectedPreview;
            if (!modalHeader) {
              return null;
            }
            return (
              <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl border border-hairline bg-white shadow-proof">
                <div className="flex items-center justify-between border-b border-hairline px-5 py-4">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-crimson">
                      Inspeksi AI Deep Review
                    </p>
                    <h3 className="truncate text-base font-extrabold text-ink">
                      {modalHeader.jobTitle} · {modalHeader.companyName}
                    </h3>
                    <p className="text-xs text-ink-muted">
                      Kandidat: {modalHeader.userEmail} ({modalHeader.cvLabel})
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeDetailModal}
                    aria-label="Tutup modal detail Deep Review"
                    className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-canvas"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex-1 space-y-4 overflow-y-auto p-5 text-sm">
                  <div className="grid grid-cols-4 gap-2.5">
                    <div className="rounded-xl border border-hairline bg-crimson-soft p-3 text-center">
                      <span className="text-[11px] text-crimson">Total</span>
                      <p className="tnum-strict text-lg font-extrabold text-crimson">
                        {modalHeader.overallScore}%
                      </p>
                    </div>
                    <div className="rounded-xl border border-hairline bg-canvas/70 p-3 text-center">
                      <span className="text-[11px] text-ink-muted">Semantik</span>
                      <p className="tnum-strict text-lg font-extrabold text-ink">
                        {modalHeader.vectorScore}
                      </p>
                    </div>
                    <div className="rounded-xl border border-hairline bg-canvas/70 p-3 text-center">
                      <span className="text-[11px] text-ink-muted">Skill</span>
                      <p className="tnum-strict text-lg font-extrabold text-ink">
                        {modalHeader.skillScore}
                      </p>
                    </div>
                    <div className="rounded-xl border border-hairline bg-canvas/70 p-3 text-center">
                      <span className="text-[11px] text-ink-muted">Fit Profil</span>
                      <p className="tnum-strict text-lg font-extrabold text-ink">
                        {modalHeader.fitScore}
                      </p>
                    </div>
                  </div>

                  {isLoadingDetail || !selectedDetail ? (
                    <div className="space-y-3 py-2">
                      <div className="flex items-center gap-2 text-xs font-medium text-ink-muted">
                        <LoaderCircle
                          className="h-4 w-4 animate-spin text-crimson"
                          aria-hidden="true"
                        />
                        <span>Memuat detail saran taktis &amp; celah skill...</span>
                      </div>
                      <div className="h-20 animate-pulse rounded-xl bg-canvas" />
                      <div className="h-16 animate-pulse rounded-xl bg-canvas" />
                      <div className="h-20 animate-pulse rounded-xl bg-canvas" />
                    </div>
                  ) : selectedDetail.deepAdviceJson ? (
                    <div className="space-y-3 text-xs">
                      <div className="rounded-xl border border-match-border bg-match-soft/40 p-3.5">
                        <p className="font-bold uppercase text-match">Kenapa Cocok</p>
                        <ul className="mt-1.5 space-y-1 text-ink">
                          {selectedDetail.deepAdviceJson.why_fit.map((line) => (
                            <li key={line}>• {line}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-xl border border-accent-gap-border bg-accent-gap-soft p-3.5">
                        <p className="font-bold uppercase text-accent-gap">Celah Utama</p>
                        <p className="mt-1 text-ink-secondary">
                          {selectedDetail.deepAdviceJson.biggest_gap}
                        </p>
                      </div>
                      <div className="rounded-xl border border-crimson-border bg-crimson-soft p-3.5">
                        <p className="font-bold uppercase text-crimson">Poin CV</p>
                        <ul className="mt-1.5 space-y-1 text-ink">
                          {selectedDetail.deepAdviceJson.cv_highlights.map((line) => (
                            <li key={line}>• {line}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-xl border border-hairline bg-canvas/70 p-3.5">
                        <p className="font-bold uppercase text-ink-secondary">Prediksi Wawancara</p>
                        <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-ink">
                          {selectedDetail.deepAdviceJson.interview_questions.map((q) => (
                            <li key={q}>{q}</li>
                          ))}
                        </ol>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 rounded-xl border border-hairline bg-canvas p-4 text-xs text-ink-muted">
                      <Sparkles className="h-4 w-4 text-crimson" aria-hidden="true" />
                      <span>
                        Belum ada saran taktis (cache sudah direset atau belum di-generate).
                      </span>
                    </div>
                  )}
                </div>

                {selectedDetail?.hasDeepAdvice ? (
                  <div className="flex justify-end border-t border-hairline px-5 py-3">
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      disabled={busyId === selectedDetail.id}
                      onClick={() => void handleResetSingle(selectedDetail.id)}
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reset Cache Saran Ini</span>
                    </Button>
                  </div>
                ) : null}
              </div>
            );
          })()}
        </div>
      ) : null}
    </div>
  );
}
