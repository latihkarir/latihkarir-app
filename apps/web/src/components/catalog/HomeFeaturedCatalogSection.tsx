import { getSavedApplicationsByJobIds, listActiveJobs } from "@lamarin/db";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/Button";
import { SmartScrollRail } from "@/components/ui/SmartScrollRail";
import { getAuthSessionContext } from "@/lib/auth";
import {
  CATEGORY_CLUSTERS,
  CLUSTER_META,
  PORTAL_COUNT,
  selectDiverseHomeJobs,
} from "@/lib/catalog/format";
import { getCachedCatalogFacets, getCachedHomePreviewJobs } from "@/lib/catalog/query";
import { getCachedActiveCvRefForUser } from "@/lib/server/request-cache";
import type { SavedBookmarkRef } from "./JobBookmarkButton";
import { MonogramJobCard } from "./MonogramJobCard";

export async function HomeFeaturedCatalogSection() {
  const session = await getAuthSessionContext().catch(() => null);
  const activeCvRef = session?.isVerified
    ? await getCachedActiveCvRefForUser(session.userId).catch(() => null)
    : null;
  const activeCvId = activeCvRef?.id ?? null;

  const [jobsResult, facetsResult] = await Promise.allSettled([
    activeCvId && session?.isVerified
      ? listActiveJobs({
          limit: 24,
          sort: "featured_recent",
          diversifyCompanies: true,
          activeCvId,
          activeCvUserId: session.userId,
        })
      : getCachedHomePreviewJobs(),
    getCachedCatalogFacets(),
  ]);

  const rawPreviewJobs = jobsResult.status === "fulfilled" ? jobsResult.value.items : [];
  const previewJobs = selectDiverseHomeJobs(rawPreviewJobs, 6);
  const facets = facetsResult.status === "fulfilled" ? facetsResult.value : null;
  const totalActive = facets?.totalActive ?? previewJobs.length;

  const emptySavedMap: Record<string, SavedBookmarkRef> = {};
  const savedJobMap: Record<string, SavedBookmarkRef> =
    session?.isVerified && previewJobs.length > 0
      ? await getSavedApplicationsByJobIds(
          session.userId,
          previewJobs.map((job) => job.id),
        ).catch(() => emptySavedMap)
      : emptySavedMap;

  const nowMs = Date.now();

  return (
    <div className="space-y-6">
      {/* Cluster Quick Links inside SmartScrollRail */}
      <SmartScrollRail surface="canvas-alt" ariaLabel="Filter Bidang Karier">
        <Link
          href="/jobs"
          prefetch={false}
          className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-crimson bg-crimson px-4 text-xs font-extrabold text-white shadow-crimson transition-colors hover:bg-crimson-bright"
        >
          <span>Semua Bidang</span>
          <span className="tnum-strict rounded-full bg-white/20 px-1.5 py-0.5 text-[11px]">
            {totalActive}
          </span>
        </Link>

        {CATEGORY_CLUSTERS.map((cluster) => {
          const count = facets?.clusters[cluster] ?? 0;
          return (
            <Link
              key={cluster}
              href={`/jobs?cluster=${cluster}`}
              prefetch={false}
              className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-hairline bg-surface px-4 text-xs font-bold text-ink-secondary transition-colors hover:border-crimson-border hover:bg-crimson-soft hover:text-crimson"
            >
              <span>{CLUSTER_META[cluster].label}</span>
              <span className="tnum-strict rounded-full bg-canvas px-1.5 py-0.5 text-[11px] text-ink-muted">
                {count}
              </span>
            </Link>
          );
        })}
      </SmartScrollRail>

      {/* Curated Preview Grid */}
      {previewJobs.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:grid-cols-3">
          {previewJobs.map((job) => (
            <MonogramJobCard
              key={job.id}
              job={job}
              nowMs={nowMs}
              savedApplication={savedJobMap[job.id] ?? null}
              canBookmark={Boolean(session?.isVerified)}
              bookmarkLoginHref={!session ? `/login?next=/jobs/${job.id}` : "/verify-email"}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-[20px] border border-hairline bg-surface p-8 text-center text-sm text-ink-secondary shadow-card">
          Katalog lowongan sedang diperbarui. Buka halaman katalog untuk melihat hasil terbaru.
        </div>
      )}

      {/* Footer CTA Band */}
      <div className="flex flex-col items-start justify-between gap-4 rounded-[20px] border border-hairline bg-surface p-5 shadow-card tablet:flex-row tablet:items-center tablet:px-6">
        <div>
          <p className="text-sm font-extrabold text-ink">
            Ingin menyaring berdasarkan tipe kontrak, sistem kerja, kota, atau gaji?
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary">
            Buka katalog lengkap untuk memfilter{" "}
            <span className="tnum-strict font-bold text-ink">{totalActive}</span> lowongan aktif
            dari {PORTAL_COUNT} portal karier Indonesia.
          </p>
        </div>

        <Link
          href="/jobs"
          className={buttonVariants({
            variant: "dark",
            size: "md",
            className: "min-h-[44px] w-full shrink-0 tablet:w-auto",
          })}
        >
          <span>Jelajahi Semua Lowongan</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
