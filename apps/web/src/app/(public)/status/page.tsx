import type {
  PublicPortalHealthDto,
  PublicPortalStatusSummaryDto,
  ScrapeRunStatus,
} from "@lamarin/db";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Clock,
  Database,
  Layers,
  RefreshCw,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  type PortalStatusCardItem,
  PortalStatusExplorer,
} from "@/components/status/PortalStatusExplorer";
import { buttonVariants } from "@/components/ui/Button";
import { Chip, type ChipVariant } from "@/components/ui/Chip";
import { PortalBadge } from "@/components/ui/PortalBadge";
import {
  CATEGORY_CLUSTERS,
  CLUSTER_META,
  formatRelativeAgeId,
  getPortalDisplayLabel,
  PORTAL_COUNT,
  PORTAL_KEYS,
} from "@/lib/catalog/format";
import { getCachedPortalStatus } from "@/lib/catalog/query";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Status Portal & Kesehatan Katalog — Latih Karir",
  description: `Pantau kesehatan ${PORTAL_COUNT} portal lowongan kerja Indonesia, sebaran bidang karier aktif, dan riwayat sinkronisasi terbaru di Latih Karir.`,
  alternates: { canonical: "/status" },
  openGraph: {
    title: "Status Portal & Kesehatan Katalog — Latih Karir",
    description: `Pantau ketersediaan ${PORTAL_COUNT} portal lowongan kerja Indonesia dan pembaruan katalog berkala di Latih Karir.`,
    url: "/status",
  },
  twitter: {
    card: "summary_large_image",
    title: "Status Portal & Kesehatan Katalog — Latih Karir",
    description: `Pantau kesehatan ${PORTAL_COUNT} portal lowongan kerja resmi Indonesia di Latih Karir.`,
  },
};

const EMPTY_STATUS_SUMMARY: PublicPortalStatusSummaryDto = {
  totalActiveJobs: 0,
  totalVectorReadyJobs: 0,
  lastGlobalSyncAt: null,
  portals: PORTAL_KEYS.map((key) => ({
    portal: key,
    displayName: getPortalDisplayLabel(key),
    activeJobsCount: 0,
    lastJobSeenAt: null,
    latestRun: null,
  })),
  clusters: CATEGORY_CLUSTERS.map((cluster) => ({
    cluster,
    count: 0,
  })),
  recentRuns: [],
};

interface StatusBadgeMeta {
  label: string;
  variant: ChipVariant;
}

function getRunStatusMeta(status: ScrapeRunStatus): StatusBadgeMeta {
  switch (status) {
    case "success":
      return { label: "Aktif", variant: "match" };
    case "partial":
      return { label: "Parsial", variant: "amber" };
    case "running":
    case "queued":
      return { label: "Berjalan", variant: "crimson" };
    case "failed":
      return { label: "Gangguan", variant: "rose" };
  }
}

function getPortalBadgeMeta(portal: PublicPortalHealthDto): StatusBadgeMeta {
  if (!portal.latestRun) {
    if (portal.activeJobsCount > 0) {
      return { label: "Aktif", variant: "match" };
    }
    return { label: "Menunggu Sinkron", variant: "neutral" };
  }
  return getRunStatusMeta(portal.latestRun.status);
}

function buildHumanPortalNote(portal: PublicPortalHealthDto, nowMs: number): string {
  const latestRun = portal.latestRun;
  if (!latestRun) {
    return portal.activeJobsCount > 0
      ? "Daftar lowongan tersedia dan siap ditelusuri di katalog."
      : "Menunggu jadwal sinkronisasi otomatis pertama.";
  }

  const runTimeText = formatRelativeAgeId(latestRun.finishedAt ?? latestRun.startedAt, nowMs);

  switch (latestRun.status) {
    case "success":
      return `Pembaruan terakhir ${runTimeText} selesai dengan lancar.`;
    case "partial":
      return `Pembaruan ${runTimeText} berhasil sebagian; item lainnya akan dicek ulang otomatis.`;
    case "running":
    case "queued":
      return "Proses sinkronisasi lowongan sedang berlangsung di latar belakang.";
    case "failed":
      return `Koneksi ke sumber ${portal.displayName} terkendala sementara (${runTimeText}) dan akan dicoba ulang pada jadwal berikutnya.`;
  }
}

function formatWibDateTime(iso: string | null): string | null {
  if (!iso) {
    return null;
  }
  const timestamp = Date.parse(iso);
  if (!Number.isFinite(timestamp)) {
    return null;
  }
  try {
    const formatted = new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(new Date(timestamp));
    return `${formatted} WIB`;
  } catch {
    return null;
  }
}

