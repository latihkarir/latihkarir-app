"use client";

import type { DetectedFilterChip } from "@lamarin/ai";
import type { AdminQueryCacheItemDto, AdminQueryCacheSummaryDto } from "@lamarin/db";
import {
  AlertCircle,
  CheckCircle2,
  Database,
  LoaderCircle,
  Play,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { type SyntheticEvent, useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { getPortalDisplayLabel } from "@/lib/catalog/format";

interface SerializedQueryCacheItem
  extends Omit<AdminQueryCacheItemDto, "lastHitAt" | "createdAt" | "expiresAt"> {
  lastHitAt: string;
  createdAt: string;
  expiresAt: string;
}

interface SearchCacheListResponse {
  summary: AdminQueryCacheSummaryDto;
  items: SerializedQueryCacheItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

interface PlaygroundResult {
  query: string;
  parsed: {
    normalizedQuery: string;
    roleTerms: string[];
    skills: string[];
    cluster: string | null;
    workMode: string | null;
    employmentType: string | null;
    experienceLevel: string | null;
    city: string | null;
    salaryMin: number | null;
  };
  detectedChips: DetectedFilterChip[];
  embeddingRequested: boolean;
  embeddingUsed: boolean;
  cacheHit: boolean;
  degradedReason: string | null;
  usedVectorSearch: boolean;
  relaxed: boolean;
  relaxedFilters: string[];
  relaxationMessage: string | null;
  totalCandidates: number;
  items: Array<{
    id: string;
    title: string;
    companyName: string;
    sourcePortal: string;
    city: string | null;
    workMode: string;
    employmentType: string;
    relevanceScore: number;
    vectorSimilarity: number | null;
    keywordScore: number;
    matchedTerms: string[];
  }>;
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

export function AdminAiSearchPanel() {
  // Playground state
  const [pgQuery, setPgQuery] = useState("magang backend golang remote di jakarta");
  const [useLiveEmbedding, setUseLiveEmbedding] = useState(false);
  const [pgResult, setPgResult] = useState<PlaygroundResult | null>(null);
  const [pgRunning, setPgRunning] = useState(false);
  const [pgError, setPgError] = useState<string | null>(null);

  // Cache list state
  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState({
    q: "",
    status: "all" as "all" | "active" | "expired",
    page: 1,
  });
  const [cacheData, setCacheData] = useState<SearchCacheListResponse | null>(null);
  const [isLoadingCache, setIsLoadingCache] = useState(true);
  const [cacheError, setCacheError] = useState<string | null>(null);
  const [cacheNotice, setCacheNotice] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [confirmFlushAll, setConfirmFlushAll] = useState(false);

  const loadCache = useCallback(async (nextFilters: typeof filters, signal?: AbortSignal) => {
    setIsLoadingCache(true);
    setCacheError(null);
    try {
      const params = new URLSearchParams();
      if (nextFilters.q.trim()) {
        params.set("q", nextFilters.q.trim());
      }
      params.set("status", nextFilters.status);
      params.set("page", String(nextFilters.page));
      params.set("limit", "20");

      const res = await fetch(`/api/admin/ai-usage/search-cache?${params.toString()}`, {
        method: "GET",
        cache: "no-store",
        signal,
      });
      const json = (await res.json().catch(() => null)) as {
        data?: SearchCacheListResponse;
        error?: { message?: string };
      } | null;

      if (!res.ok || !json?.data) {
        throw new Error(json?.error?.message ?? "Gagal memuat Cache L2 AI Search.");
      }
      if (!signal?.aborted) {
        setCacheData(json.data);
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      if (!signal?.aborted) {
        setCacheError(err instanceof Error ? err.message : "Gagal memuat Cache L2.");
      }
    } finally {
      if (!signal?.aborted) {
        setIsLoadingCache(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadCache(filters, controller.signal);
    return () => controller.abort();
  }, [filters, loadCache]);

  async function handleRunPlayground(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pgRunning) {
      return;
    }
    setPgRunning(true);
    setPgError(null);
    try {
      const res = await fetch("/api/admin/ai-usage/search-playground", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: pgQuery.trim(),
          useLiveEmbedding,
          limit: 6,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        data?: PlaygroundResult;
        error?: { message?: string };
      } | null;
      if (!res.ok || !json?.data) {
        throw new Error(json?.error?.message ?? "Gagal menguji AI Search Playground.");
      }
      setPgResult(json.data);
      if (useLiveEmbedding) {
        void loadCache(filters);
      }
    } catch (err) {
      setPgError(err instanceof Error ? err.message : "Gagal menjalankan playground.");
    } finally {
      setPgRunning(false);
    }
  }

  async function handlePurge(action: "cleanup_expired" | "flush_all") {
    setBusyAction(action);
    setCacheError(null);
    setCacheNotice(null);
    try {
      const res = await fetch("/api/admin/ai-usage/search-cache", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = (await res.json().catch(() => null)) as {
        data?: { deletedCount?: number };
        error?: { message?: string };
      } | null;
      if (!res.ok || !json?.data) {
        throw new Error(json?.error?.message ?? "Gagal membersihkan Cache L2.");
      }
      setConfirmFlushAll(false);
      setCacheNotice(
        action === "flush_all"
          ? `Seluruh cache L2 dikosongkan (${json.data.deletedCount ?? 0} entri dihapus).`
          : `Berhasil membersihkan ${json.data.deletedCount ?? 0} entri cache kedaluwarsa.`,
      );
      void loadCache(filters);
    } catch (err) {
      setCacheError(err instanceof Error ? err.message : "Gagal membersihkan cache.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDeleteOne(cacheKey: string) {
    setBusyAction(cacheKey);
    setCacheError(null);
    setCacheNotice(null);
    try {
      const res = await fetch(
        `/api/admin/ai-usage/search-cache?cacheKey=${encodeURIComponent(cacheKey)}`,
        { method: "DELETE" },
      );
      const json = (await res.json().catch(() => null)) as {
        data?: { deleted?: boolean };
        error?: { message?: string };
      } | null;
      if (!res.ok || !json?.data?.deleted) {
        throw new Error(json?.error?.message ?? "Gagal menghapus entri cache.");
      }
      setCacheNotice(`Entri cache "${cacheKey}" dihapus.`);
      void loadCache(filters);
    } catch (err) {
      setCacheError(err instanceof Error ? err.message : "Gagal menghapus entri cache.");
    } finally {
      setBusyAction(null);
    }
  }

  function handleCacheSearchSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setFilters((prev) => ({ ...prev, q: searchInput.trim(), page: 1 }));
  }

  return (
    <div className="space-y-6">
      {/* AI Search Playground */}
      <section className="rounded-[20px] border border-crimson-border bg-white p-5 shadow-card sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-crimson" aria-hidden="true" />
              <h2 className="text-base font-bold text-ink">
                AI Search Parser &amp; Hybrid Playground (0 Kredit)
              </h2>
            </div>
            <p className="mt-1 text-xs text-ink-muted">
              Simulasikan kueri bahasa sehari-hari untuk memeriksa filter terdeteksi (NL parser) dan
              skor relevansi hybrid tanpa memotong kredit user.
            </p>
          </div>
        </div>

        <form onSubmit={handleRunPlayground} className="mt-4 space-y-3">
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              type="text"
              value={pgQuery}
              onChange={(e) => setPgQuery(e.target.value)}
              maxLength={300}
              aria-label="Kueri uji AI Search"
              placeholder="Contoh: magang ui ux figma hybrid jakarta gaji 4 juta"
              className="min-h-[44px] flex-1 rounded-lg border border-input-border bg-canvas/70 px-3.5 text-sm text-ink"
            />
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={pgRunning || pgQuery.trim().length < 3}
              className="min-h-[44px]"
            >
              {pgRunning ? (
                <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Play className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{pgRunning ? "Menguji..." : "Uji Kueri"}</span>
            </Button>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink-secondary">
            <input
              type="checkbox"
              checked={useLiveEmbedding}
              onChange={(e) => setUseLiveEmbedding(e.target.checked)}
              className="h-4 w-4 accent-crimson"
            />
            <span>
              Gunakan Embedding Vector Gemini Live (menggunakan 1 hit Cache L2 / panggilan embedding
              jika belum ter-cache)
            </span>
          </label>
        </form>

        {pgError ? (
          <div
            role="alert"
            className="mt-3 flex items-center gap-2 rounded-xl border border-danger-border bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{pgError}</span>
          </div>
        ) : null}

        {pgResult ? (
          <div className="mt-4 space-y-3 rounded-xl border border-hairline bg-canvas p-4 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <Chip variant={pgResult.usedVectorSearch ? "match" : "neutral"}>
                {pgResult.usedVectorSearch ? "Hybrid Vektor + Keyword" : "Keyword / Parser Only"}
              </Chip>
              {pgResult.embeddingRequested ? (
                <Chip variant={pgResult.cacheHit ? "teal" : "amber"}>
                  {pgResult.cacheHit ? "L2 Cache Hit" : "Fresh Embed"}
                </Chip>
              ) : null}
              {pgResult.relaxed ? (
                <Chip variant="amber">Relaxed ({pgResult.relaxedFilters.join(", ")})</Chip>
              ) : null}
              <span className="text-ink-muted">
                Kandidat: <strong className="tnum-strict">{pgResult.totalCandidates}</strong>
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-hairline bg-white p-3">
                <p className="font-bold text-ink">Normalized &amp; Role Terms</p>
                <p className="mt-1 font-mono text-[11px] text-crimson">
                  {pgResult.parsed.normalizedQuery || "—"}
                </p>
                <p className="mt-1 text-[11px] text-ink-muted">
                  Role terms: {pgResult.parsed.roleTerms.join(", ") || "—"}
                </p>
              </div>
              <div className="rounded-lg border border-hairline bg-white p-3">
                <p className="font-bold text-ink">Filter Chips Terdeteksi</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {pgResult.detectedChips.length === 0 ? (
                    <span className="text-ink-muted">Tidak ada filter eksplisit terdeteksi.</span>
                  ) : (
                    pgResult.detectedChips.map((chip) => (
                      <Chip key={`${chip.key}:${chip.value}`} variant="crimson">
                        {chip.label}
                      </Chip>
                    ))
                  )}
                </div>
              </div>
            </div>

            {pgResult.items.length > 0 ? (
              <div className="space-y-1.5">
                <p className="font-bold text-ink">Top {pgResult.items.length} Hasil:</p>
                {pgResult.items.map((job, idx) => (
                  <div
                    key={job.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-hairline bg-white px-3 py-2"
                  >
                    <div>
                      <span className="tnum-strict mr-1.5 font-bold text-crimson">#{idx + 1}</span>
                      <span className="font-semibold text-ink">{job.title}</span>
                      <span className="text-ink-muted">
                        {" "}
                        · {job.companyName} ({getPortalDisplayLabel(job.sourcePortal)})
                      </span>
                    </div>
                    <div className="tnum-strict flex items-center gap-2 text-[11px] text-ink-muted">
                      <span>Skor: {job.relevanceScore.toFixed(3)}</span>
                      {job.vectorSimilarity !== null ? (
                        <span>Vec: {(job.vectorSimilarity * 100).toFixed(1)}%</span>
                      ) : null}
                      <span>KW: {job.keywordScore.toFixed(2)}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Cache L2 Explorer */}
      <section className="rounded-[20px] border border-hairline bg-white p-5 shadow-card sm:p-6">
        <div className="flex flex-col justify-between gap-3 border-b border-hairline pb-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-crimson" aria-hidden="true" />
              <h2 className="text-base font-bold text-ink">Manajemen Cache Query Embedding L2</h2>
            </div>
            <p className="mt-0.5 text-xs text-ink-muted">
              Total: <strong className="tnum-strict">{cacheData?.summary.totalEntries ?? 0}</strong>{" "}
              entri · Aktif:{" "}
              <strong className="tnum-strict text-crimson">
                {cacheData?.summary.activeEntries ?? 0}
              </strong>{" "}
              · Expired:{" "}
              <strong className="tnum-strict text-accent-gap">
                {cacheData?.summary.expiredEntries ?? 0}
              </strong>{" "}
              · Total Hits:{" "}
              <strong className="tnum-strict">{cacheData?.summary.totalHits ?? 0}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={busyAction !== null}
              onClick={() => void handlePurge("cleanup_expired")}
            >
              Bersihkan Expired
            </Button>
            {confirmFlushAll ? (
              <>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  disabled={busyAction !== null}
                  onClick={() => void handlePurge("flush_all")}
                >
                  Konfirmasi Flush Semua
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={busyAction !== null}
                  onClick={() => setConfirmFlushAll(false)}
                >
                  Batal
                </Button>
              </>
            ) : (
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={busyAction !== null || (cacheData?.summary.totalEntries ?? 0) === 0}
                onClick={() => setConfirmFlushAll(true)}
              >
                Flush Semua Cache
              </Button>
            )}
          </div>
        </div>

        {cacheNotice ? (
          <div
            role="status"
            className="mt-4 flex items-center gap-2 rounded-xl border border-match-border bg-match-soft px-3.5 py-2.5 text-xs font-semibold text-match"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{cacheNotice}</span>
          </div>
        ) : null}

        {cacheError ? (
          <div
            role="alert"
            className="mt-4 flex items-center gap-2 rounded-xl border border-danger-border bg-danger-soft px-3.5 py-2.5 text-xs font-semibold text-danger"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{cacheError}</span>
          </div>
        ) : null}

        <form
          onSubmit={handleCacheSearchSubmit}
          className="mt-4 flex flex-wrap items-center gap-2.5"
        >
          <div className="relative min-w-[200px] flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari cache_key atau model embedding..."
              aria-label="Cari cache embedding L2"
              className="min-h-[40px] w-full rounded-lg border border-input-border bg-white pl-9 pr-3 text-sm text-ink"
            />
          </div>
          <select
            aria-label="Filter status cache"
            value={filters.status}
            onChange={(e) =>
              setFilters((prev) => ({
                ...prev,
                status: e.target.value as "all" | "active" | "expired",
                page: 1,
              }))
            }
            className="min-h-[40px] rounded-lg border border-input-border bg-white px-3 text-sm text-ink"
          >
            <option value="all">Semua Status</option>
            <option value="active">Aktif</option>
            <option value="expired">Kedaluwarsa</option>
          </select>
          <Button type="submit" variant="primary" size="sm" className="min-h-[40px]">
            Filter
          </Button>
        </form>

        <div className="mt-4 overflow-x-auto">
          {isLoadingCache ? (
            <div className="flex items-center gap-2 py-8 text-sm text-ink-muted">
              <LoaderCircle className="h-4 w-4 animate-spin text-crimson" aria-hidden="true" />
              <span>Memuat entri Cache L2...</span>
            </div>
          ) : !cacheData || cacheData.items.length === 0 ? (
            <div className="rounded-xl border border-hairline bg-canvas p-6 text-center text-sm text-ink-muted">
              Tidak ada entri cache query embedding yang sesuai filter.
            </div>
          ) : (
            <table className="w-full min-w-[760px] border-collapse text-left text-sm [&_thead_th:first-child]:sticky [&_thead_th:first-child]:left-0 [&_thead_th:first-child]:z-10 [&_thead_th:first-child]:bg-canvas [&_tbody_td:first-child]:sticky [&_tbody_td:first-child]:left-0 [&_tbody_td:first-child]:z-10 [&_tbody_td:first-child]:bg-surface">
              <thead>
                <tr className="border-b border-hairline bg-canvas text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  <th className="py-2.5 pr-3 pl-2">Cache Key</th>
                  <th className="px-3 py-2.5 text-right">Hits</th>
                  <th className="px-3 py-2.5">Model</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Hit Terakhir</th>
                  <th className="pl-3 pr-2 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {cacheData.items.map((item) => (
                  <tr key={item.cacheKey} className="hover:bg-canvas/70">
                    <td className="py-2.5 pr-3 pl-2 font-mono text-xs font-semibold text-ink">
                      <span title={item.cacheKey} className="whitespace-nowrap">
                        {item.cacheKey.length > 22
                          ? `${item.cacheKey.slice(0, 12)}…${item.cacheKey.slice(-6)}`
                          : item.cacheKey}
                      </span>
                    </td>
                    <td className="tnum-strict px-3 py-2.5 text-right font-bold text-crimson">
                      {item.hitCount}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-ink-muted">{item.embeddingModel}</td>
                    <td className="px-3 py-2.5">
                      <Chip variant={item.isExpired ? "amber" : "match"}>
                        {item.isExpired ? "Expired" : "Aktif"}
                      </Chip>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-ink-muted">
                      {formatWibDateTime(item.lastHitAt)}
                    </td>
                    <td className="pl-3 py-2.5 text-right">
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        disabled={busyAction === item.cacheKey}
                        onClick={() => void handleDeleteOne(item.cacheKey)}
                        aria-label={`Hapus cache ${item.cacheKey}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {cacheData && cacheData.totalPages > 1 ? (
          <div className="mt-4 flex items-center justify-between border-t border-hairline pt-3 text-xs text-ink-muted">
            <span>
              Halaman <strong className="tnum-strict">{cacheData.page}</strong> dari{" "}
              <strong className="tnum-strict">{cacheData.totalPages}</strong> (
              <span className="tnum-strict">{cacheData.totalCount}</span> entri)
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={cacheData.page <= 1 || isLoadingCache}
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
                disabled={cacheData.page >= cacheData.totalPages || isLoadingCache}
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    page: Math.min(cacheData.totalPages, prev.page + 1),
                  }))
                }
              >
                Berikutnya
              </Button>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
