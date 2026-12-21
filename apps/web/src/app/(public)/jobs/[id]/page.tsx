import {
  getJobDetailById,
  getSavedApplicationsByJobIds,
  isValidUuid,
  listSimilarJobs,
} from "@lamarin/db";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Briefcase,
  ExternalLink,
  MapPin,
  ShieldAlert,
  Wallet,
} from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import { JobCopilotSidebarSkeleton } from "@/components/catalog/CatalogSkeletons";
import { CopyJobLinkButton } from "@/components/catalog/CopyJobLinkButton";
import type { SavedBookmarkRef } from "@/components/catalog/JobBookmarkButton";
import { JobCopilotSidebar } from "@/components/catalog/JobCopilotSidebar";
import { MonogramJobCard } from "@/components/catalog/MonogramJobCard";
import { ReportClosedJobButton } from "@/components/catalog/ReportClosedJobButton";
import { buttonVariants } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Monogram } from "@/components/ui/Monogram";
import { PortalBadge } from "@/components/ui/PortalBadge";
import { getAuthSessionContext } from "@/lib/auth";
import { resolvePublicAppOrigin } from "@/lib/auth/client-config";
import {
  CLUSTER_META,
  dedupeDescriptionBlocksWithSummary,
  EMPLOYMENT_TYPE_LABELS,
  formatCatalogSalaryDisplay,
  formatEmploymentExperienceText,
  formatJobDescriptionDisplay,
  formatRelativeAgeId,
  getJobFreshnessInfo,
  getNormalizedJobPortalLinks,
  getPortalDisplayLabel,
  parsePlainTextDescription,
  sanitizeSummaryShortDisplay,
  WORK_MODE_LABELS,
} from "@/lib/catalog/format";
import { safeExternalUrl } from "@/lib/security/url";
import { buildJobPostingJsonLd, buildPublicMetadata, serializeJsonLd } from "@/lib/seo";
import { getCachedUserJobPreferences } from "@/lib/server/request-cache";

export const dynamic = "force-dynamic";

const getPublicJobDetail = cache((jobId: string) => getJobDetailById(jobId, null));

export interface JobDetailPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: JobDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  if (!isValidUuid(id)) {
    return { title: "Lowongan Tidak Ditemukan — Latih Karir" };
  }

  const job = await getPublicJobDetail(id).catch(() => null);
  if (!job) {
    return { title: "Lowongan Tidak Ditemukan — Latih Karir" };
  }

  const portalLabel = getPortalDisplayLabel(job.sourcePortal);
  const metaFallback = `Lowongan ${job.title} di ${job.companyName} dari ${portalLabel}. Cek ringkasan peran, kualifikasi, dan kecocokan CV di Latih Karir.`;
  const pageTitle = `${job.title} — ${job.companyName} | Latih Karir`;
  const pageDescription = sanitizeSummaryShortDisplay(job.summaryShort, metaFallback);
  const canonicalUrl = `/jobs/${id}`;
  return buildPublicMetadata({
    type: "article",
    title: pageTitle,
    description: pageDescription,
    path: canonicalUrl,
  });
}

