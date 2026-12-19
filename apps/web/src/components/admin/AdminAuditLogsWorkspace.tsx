"use client";

import {
  AlertCircle,
  AlertTriangle,
  ClipboardList,
  LoaderCircle,
  RefreshCw,
  RotateCcw,
  Search,
} from "lucide-react";
import { type SyntheticEvent, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { cn } from "@/components/ui/cn";
import {
  ADMIN_AUDIT_ACTION_LIST,
  ADMIN_AUDIT_ACTION_META,
  ADMIN_AUDIT_TARGET_TYPE_LIST,
  type SerializedAdminAuditLogItem,
} from "@/lib/admin/types";
import { formatRelativeAgeId } from "@/lib/catalog/format";

export interface AdminAuditLogsInitialData {
  items: SerializedAdminAuditLogItem[];
  nextCursor: string | null;
  hasNextPage: boolean;
  tableMissing: boolean;
}

export interface AdminAuditLogsWorkspaceProps {
  initialData: AdminAuditLogsInitialData;
  initialNowMs: number;
  initialFilters?: {
    q?: string;
    action?: string;
    targetType?: string;
  };
  initialLoadError?: boolean;
}

const TARGET_TYPE_LABELS: Readonly<Record<string, string>> = {
  job: "Lowongan",
  user: "Pengguna",
  mission_submission: "Bukti Misi",
  credit_order: "Order Kredit",
  feedback: "Masukan",
  scraper: "Scraper",
  export: "Ekspor CSV",
  ai_config: "Konfigurasi AI",
  ai_cache: "Cache & Log AI",
  cv_profile: "AI CV Review",
  job_match_review: "AI Deep Review",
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

export function AdminAuditLogsWorkspace({
  initialData,
  initialNowMs,
  initialFilters,
  initialLoadError = false,
}: AdminAuditLogsWorkspaceProps) {
  const [data, setData] = useState<AdminAuditLogsInitialData>(initialData);
  const [nowMs, setNowMs] = useState(initialNowMs);
  const [searchInput, setSearchInput] = useState(() => initialFilters?.q ?? "");
  const [filters, setFilters] = useState(() => ({
    q: initialFilters?.q ?? "",
    action: initialFilters?.action ?? "all",
    targetType: initialFilters?.targetType ?? "all",
  }));
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(
    initialLoadError ? "Sebagian data audit log gagal dimuat. Coba segarkan ulang." : null,
  );

  const abortRef = useRef<AbortController | null>(null);
  const seqRef = useRef(0);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  async function fetchAuditLogs(nextFilters: typeof filters, cursor?: string | null) {
    if (!cursor) {
      abortRef.current?.abort();
    }
    const controller = new AbortController();
    if (!cursor) {
      abortRef.current = controller;
    }
    const seq = cursor ? seqRef.current : ++seqRef.current;

    if (cursor) {
      setIsLoadingMore(true);
    } else {
      setIsLoading(true);
    }
    setErrorMessage(null);

    try {
      const params = new URLSearchParams();
      if (nextFilters.q.trim()) {
        params.set("q", nextFilters.q.trim());
      }
      if (nextFilters.action !== "all") {
        params.set("action", nextFilters.action);
      }
      if (nextFilters.targetType !== "all") {
        params.set("targetType", nextFilters.targetType);
      }
      if (cursor) {
        params.set("cursor", cursor);
      }
      params.set("limit", "30");

      const res = await fetch(`/api/admin/audit-logs?${params.toString()}`, {
        method: "GET",
        cache: "no-store",
        signal: controller.signal,
      });
      const json = (await res.json().catch(() => null)) as {
        data?: AdminAuditLogsInitialData;
        error?: { message?: string };
      } | null;

      if (!res.ok || !json?.data) {
        throw new Error(json?.error?.message ?? "Gagal memuat catatan audit log.");
      }

      if (seq === seqRef.current) {
        const nextPageData = json.data;
        if (cursor) {
          setData((prev) => {
            const seen = new Set(prev.items.map((item) => item.id));
            const appended = nextPageData.items.filter((item) => !seen.has(item.id));
            return {
              items: [...prev.items, ...appended],
              nextCursor: nextPageData.nextCursor,
              hasNextPage: nextPageData.hasNextPage,
              tableMissing: nextPageData.tableMissing,
            };
          });
        } else {
          setData(nextPageData);
          setFilters(nextFilters);
          if (typeof window !== "undefined") {
            const urlParams = new URLSearchParams();
            if (nextFilters.q.trim()) {
              urlParams.set("q", nextFilters.q.trim());
            }
            if (nextFilters.action !== "all") {
              urlParams.set("action", nextFilters.action);
            }
            if (nextFilters.targetType !== "all") {
              urlParams.set("targetType", nextFilters.targetType);
            }
            const urlQs = urlParams.toString();
            const nextUrl = urlQs
              ? `${window.location.pathname}?${urlQs}`
              : window.location.pathname;
            window.history.replaceState(null, "", nextUrl);
          }
        }
        setNowMs(Date.now());
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      if (seq === seqRef.current) {
        setErrorMessage(err instanceof Error ? err.message : "Gagal memuat audit log.");
      }
    } finally {
      if (seq === seqRef.current) {
        setIsLoading(false);
        setIsLoadingMore(false);
      }
    }
  }

  function handleSearchSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    void fetchAuditLogs({ ...filters, q: searchInput.trim() });
  }

  function handleReset() {
    setSearchInput("");
    void fetchAuditLogs({ q: "", action: "all", targetType: "all" });
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[22px] border border-hairline bg-surface p-5 shadow-card tablet:p-6">
        <div>
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div className="max-w-2xl min-w-0">
              <Chip variant="crimson">Jejak Audit Internal</Chip>
              <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                Audit Log Tindakan Administrator
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                Catat dan telusuri seluruh perubahan penting yang dilakukan admin: CRUD lowongan,
                penyesuaian kredit, perubahan peran, moderasi akun, review misi, dan pemicu scraper.
              </p>
            </div>

            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={isLoading}
              onClick={() => void fetchAuditLogs(filters)}
              className="min-h-[44px] shrink-0"
            >
              <RefreshCw
                className={cn("h-4 w-4", isLoading && "animate-spin")}
                aria-hidden="true"
              />
              <span>Segarkan</span>
            </Button>
          </div>


          {data.tableMissing ? (
            <div
              role="status"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-accent-gap-border bg-accent-gap-soft px-4 py-3 text-sm text-accent-gap"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-bold">Tabel audit log belum termigrasi di database aktif</p>
                <p className="mt-0.5 text-xs">
                  Jalankan migrasi <code>0006_admin_suite.sql</code> agar setiap aktivitas admin
                  terekam permanen di tabel <code>admin_audit_logs</code>.
                </p>
              </div>
            </div>
          ) : null}

          {errorMessage ? (
            <div
              role="alert"
              className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-danger-border bg-danger-soft px-4 py-3 text-sm text-danger"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => void fetchAuditLogs(filters)}
                className="min-h-[38px]"
              >
                Coba Lagi
              </Button>
            </div>
          ) : null}
        </div>
      </section>

      <div className="space-y-6">
        {/* Filter Bar */}
        <section className="rounded-[20px] border border-hairline bg-white p-4 shadow-card sm:p-5">
          <form onSubmit={handleSearchSubmit} className="flex flex-col gap-3 lg:flex-row">
            <div className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <label htmlFor="audit-search-q" className="sr-only">
                Cari email admin, label target, atau ringkasan
              </label>
              <input
                id="audit-search-q"
                name="q"
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari email admin, objek target, atau ringkasan tindakan..."
                className="min-h-[44px] w-full rounded-lg border border-input-border bg-white pr-3 pl-10 text-sm text-ink placeholder:text-ink-muted"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                id="audit-action-filter"
                name="action"
                aria-label="Filter jenis tindakan audit"
                value={filters.action}
                onChange={(e) => void fetchAuditLogs({ ...filters, action: e.target.value })}
                className="min-h-[44px] rounded-lg border border-input-border bg-white px-3 text-xs font-medium text-ink"
              >
                <option value="all">Semua Tindakan</option>
                {ADMIN_AUDIT_ACTION_LIST.map((act) => (
                  <option key={act} value={act}>
                    {ADMIN_AUDIT_ACTION_META[act]?.label ?? act}
                  </option>
                ))}
              </select>

              <select
                id="audit-target-type-filter"
                name="targetType"
                aria-label="Filter tipe objek target"
                value={filters.targetType}
                onChange={(e) => void fetchAuditLogs({ ...filters, targetType: e.target.value })}
                className="min-h-[44px] rounded-lg border border-input-border bg-white px-3 text-xs font-medium text-ink"
              >
                <option value="all">Semua Target</option>
                {ADMIN_AUDIT_TARGET_TYPE_LIST.map((tt) => (
                  <option key={tt} value={tt}>
                    {TARGET_TYPE_LABELS[tt] ?? tt}
                  </option>
                ))}
              </select>

              <Button type="submit" variant="primary" size="md" className="min-h-[44px]">
                Cari
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={handleReset}
                className="min-h-[44px]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </Button>
            </div>
          </form>
        </section>

        {/* Audit Timeline List */}
        <section className="rounded-[20px] border border-hairline bg-white shadow-card">
          <div className="flex items-center justify-between border-b border-hairline px-5 py-3.5">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-crimson" aria-hidden="true" />
              <h2 className="text-sm font-bold text-ink">
                Riwayat Tindakan (<span className="tnum-strict">{data.items.length}</span> termuat)
              </h2>
            </div>
          </div>

          {isLoading ? (
            <div className="space-y-3 p-5">
              <div className="h-16 animate-pulse rounded-xl bg-canvas" />
              <div className="h-16 animate-pulse rounded-xl bg-canvas" />
              <div className="h-16 animate-pulse rounded-xl bg-canvas" />
            </div>
          ) : data.items.length === 0 ? (
            <div className="px-5 py-12 text-center text-sm text-ink-muted">
              Belum ada catatan audit log yang cocok dengan filter saat ini.
            </div>
          ) : (
            <div className="divide-y divide-hairline">
              {data.items.map((log) => {
                const actionMeta = ADMIN_AUDIT_ACTION_META[log.action] ?? {
                  label: log.action,
                  variant: "neutral" as const,
                };
                const age = formatRelativeAgeId(log.createdAt, nowMs);
                const wib = formatWibDateTime(log.createdAt);
                const hasMeta = log.metadataJson && Object.keys(log.metadataJson).length > 0;

                return (
                  <article key={log.id} className="min-w-0 p-4 sm:px-5 sm:py-4">
                    <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <Chip variant={actionMeta.variant}>{actionMeta.label}</Chip>
                        <Chip variant="neutral">
                          {TARGET_TYPE_LABELS[log.targetType] ?? log.targetType}
                        </Chip>
                        <span className="min-w-0 [overflow-wrap:anywhere] text-xs font-bold text-ink">
                          {log.targetLabel}
                        </span>
                      </div>

                      <span className="shrink-0 text-xs text-ink-muted">
                        {age} · {wib}
                      </span>
                    </div>

                    <p className="mt-2 [overflow-wrap:anywhere] text-sm text-ink">
                      {log.summary}
                    </p>

                    <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
                      <span className="min-w-0 [overflow-wrap:anywhere]">
                        Admin: <strong className="text-ink-secondary">{log.adminEmail}</strong>
                      </span>
                      <span className="min-w-0 [overflow-wrap:anywhere] font-mono text-[11px]">
                        Target ID: {log.targetId}
                      </span>
                    </div>

                    {hasMeta ? (
                      <details className="mt-2.5">
                        <summary className="cursor-pointer text-xs font-semibold text-crimson hover:underline">
                          Lihat metadata JSON
                        </summary>
                        <pre className="mt-2 overflow-x-auto rounded-lg border border-hairline bg-canvas p-3 font-mono text-[11px] text-ink-secondary">
                          {JSON.stringify(log.metadataJson, null, 2)}
                        </pre>
                      </details>
                    ) : null}
                  </article>
                );
              })}
            </div>
          )}

          {data.hasNextPage && data.nextCursor ? (
            <div className="flex justify-center border-t border-hairline px-5 py-4">
              <Button
                type="button"
                variant="secondary"
                size="md"
                disabled={isLoadingMore}
                onClick={() => void fetchAuditLogs(filters, data.nextCursor)}
                className="min-h-[44px]"
              >
                {isLoadingMore ? (
                  <>
                    <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Memuat Log Berikutnya...</span>
                  </>
                ) : (
                  <span>Muat Lebih Banyak</span>
                )}
              </Button>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