export default async function PortalStatusPage() {
  let summary = EMPTY_STATUS_SUMMARY;
  let loadFailed = false;

  try {
    summary = await getCachedPortalStatus();
  } catch {
    loadFailed = true;
  }

  const nowMs = Date.now();
  const connectedPortalsCount = summary.portals.filter(
    (item) =>
      item.activeJobsCount > 0 ||
      item.latestRun?.status === "success" ||
      item.latestRun?.status === "partial",
  ).length;
  const healthyPortalsCount = summary.portals.filter(
    (item) => item.latestRun?.status === "success" || (!item.latestRun && item.activeJobsCount > 0),
  ).length;

  const maxClusterCount = summary.clusters.reduce((max, item) => Math.max(item.count, max), 0);

  const lastGlobalSyncRelative = summary.lastGlobalSyncAt
    ? formatRelativeAgeId(summary.lastGlobalSyncAt, nowMs)
    : "Belum ada jadwal";
  const lastGlobalSyncWib = formatWibDateTime(summary.lastGlobalSyncAt);

  const portalCards: PortalStatusCardItem[] = summary.portals.map((portal) => {
    const badge = getPortalBadgeMeta(portal);
    const syncIso =
      portal.latestRun?.finishedAt ?? portal.latestRun?.startedAt ?? portal.lastJobSeenAt;
    const syncRelative = syncIso ? formatRelativeAgeId(syncIso, nowMs) : "menunggu jadwal";
    const isHealthy =
      portal.latestRun?.status === "success" || (!portal.latestRun && portal.activeJobsCount > 0);

    return {
      portal: portal.portal,
      displayName: portal.displayName,
      activeJobsCount: portal.activeJobsCount,
      jobsFound: portal.latestRun?.jobsFound ?? null,
      jobsInserted: portal.latestRun?.jobsInserted ?? null,
      jobsUpdated: portal.latestRun?.jobsUpdated ?? null,
      syncRelative,
      statusLabel: badge.label,
      statusVariant: badge.variant,
      isHealthy,
      note: buildHumanPortalNote(portal, nowMs),
    };
  });

  return (
    <div className="bg-canvas-alt">
      <div className="mx-auto w-full max-w-[1320px] px-4 py-8 sm:px-6 desktop:py-10">
        {/* Editorial Page Header */}
        <header className="flex flex-col justify-between gap-5 tablet:flex-row tablet:items-end">
          <div className="max-w-2xl">
            <span className="inline-block text-xs font-extrabold tracking-[0.12em] text-crimson uppercase">
              Transparansi Katalog &amp; Sumber Portal
            </span>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl desktop:text-[38px] desktop:leading-[1.12]">
              Status Portal &amp; Kesehatan Katalog
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary sm:text-base">
              Pantau ketersediaan {PORTAL_COUNT} portal karier resmi Indonesia, sebaran lowongan
              aktif, dan riwayat sinkronisasi terbaru di Latih Karir.
            </p>
          </div>

          <Link href="/jobs" className={buttonVariants({ variant: "primary", size: "lg" })}>
            <span>Jelajahi Lowongan</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </header>

        {/* Graceful Fallback Notice */}
        {loadFailed ? (
          <div
            role="status"
            className="mt-6 flex items-start gap-3 rounded-[16px] border border-accent-gap-border bg-accent-gap-soft p-4 text-sm text-accent-gap"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              Data status sinkronisasi real-time sedang tidak dapat dijangkau sementara. Daftar
              portal ditampilkan dalam mode cadangan dan akan kembali normal saat koneksi database
              pulih.
            </p>
          </div>
        ) : null}

        {/* 1 + 2 Bento KPI Grid (Mobile: 1 full-width + 2 half-width; Tablet+: 3 equal columns) */}
        <section
          aria-label="Ringkasan Kesehatan Katalog"
          className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 tablet:grid-cols-3"
        >
          {/* KPI 1: Full width on mobile (1+2 bento) */}
          <article className="col-span-2 rounded-[18px] border border-hairline bg-surface p-5 shadow-card tablet:col-span-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold tracking-wide text-ink-muted uppercase">
                Lowongan Aktif
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-crimson-soft text-crimson">
                <Database className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <strong className="tnum-strict mt-2.5 block text-3xl font-extrabold tracking-tight text-ink sm:text-[34px]">
              {summary.totalActiveJobs.toLocaleString("id-ID")}
            </strong>
            <p className="mt-1.5 text-xs font-semibold text-match">
              Unik lintas portal · siap AI &amp; filter
            </p>
          </article>

          {/* KPI 2 */}
          <article className="rounded-[18px] border border-hairline bg-surface p-4 shadow-card sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold tracking-wide text-ink-muted uppercase">
                Portal Terhubung
              </span>
              <span className="hidden h-8 w-8 items-center justify-center rounded-[10px] bg-match-soft text-match sm:flex">
                <Activity className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <strong className="mt-2.5 block text-2xl font-extrabold tracking-tight text-ink sm:text-[34px]">
              <span className="tnum-strict">{connectedPortalsCount}</span>
              <span className="text-ink-muted"> / </span>
              <span className="tnum-strict">{PORTAL_COUNT}</span>
            </strong>
            <p className="mt-1.5 text-xs font-semibold text-match">
              {healthyPortalsCount === PORTAL_COUNT
                ? "Semua portal beroperasi normal"
                : `${healthyPortalsCount} portal beroperasi normal`}
            </p>
          </article>

          {/* KPI 3 */}
          <article className="rounded-[18px] border border-hairline bg-surface p-4 shadow-card sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold tracking-wide text-ink-muted uppercase">
                Sinkronisasi Terakhir
              </span>
              <span className="hidden h-8 w-8 items-center justify-center rounded-[10px] bg-canvas text-ink-secondary sm:flex">
                <Clock className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <strong className="mt-2.5 block text-lg font-extrabold leading-snug tracking-tight text-ink sm:text-[21px]">
              {lastGlobalSyncRelative}
            </strong>
            <p className="mt-1.5 text-xs leading-snug text-ink-secondary">
              {lastGlobalSyncWib ?? "Pembaruan katalog berkala tiap jam"}
            </p>
          </article>
        </section>

        {/* Interactive 9 Portal Explorer */}
        <div className="mt-8">
          <PortalStatusExplorer portals={portalCards} portalCount={PORTAL_COUNT} />
        </div>

        {/* Bottom 2-Column Analytical Sections: Clusters + Recent Runs */}
        <div className="mt-10 grid grid-cols-1 gap-6 desktop:grid-cols-12">
          {/* Sebaran Bidang Karier */}
          <section
            aria-label="Sebaran Bidang Karier Aktif"
            className="rounded-[22px] border border-hairline bg-surface p-5 shadow-card sm:p-6 desktop:col-span-5"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-extrabold tracking-[0.12em] text-crimson uppercase">
                  Distribusi Katalog
                </span>
                <h2 className="mt-1 text-lg font-extrabold tracking-tight text-ink">
                  Sebaran Bidang Karier Aktif
                </h2>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-crimson-soft text-crimson">
                <Layers className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>

            <div className="mt-5 space-y-3.5">
              {summary.clusters.map((item) => {
                const meta = CLUSTER_META[item.cluster];
                const pct =
                  item.count > 0 && maxClusterCount > 0
                    ? Math.max(4, Math.round((item.count / maxClusterCount) * 100))
                    : 0;

                return (
                  <div key={item.cluster}>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <Link
                        href={`/jobs?cluster=${encodeURIComponent(item.cluster)}`}
                        className="font-bold text-ink transition-colors hover:text-crimson"
                      >
                        {meta.label}
                      </Link>
                      <span className="tnum-strict font-extrabold text-ink-secondary">
                        {item.count.toLocaleString("id-ID")}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-canvas-alt">
                      <div
                        className="h-full rounded-full bg-crimson transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Riwayat Sinkronisasi Terbaru */}
          <section
            aria-label="Riwayat Sinkronisasi Terbaru"
            className="rounded-[22px] border border-hairline bg-surface p-5 shadow-card sm:p-6 desktop:col-span-7"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-extrabold tracking-[0.12em] text-crimson uppercase">
                  Log Pembaruan
                </span>
                <h2 className="mt-1 text-lg font-extrabold tracking-tight text-ink">
                  Riwayat Sinkronisasi Terbaru
                </h2>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-canvas text-ink-secondary">
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>

            {summary.recentRuns.length === 0 ? (
              <div className="mt-5 rounded-[14px] border border-dashed border-border bg-canvas-alt p-6 text-center text-sm text-ink-secondary">
                Belum ada riwayat sinkronisasi terbaru yang tercatat.
              </div>
            ) : (
              <div className="mt-5 divide-y divide-hairline">
                {summary.recentRuns.slice(0, 8).map((run) => {
                  const statusMeta = getRunStatusMeta(run.status);
                  const runTime = formatRelativeAgeId(run.finishedAt ?? run.startedAt, nowMs);

                  return (
                    <div
                      key={run.id}
                      className="flex flex-col justify-between gap-2.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <PortalBadge
                          portal={run.sourcePortal}
                          label={getPortalDisplayLabel(run.sourcePortal)}
                          size="xs"
                        />
                        <Chip variant={statusMeta.variant}>{statusMeta.label}</Chip>
                        <span className="truncate text-xs text-ink-muted">{runTime}</span>
                      </div>

                      <div className="flex items-center gap-4 text-xs text-ink-secondary">
                        <span>
                          Ditemukan:{" "}
                          <strong className="tnum-strict text-ink">
                            {run.jobsFound.toLocaleString("id-ID")}
                          </strong>
                        </span>
                        <span>
                          Baru:{" "}
                          <strong className="tnum-strict text-match">
                            +{run.jobsInserted.toLocaleString("id-ID")}
                          </strong>
                        </span>
                        <span>
                          Ubah:{" "}
                          <strong className="tnum-strict text-crimson">
                            {run.jobsUpdated.toLocaleString("id-ID")}
                          </strong>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
