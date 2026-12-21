"use client";

import type { AdminAiUsageLogItemDto, AiActionType, AiUsageStatus } from "@lamarin/db";
import { AlertCircle, LoaderCircle, Search } from "lucide-react";
import { type SyntheticEvent, useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Chip, type ChipVariant } from "@/components/ui/Chip";

interface SerializedAiLogItem extends Omit<AdminAiUsageLogItemDto, "createdAt"> {
  createdAt: string;
}

interface AiLogsListResponse {
  items: SerializedAiLogItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

const ACTION_BADGES: Readonly<Record<AiActionType, { label: string; variant: ChipVariant }>> = {
  cv_review: { label: "AI CV Review", variant: "crimson" },
  cv_builder: { label: "AI CV Builder", variant: "crimson" },
  deep_match: { label: "AI Deep Review", variant: "match" },
  nl_search: { label: "AI Search", variant: "neutral" },
};

const STATUS_BADGES: Readonly<Record<AiUsageStatus, { label: string; variant: ChipVariant }>> = {
  success: { label: "Sukses", variant: "match" },
  fallback: { label: "Fallback", variant: "amber" },
  rate_limited: { label: "Rate Limited", variant: "amber" },
  error: { label: "Error", variant: "rose" },
};

function formatWibDateTime(iso: string): string {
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
    second: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date(ts))} WIB`;
}

export function AdminAiLogsPanel() {
  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState({
    q: "",
    actionType: "all",
    status: "all",
    page: 1,
  });
  const [data, setData] = useState<AiLogsListResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadLogs = useCallback(async (nextFilters: typeof filters, signal?: AbortSignal) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const params = new URLSearchParams();
      if (nextFilters.q.trim()) {
        params.set("q", nextFilters.q.trim());
      }
      if (nextFilters.actionType !== "all") {
        params.set("actionType", nextFilters.actionType);
      }
      if (nextFilters.status !== "all") {
        params.set("status", nextFilters.status);
      }
      params.set("page", String(nextFilters.page));
      params.set("limit", "30");

      const res = await fetch(`/api/admin/ai-usage/logs?${params.toString()}`, {
        method: "GET",
        cache: "no-store",
        signal,
      });
      const json = (await res.json().catch(() => null)) as {
        data?: AiLogsListResponse;
        error?: { message?: string };
      } | null;

      if (!res.ok || !json?.data) {
        throw new Error(json?.error?.message ?? "Gagal memuat log eksekusi AI.");
      }
      if (!signal?.aborted) {
        setData(json.data);
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      if (!signal?.aborted) {
        setErrorMessage(err instanceof Error ? err.message : "Gagal memuat log AI.");
      }
    } finally {
      if (!signal?.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadLogs(filters, controller.signal);
    return () => controller.abort();
  }, [filters, loadLogs]);

  function handleSearchSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setFilters((prev) => ({ ...prev, q: searchInput.trim(), page: 1 }));
  }

  return (
    <section className="rounded-[20px] border border-hairline bg-white p-5 shadow-card sm:p-6">
      <div>
        <h2 className="text-base font-bold text-ink">Log Eksekusi AI per Request</h2>
        <p className="mt-0.5 text-xs text-ink-muted">
          Telusuri setiap panggilan AI CV Review, Deep Review, dan AI Search beserta latensi dan
          metadata error/degraded.
        </p>
      </div>

      <form onSubmit={handleSearchSubmit} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative lg:col-span-2">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Cari email user, alasan error, pesan error, atau operation..."
            aria-label="Cari log eksekusi AI"
            className="min-h-[42px] w-full rounded-lg border border-input-border bg-white pl-9 pr-3 text-sm text-ink"
          />
        </div>

        <select
          aria-label="Filter fitur AI"
          value={filters.actionType}
          onChange={(e) => setFilters((prev) => ({ ...prev, actionType: e.target.value, page: 1 }))}
          className="min-h-[42px] rounded-lg border border-input-border bg-white px-3 text-sm text-ink"
        >
          <option value="all">Semua Fitur AI</option>
          <option value="cv_review">AI CV Review</option>
          <option value="cv_builder">AI CV Builder</option>
          <option value="deep_match">AI Deep Review</option>
          <option value="nl_search">AI Search</option>
        </select>

        <div className="flex gap-2">
          <select
            aria-label="Filter status log AI"
            value={filters.status}
            onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value, page: 1 }))}
            className="min-h-[42px] flex-1 rounded-lg border border-input-border bg-white px-3 text-sm text-ink"
          >
            <option value="all">Semua Status</option>
            <option value="success">Sukses</option>
            <option value="fallback">Fallback</option>
            <option value="rate_limited">Rate Limited</option>
            <option value="error">Error</option>
          </select>
          <Button type="submit" variant="primary" size="sm" className="min-h-[42px]">
            Cari
          </Button>
        </div>
      </form>

      {errorMessage ? (
        <div
          role="alert"
          className="mt-4 flex items-center gap-2 rounded-xl border border-danger-border bg-danger-soft px-4 py-3 text-xs font-semibold text-danger"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      <div className="mt-4 overflow-x-auto">
        {isLoading ? (
          <div className="flex items-center gap-2 py-8 text-sm text-ink-muted">
            <LoaderCircle className="h-4 w-4 animate-spin text-crimson" aria-hidden="true" />
            <span>Memuat log eksekusi AI...</span>
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="rounded-xl border border-hairline bg-canvas p-6 text-center text-sm text-ink-muted">
            Belum ada log eksekusi AI yang sesuai filter.
          </div>
        ) : (
          <table className="w-full min-w-[780px] border-collapse text-left text-sm [&_thead_th:first-child]:sticky [&_thead_th:first-child]:left-0 [&_thead_th:first-child]:z-10 [&_thead_th:first-child]:bg-canvas [&_tbody_td:first-child]:sticky [&_tbody_td:first-child]:left-0 [&_tbody_td:first-child]:z-10 [&_tbody_td:first-child]:bg-surface">
            <thead>
              <tr className="border-b border-hairline bg-canvas text-xs font-semibold uppercase tracking-wider text-ink-muted">
                <th className="py-2.5 pr-3 pl-2">Waktu</th>
                <th className="px-3 py-2.5">Pengguna</th>
                <th className="px-3 py-2.5">Fitur</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Latensi</th>
                <th className="pl-3 pr-2 py-2.5">Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {data.items.map((item) => {
                const actionMeta = ACTION_BADGES[item.actionType];
                const statusMeta = STATUS_BADGES[item.status];
                const rawErrorMsg =
                  typeof item.metadataJson.errorMessage === "string"
                    ? item.metadataJson.errorMessage
                    : null;
                const rawCauseMsg =
                  typeof item.metadataJson.causeMessage === "string"
                    ? item.metadataJson.causeMessage
                    : null;
                const rawHttpStatus =
                  typeof item.metadataJson.httpStatus === "number"
                    ? item.metadataJson.httpStatus
                    : null;
                return (
                  <tr key={item.id} className="align-top hover:bg-canvas/70">
                    <td className="py-2.5 pr-3 text-xs text-ink-muted">
                      {formatWibDateTime(item.createdAt)}
                    </td>
                    <td className="min-w-[190px] px-3 py-2.5 text-xs">
                      <p className="break-words font-semibold text-ink">{item.userEmail}</p>
                      {item.userFullName ? (
                        <p className="text-[11px] text-ink-muted">{item.userFullName}</p>
                      ) : null}
                    </td>
                    <td className="px-3 py-2.5">
                      <Chip variant={actionMeta.variant}>{actionMeta.label}</Chip>
                    </td>
                    <td className="px-3 py-2.5">
                      <Chip variant={statusMeta.variant}>{statusMeta.label}</Chip>
                    </td>
                    <td className="tnum-strict whitespace-nowrap px-3 py-2.5 text-right text-xs font-semibold text-ink">
                      {item.latencyMs !== null ? `${item.latencyMs} ms` : "—"}
                    </td>
                    <td className="pl-3 pr-2 py-2.5">
                      {rawErrorMsg ? (
                        <p className="mb-1.5 max-w-[320px] break-words rounded border border-danger-border bg-danger-soft px-2 py-1 text-[11px] font-medium text-danger">
                          {rawHttpStatus !== null ? `HTTP ${rawHttpStatus} · ` : ""}
                          {rawErrorMsg}
                          {rawCauseMsg ? ` (${rawCauseMsg})` : ""}
                        </p>
                      ) : null}
                      <details className="group">
                        <summary className="cursor-pointer select-none whitespace-nowrap text-[11px] font-semibold text-crimson hover:underline">
                          Lihat JSON
                        </summary>
                        <code className="mt-1.5 block max-w-[320px] break-all rounded bg-canvas px-2 py-1.5 font-mono text-[11px] text-ink-secondary">
                          {JSON.stringify(item.metadataJson, null, 2)}
                        </code>
                      </details>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {data && data.totalPages > 1 ? (
        <div className="mt-4 flex items-center justify-between border-t border-hairline pt-3 text-xs text-ink-muted">
          <span>
            Halaman <strong className="tnum-strict">{data.page}</strong> dari{" "}
            <strong className="tnum-strict">{data.totalPages}</strong> (
            <span className="tnum-strict">{data.totalCount}</span> log)
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={data.page <= 1 || isLoading}
              onClick={() => setFilters((prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }))}
            >
              Sebelumnya
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={data.page >= data.totalPages || isLoading}
              onClick={() =>
                setFilters((prev) => ({ ...prev, page: Math.min(data.totalPages, prev.page + 1) }))
              }
            >
              Berikutnya
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