export default async function JobDetailPage({ params }: JobDetailPageProps) {
  const { id } = await params;
  if (!isValidUuid(id)) {
    notFound();
  }

  const job = await getPublicJobDetail(id);
  if (!job) {
    notFound();
  }

  const [session, similarJobs] = await Promise.all([
    getAuthSessionContext().catch(() => null),
    listSimilarJobs({
      jobId: job.id,
      categoryCluster: job.categoryCluster,
      companyName: job.companyName,
      limit: 6,
    }).catch(() => []),
  ]);

  const emptySimilarSavedMap: Record<string, SavedBookmarkRef> = {};
  const [similarSavedMap, userPrefs] = session?.isVerified
    ? await Promise.all([
        similarJobs.length > 0
          ? getSavedApplicationsByJobIds(
              session.userId,
              similarJobs.map((item) => item.id),
            ).catch(() => emptySimilarSavedMap)
          : Promise.resolve(emptySimilarSavedMap),
        getCachedUserJobPreferences(session.userId).catch(() => null),
      ])
    : [emptySimilarSavedMap, null];

  const preferredSalaryMin = userPrefs?.preferredSalaryMin ?? null;

  const nowMs = Date.now();
  const portalLabel = getPortalDisplayLabel(job.sourcePortal);
  const clusterMeta = CLUSTER_META[job.categoryCluster];
  const workModeLabel = WORK_MODE_LABELS[job.workMode] ?? job.workMode;
  const employmentLabel = EMPLOYMENT_TYPE_LABELS[job.employmentType] ?? job.employmentType;
  const employmentExperienceText = formatEmploymentExperienceText(
    job.employmentType,
    job.experienceLevel,
    "full",
  );
  const { text: salaryText, hasExplicitSalary } = formatCatalogSalaryDisplay(job);
  const effectiveSalaryIdr =
    hasExplicitSalary &&
    preferredSalaryMin !== null &&
    preferredSalaryMin > 0 &&
    (job.salaryCurrency || "IDR").toUpperCase() === "IDR"
      ? (job.salaryMax ?? job.salaryMin)
      : null;
  const salaryAlignment: "meets" | "below" | null =
    effectiveSalaryIdr !== null && preferredSalaryMin !== null
      ? effectiveSalaryIdr >= preferredSalaryMin
        ? "meets"
        : "below"
      : null;
  const updatedAge = formatRelativeAgeId(job.lastSeenAt, nowMs);
  const postedAge = job.postedAt ? formatRelativeAgeId(job.postedAt, nowMs) : null;
  const freshness = getJobFreshnessInfo(job, nowMs);
  const rawLocationDisplay = job.city?.trim() || job.locationRaw?.trim() || "Indonesia";
  const locationDisplay =
    job.workMode === "remote"
      ? rawLocationDisplay.replace(/^remote[\s·,-]*/i, "").trim() || "Indonesia"
      : rawLocationDisplay;
  const portalLinks = getNormalizedJobPortalLinks(job, safeExternalUrl);
  const safeApplyUrl = safeExternalUrl(job.sourceUrl);
  const primaryPortalLink =
    portalLinks[0] ??
    (safeApplyUrl
      ? {
          portal: job.sourcePortal,
          label: portalLabel,
          url: safeApplyUrl,
          isPrimary: true,
        }
      : null);
  const alternatePortalLinks = portalLinks.filter(
    (link) => link.portal !== primaryPortalLink?.portal,
  );
  const allPortalsSummary =
    portalLinks.length > 0 ? portalLinks.map((item) => item.label).join(" · ") : portalLabel;
  const isInternalDirectJob = job.sourcePortal === "manual" || job.sourcePortal === "partner";
  const summaryDisplay = sanitizeSummaryShortDisplay(
    job.summaryShort,
    safeApplyUrl
      ? `Posisi ${job.title} di ${job.companyName} dengan sistem kerja ${workModeLabel.toLowerCase()} (${employmentLabel}) pada bidang ${clusterMeta?.label ?? job.categoryCluster}. Tautan lamaran resmi mengarah langsung ke ${portalLabel}.`
      : `Posisi ${job.title} di ${job.companyName} dengan sistem kerja ${workModeLabel.toLowerCase()} (${employmentLabel}) pada bidang ${clusterMeta?.label ?? job.categoryCluster}.`,
  );
  const rawDescriptionBlocks = parsePlainTextDescription(
    formatJobDescriptionDisplay(job.descriptionRaw),
  );
  const descriptionBlocks = dedupeDescriptionBlocksWithSummary(
    rawDescriptionBlocks,
    summaryDisplay,
  );

  const headerStore = await headers();
  const cspNonce = headerStore.get("x-nonce") ?? undefined;
  const jobPostingJsonLd = serializeJsonLd(buildJobPostingJsonLd(job, resolvePublicAppOrigin()));

  return (
    <div className="bg-canvas-alt">
      <script
        type="application/ld+json"
        nonce={cspNonce}
        // biome-ignore lint/security/noDangerouslySetInnerHtml: serializeJsonLd escapes script-breaking characters
        dangerouslySetInnerHTML={{ __html: jobPostingJsonLd }}
      />
      <section className="mx-auto w-full max-w-[1440px] px-4 pt-5 pb-28 tablet:px-6 desktop:px-10 desktop:pb-12">
        {/* Top Breadcrumb & Portal Origin */}
        <div className="flex flex-col justify-between gap-2 pb-4 tablet:flex-row tablet:items-center">
          <Link
            href="/jobs"
            className="inline-flex min-h-[40px] w-fit items-center gap-1.5 rounded-full text-sm font-bold text-ink-secondary transition-colors hover:text-crimson"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Kembali ke Semua Lowongan</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-ink-muted">
            <span className="h-2 w-2 rounded-full bg-match-bright" aria-hidden="true" />
            <span>
              {portalLinks.length > 1 ? `Sumber (${portalLinks.length} portal)` : "Sumber Asli"}:{" "}
              <strong className="font-bold text-ink">{allPortalsSummary}</strong>
            </span>
            <span aria-hidden="true">&middot;</span>
            <span>Diperbarui {updatedAge}</span>
            {freshness.expiresDateLabel ? (
              <>
                <span aria-hidden="true">&middot;</span>
                <span>Batas {freshness.expiresDateLabel}</span>
              </>
            ) : null}
          </div>
        </div>

        {/* TOP EXECUTIVE JOB BRIEF HERO CARD */}
        <div className="relative overflow-hidden rounded-[24px] border border-hairline bg-surface shadow-[0_20px_46px_rgba(20,20,20,0.06)]">
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox="0 0 1120 260"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
          >
            <g stroke="#C50000" strokeOpacity="0.06" strokeWidth="1" fill="none">
              <line x1="680" y1="260" x2="940" y2="-20" />
              <line x1="840" y1="260" x2="1100" y2="-20" />
              <circle cx="1010" cy="40" r="110" />
            </g>
          </svg>

          <div className="relative z-10 p-5 tablet:px-7 tablet:pt-[26px] tablet:pb-[22px]">
            {job.status === "archived" ? (
              <div className="mb-5 flex items-start gap-2.5 rounded-[14px] border border-accent-gap-border bg-accent-gap-soft px-4 py-3 text-xs font-semibold text-accent-gap">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Lowongan ini telah diarsipkan dari katalog aktif. Periksa status terbarunya di
                  portal resmi sebelum mengirim lamaran.
                </span>
              </div>
            ) : freshness.isExpired ? (
              <div className="mb-5 flex items-start gap-2.5 rounded-[14px] border border-accent-gap-border bg-accent-gap-soft px-4 py-3 text-xs font-semibold text-accent-gap">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Batas waktu lowongan ini berakhir pada{" "}
                  {freshness.expiresDateLabel ?? "tanggal penutupan"}. Periksa status terbarunya di{" "}
                  {portalLabel} sebelum mengirim lamaran.
                </span>
              </div>
            ) : freshness.isStaleUnseen ? (
              <div className="mb-5 flex items-start gap-2.5 rounded-[14px] border border-accent-gap-border bg-accent-gap-soft px-4 py-3 text-xs font-semibold text-accent-gap">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Lowongan ini terakhir terkonfirmasi aktif {updatedAge} di {portalLabel}. Pastikan
                  lowongan masih dibuka saat mengakses portal resmi.
                </span>
              </div>
            ) : null}

            <div className="flex flex-col justify-between gap-5 desktop:flex-row desktop:items-start">
              <div className="flex min-w-0 items-start gap-4">
                <Monogram name={job.companyName} size="lg" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {job.isFeatured ? <Chip variant="crimson">Unggulan</Chip> : null}
                    <PortalBadge
                      portal={job.sourcePortal}
                      label={
                        portalLinks.length > 1
                          ? `${portalLinks.length} Portal · ${clusterMeta?.label ?? job.categoryCluster}`
                          : `${portalLabel} · ${clusterMeta?.label ?? job.categoryCluster}`
                      }
                    />
                    {postedAge ? <Chip variant="neutral">Tayang {postedAge}</Chip> : null}
                  </div>

                  <h1 className="mt-3 text-2xl font-extrabold leading-snug tracking-[-0.025em] text-ink tablet:text-[28px]">
                    {job.title}
                  </h1>

                  <p className="mt-1 text-sm font-bold text-ink-secondary tablet:text-base">
                    {job.companyName}
                    {job.locationRaw?.trim() ? (
                      <span className="font-medium text-ink-muted">
                        {" "}
                        &middot; {job.locationRaw.trim()}
                      </span>
                    ) : null}
                  </p>
                </div>
              </div>

              {/* Hero Action Buttons */}
              <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center desktop:shrink-0">
                {primaryPortalLink ? (
                  <a
                    href={primaryPortalLink.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonVariants({
                      variant: "primary",
                      size: "lg",
                      className: "min-h-[46px] w-full sm:w-auto",
                    })}
                  >
                    <span>Lamar di Portal {primaryPortalLink.label}</span>
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                ) : (
                  <span className="inline-flex min-h-[44px] items-center rounded-full border border-hairline bg-canvas-alt px-4 text-xs font-semibold text-ink-muted">
                    {isInternalDirectJob
                      ? "Lowongan kurasi langsung — ikuti instruksi di deskripsi"
                      : "Tautan portal eksternal tidak tersedia"}
                  </span>
                )}

                <CopyJobLinkButton jobTitle={job.title} companyName={job.companyName} />
              </div>
            </div>

            {alternatePortalLinks.length > 0 ? (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-ink-muted">
                  Lamar di portal lain ({alternatePortalLinks.length}):
                </span>
                {alternatePortalLinks.map((alt) => (
                  <a
                    key={alt.portal}
                    href={alt.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonVariants({
                      variant: "secondary",
                      size: "sm",
                      className: "min-h-[36px] gap-1.5",
                    })}
                  >
                    <span>{alt.label}</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                ))}
              </div>
            ) : null}
          </div>

          {/* 3-Column Flush Hairline Key Facts Strip (.ki-kd-facts) */}
          <div className="relative z-10 grid grid-cols-1 divide-y divide-[#ECEEF2] border-t border-[#ECEEF2] bg-[#FAFAFB] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="flex min-w-0 items-center gap-3 px-5 py-4 tablet:px-6">
              <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[10px] border border-hairline bg-surface text-ink">
                <MapPin className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="mb-0.5 text-[10px] font-extrabold tracking-[0.06em] text-ink-muted uppercase">
                  Lokasi &amp; Sistem Kerja
                </p>
                <p className="text-[13.5px] font-extrabold leading-snug text-ink">
                  {workModeLabel} &middot; {locationDisplay}
                </p>
              </div>
            </div>

            <div className="flex min-w-0 items-center gap-3 px-5 py-4 tablet:px-6">
              <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[10px] border border-hairline bg-surface text-ink">
                <Briefcase className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="mb-0.5 text-[10px] font-extrabold tracking-[0.06em] text-ink-muted uppercase">
                  Tipe &amp; Level Pengalaman
                </p>
                <p className="text-[13.5px] font-extrabold leading-snug text-ink">
                  {employmentExperienceText}
                </p>
              </div>
            </div>

            <div className="flex min-w-0 items-center gap-3 px-5 py-4 tablet:px-6">
              <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[10px] border border-[#FECACA] bg-[#FEF2F2] text-crimson">
                <Wallet className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="mb-0.5 text-[10px] font-extrabold tracking-[0.06em] text-ink-muted uppercase">
                  Estimasi Gaji Bulanan
                </p>
                <p
                  className={
                    hasExplicitSalary
                      ? "truncate text-[13.5px] font-extrabold text-crimson"
                      : "truncate text-[13.5px] font-bold text-ink-muted"
                  }
                >
                  {salaryText}
                </p>
                {salaryAlignment === "meets" ? (
                  <p className="mt-0.5 text-[11px] font-bold text-match">Sesuai target gaji kamu</p>
                ) : salaryAlignment === "below" ? (
                  <p className="mt-0.5 text-[11px] font-semibold text-accent-gap">
                    Di bawah target gaji kamu
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        {/* 2-COLUMN ASYMMETRIC WORKSPACE */}
        <div className="mt-[22px] grid gap-[22px] desktop:grid-cols-[minmax(0,1.22fr)_minmax(340px,0.78fr)] desktop:items-start">
          {/* Left Numbered Executive Job Brief */}
          <article className="min-w-0 rounded-[24px] border border-hairline bg-surface p-5 shadow-[0_14px_34px_rgba(20,20,20,0.04)] tablet:px-7 tablet:py-[26px]">
            {/* 01 Ringkasan Peran */}
            <section>
              <div className="flex items-center gap-2.5">
                <span className="tnum-strict inline-flex h-7 w-7 items-center justify-center rounded-full bg-crimson-soft text-xs font-extrabold text-crimson">
                  01
                </span>
                <h2 className="text-base font-extrabold tracking-tight text-ink">
                  Ringkasan Peran
                </h2>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-ink-secondary">{summaryDisplay}</p>
            </section>

            {/* 02 Keahlian yang Dicari */}
            {job.requiredSkills.length > 0 || job.preferredSkills.length > 0 ? (
              <section className="mt-7 border-t border-hairline pt-6">
                <div className="flex items-center gap-2.5">
                  <span className="tnum-strict inline-flex h-7 w-7 items-center justify-center rounded-full bg-crimson-soft text-xs font-extrabold text-crimson">
                    02
                  </span>
                  <h2 className="text-base font-extrabold tracking-tight text-ink">
                    Keahlian yang Dicari
                  </h2>
                </div>

                {job.requiredSkills.length > 0 ? (
                  <div className="mt-4">
                    <p className="mb-2 text-[11px] font-extrabold tracking-wider text-ink-muted uppercase">
                      Keahlian Utama
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {job.requiredSkills.map((skill) => (
                        <Chip key={skill} variant="crimson">
                          {skill}
                        </Chip>
                      ))}
                    </div>
                  </div>
                ) : null}

                {job.preferredSkills.length > 0 ? (
                  <div className="mt-4">
                    <p className="mb-2 text-[11px] font-extrabold tracking-wider text-ink-muted uppercase">
                      Nilai Tambah
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {job.preferredSkills.map((skill) => (
                        <Chip key={skill} variant="neutral">
                          {skill}
                        </Chip>
                      ))}
                    </div>
                  </div>
                ) : null}
              </section>
            ) : null}

            {/* 03 Kualifikasi & Deskripsi Asli */}
            <section className="mt-7 border-t border-hairline pt-6">
              <div className="flex items-center gap-2.5">
                <span className="tnum-strict inline-flex h-7 w-7 items-center justify-center rounded-full bg-crimson-soft text-xs font-extrabold text-crimson">
                  {job.requiredSkills.length > 0 || job.preferredSkills.length > 0 ? "03" : "02"}
                </span>
                <h2 className="text-base font-extrabold tracking-tight text-ink">
                  Kualifikasi &amp; Deskripsi Asli dari {portalLabel}
                </h2>
              </div>

              {descriptionBlocks.length > 0 ? (
                <div className="mt-4 max-w-[76ch] space-y-3 text-sm leading-relaxed text-ink-secondary">
                  {descriptionBlocks.map((block) => {
                    if (block.type === "list") {
                      return (
                        <ul key={block.id} className="list-disc space-y-1.5 pl-5">
                          {block.items.map((item) => (
                            <li key={item.id}>{item.text}</li>
                          ))}
                        </ul>
                      );
                    }

                    return <p key={block.id}>{block.text}</p>;
                  })}
                </div>
              ) : (
                <p className="mt-3 text-sm text-ink-muted">
                  Deskripsi rinci tersedia langsung di halaman portal resmi {portalLabel}.
                </p>
              )}
            </section>

            {/* Inline Report Closed Job */}
            <div className="mt-6 border-t border-hairline pt-4">
              <ReportClosedJobButton jobId={job.id} initialArchived={job.status === "archived"} />
            </div>

            {/* Anti-Scam Safety Notice */}
            <aside
              aria-label="Peringatan keamanan pelamar"
              className="mt-6 flex items-start gap-3 rounded-[16px] border border-accent-gap-border bg-accent-gap-soft p-4 text-xs leading-relaxed text-accent-gap"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-extrabold">Waspada Penipuan Rekrutmen</p>
                <p className="mt-0.5">
                  Latih Karir dan perusahaan resmi tidak pernah memungut biaya pendaftaran,
                  akomodasi, transportasi, atau transfer uang selama proses seleksi kerja.
                </p>
              </div>
            </aside>
          </article>

          {/* Right Sticky Obsidian 3-Tab Copilot Sidebar */}
          <aside
            id="copilot-actions"
            className="scroll-mt-24 space-y-4 desktop:sticky desktop:top-24"
          >
            <Suspense fallback={<JobCopilotSidebarSkeleton />}>
              <JobCopilotSidebar job={job} />
            </Suspense>
          </aside>
        </div>

        {/* Similar Jobs Section */}
        {similarJobs.length > 0 ? (
          <section className="mt-12 border-t border-hairline pt-8">
            <div className="mb-5 flex flex-col justify-between gap-2 tablet:flex-row tablet:items-end">
              <div>
                <span className="text-[11px] font-extrabold tracking-[0.12em] text-crimson uppercase">
                  REKOMENDASI TERKAIT
                </span>
                <h2 className="mt-1 text-xl font-extrabold tracking-tight text-ink">
                  Loker Serupa di {clusterMeta?.label ?? job.categoryCluster}
                </h2>
                <p className="mt-0.5 text-sm text-ink-secondary">
                  Peluang aktif lain dalam bidang yang sama untuk membandingkan kualifikasi.
                </p>
              </div>
              <Link
                href={`/jobs?cluster=${job.categoryCluster}`}
                className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-extrabold text-crimson hover:text-crimson-dark"
              >
                <span>Lihat Semua Loker {clusterMeta?.label ?? "Terkait"}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:grid-cols-3">
              {similarJobs.map((simJob) => (
                <MonogramJobCard
                  key={simJob.id}
                  job={simJob}
                  nowMs={nowMs}
                  savedApplication={similarSavedMap[simJob.id] ?? null}
                  canBookmark={Boolean(session?.isVerified)}
                  bookmarkLoginHref={!session ? `/login?next=/jobs/${simJob.id}` : "/verify-email"}
                  preferredSalaryMin={preferredSalaryMin}
                />
              ))}
            </div>
          </section>
        ) : null}
      </section>

      {/* Mobile Sticky Bottom Conversion Dock (Replaces Global Bottom Dock on Job Detail) */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-surface/95 px-4 py-3 shadow-elevated backdrop-blur-md desktop:hidden">
        <div className="mx-auto flex max-w-[640px] items-center gap-2.5">
          <a
            href="#copilot-actions"
            className={buttonVariants({
              variant: "dark",
              size: "md",
              className: "min-h-[46px] shrink-0 px-4",
            })}
          >
            <Bookmark className="h-4 w-4" aria-hidden="true" />
            <span>AI Copilot</span>
          </a>
          {primaryPortalLink ? (
            <a
              href={primaryPortalLink.url}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({
                variant: "primary",
                size: "md",
                className: "min-h-[46px] flex-1",
              })}
            >
              <span>Lamar di {primaryPortalLink.label}</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          ) : (
            <Link
              href="/jobs"
              className={buttonVariants({
                variant: "primary",
                size: "md",
                className: "min-h-[46px] flex-1",
              })}
            >
              <span>Lihat Loker Serupa</span>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
