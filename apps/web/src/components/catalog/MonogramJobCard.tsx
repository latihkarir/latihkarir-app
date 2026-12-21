import { Briefcase, MapPin, Wallet } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { cn } from "@/components/ui/cn";
import { Monogram } from "@/components/ui/Monogram";
import { PortalBadge } from "@/components/ui/PortalBadge";
import {
  type CatalogJobCardItem,
  CLUSTER_META,
  formatCatalogSalaryDisplay,
  formatEmploymentExperienceText,
  formatRelativeAgeId,
  getJobFreshnessInfo,
  getNormalizedJobPortalLinks,
  getPortalDisplayLabel,
  WORK_MODE_LABELS,
} from "@/lib/catalog/format";
import { safeExternalUrl } from "@/lib/security/url";
import { JobBookmarkButton, type SavedBookmarkRef } from "./JobBookmarkButton";

export interface MonogramJobCardProps {
  job: CatalogJobCardItem;
  nowMs?: number;
  className?: string;
  savedApplication?: SavedBookmarkRef | null;
  canBookmark?: boolean;
  bookmarkLoginHref?: string;
  showBookmark?: boolean;
  preferredSalaryMin?: number | null;
  onSavedChange?: (jobId: string, next: SavedBookmarkRef | null) => void;
}

interface CardSkillBadge {
  label: string;
  variant: "neutral" | "match" | "amber";
}

const MAX_SKILL_PILLS = 2;

function formatMissingSkillLabel(skill: string): string {
  return /^perlu\s*:/i.test(skill) ? skill : `Perlu: ${skill}`;
}

export function buildSkillBadges(job: CatalogJobCardItem): CardSkillBadge[] {
  const seen = new Set<string>();
  const badges: CardSkillBadge[] = [];

  const pushBadge = (
    rawLabel: string,
    variant: CardSkillBadge["variant"],
    formatLabel?: (clean: string) => string,
  ): boolean => {
    if (badges.length >= MAX_SKILL_PILLS) {
      return false;
    }
    const clean = rawLabel.trim();
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) {
      return false;
    }
    seen.add(key);
    badges.push({
      label: formatLabel ? formatLabel(clean) : clean,
      variant,
    });
    return true;
  };

  if (job.matchSummary) {
    const { matchedSkills, missingSkills } = job.matchSummary;

    if (matchedSkills.length > 0 && missingSkills.length > 0) {
      for (const label of matchedSkills) {
        if (pushBadge(label, "match")) {
          break;
        }
      }
      for (const label of missingSkills) {
        if (pushBadge(label, "amber", formatMissingSkillLabel)) {
          break;
        }
      }
    }

    for (const label of matchedSkills) {
      if (badges.length >= MAX_SKILL_PILLS) {
        break;
      }
      pushBadge(label, "match");
    }

    for (const label of missingSkills) {
      if (badges.length >= MAX_SKILL_PILLS) {
        break;
      }
      pushBadge(label, "amber", formatMissingSkillLabel);
    }

    if (badges.length > 0) {
      return badges;
    }
  }

  for (const label of job.requiredSkills) {
    if (badges.length >= MAX_SKILL_PILLS) {
      break;
    }
    pushBadge(label, "neutral");
  }

  if (badges.length > 0) {
    return badges;
  }

  const clusterLabel = CLUSTER_META[job.categoryCluster]?.label ?? "Karier Umum";
  return [{ label: clusterLabel, variant: "neutral" }];
}

export function MonogramJobCard({
  job,
  nowMs,
  className,
  savedApplication = null,
  canBookmark = false,
  bookmarkLoginHref,
  showBookmark = true,
  preferredSalaryMin = null,
  onSavedChange,
}: MonogramJobCardProps) {
  const portalLabel = getPortalDisplayLabel(job.sourcePortal);
  const relativeAge = formatRelativeAgeId(job.postedAt ?? job.lastSeenAt, nowMs);
  const freshness = getJobFreshnessInfo(job, nowMs);
  const workModeLabel = WORK_MODE_LABELS[job.workMode] ?? job.workMode;
  const employmentExperienceText = formatEmploymentExperienceText(
    job.employmentType,
    job.experienceLevel,
    "short",
  );
  const clusterLabel = CLUSTER_META[job.categoryCluster]?.label ?? "Karier Digital";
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
  const cityText = job.city?.trim();
  const locationFact = cityText ? `${workModeLabel} · ${cityText}` : workModeLabel;
  const skillBadges = buildSkillBadges(job);
  const hasDuplicateClusterBadge =
    skillBadges.length === 1 && skillBadges[0]?.label === clusterLabel;
  const portalLinks = getNormalizedJobPortalLinks(job, safeExternalUrl);
  const safeUrl = portalLinks[0]?.url ?? safeExternalUrl(job.sourceUrl);
  const extraPortalCount = Math.max(0, portalLinks.length - 1);
  const matchScore = job.matchSummary ? Math.round(job.matchSummary.overallScore) : null;

  return (
    <article
      className={cn(
        "group flex h-full min-w-0 flex-col justify-between rounded-[18px] border border-[#E6E4DC] bg-surface px-5 pt-5 pb-0 shadow-[0_2px_8px_rgba(20,20,20,0.025)] transition-all duration-200 hover:-translate-y-[3px] hover:border-[#D2CFC5] hover:shadow-[0_18px_34px_rgba(20,20,20,0.075)] sm:px-[22px]",
        className,
      )}
    >
      <div className="min-w-0">
        {/* Top Meta Hairline (.ki-card-top) */}
        <div className="mb-3.5 flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[11.5px] font-semibold text-[#6E6E75]">
            <PortalBadge
              portal={job.sourcePortal}
              label={portalLabel}
              size="xs"
              className="border-[#E6E4DC] bg-[#FAF9F4] px-2 py-0 text-[11px] leading-4 font-extrabold text-ink"
            />
            <span aria-hidden="true" className="text-[#C2BFB6]">
              &middot;
            </span>
            <span className="truncate">{relativeAge}</span>
            {extraPortalCount > 0 ? (
              <Chip
                variant="crimson"
                title={`Tersedia di ${portalLinks.map((item) => item.label).join(", ")}`}
                className="px-2 py-0 text-[11px] leading-4"
              >
                +{extraPortalCount} portal
              </Chip>
            ) : null}
            {job.isFeatured ? (
              <Chip variant="amber" className="px-2 py-0 text-[11px] leading-4">
                Unggulan
              </Chip>
            ) : null}
            {freshness.isExpiringSoon && freshness.daysUntilExpiry !== null ? (
              <span
                title={
                  freshness.expiresDateLabel
                    ? `Batas lamaran ${freshness.expiresDateLabel}`
                    : undefined
                }
                className="inline-flex items-center gap-1.5 text-[11px] font-bold whitespace-nowrap text-crimson"
              >
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-crimson-bright shadow-[0_0_0_3px_rgba(231,0,0,0.16)]"
                />
                <span>
                  {freshness.daysUntilExpiry <= 1
                    ? "Tutup segera"
                    : `Tutup ${freshness.daysUntilExpiry} hr lagi`}
                </span>
              </span>
            ) : freshness.isStaleUnseen ? (
              <span
                title={`Terakhir terkonfirmasi ${formatRelativeAgeId(job.lastSeenAt, nowMs)} di ${portalLabel}`}
                className="text-[11px] font-semibold text-accent-gap"
              >
                &middot; Cek status portal
              </span>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {matchScore !== null ? (
              <div
                className={cn(
                  "inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11.5px] font-bold",
                  matchScore >= 70
                    ? "border-match-border bg-match-soft text-match"
                    : "border-accent-gap-border bg-accent-gap-soft text-accent-gap",
                )}
              >
                <span className="tnum-strict font-extrabold">{matchScore}%</span>
                <span>Cocok</span>
              </div>
            ) : null}

            {showBookmark ? (
              <JobBookmarkButton
                jobId={job.id}
                initialSaved={savedApplication}
                canBookmark={canBookmark}
                loginHref={bookmarkLoginHref}
                onSavedChange={onSavedChange}
              />
            ) : null}
          </div>
        </div>

        {/* Disciplined Monogram Tile & Bold Typography Lockup (.ki-card-head) */}
        <div className="mb-3.5 flex items-start gap-[13px]">
          <Monogram name={job.companyName} size="md" />
          <div className="min-w-0 flex-1">
            <h3 className="min-w-0">
              <Link
                href={`/jobs/${job.id}`}
                prefetch={false}
                title={job.title}
                className="block rounded text-[16.5px] leading-[1.28] font-extrabold tracking-[-0.025em] text-ink transition-colors group-hover:text-crimson focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson"
              >
                <span className="line-clamp-2">{job.title}</span>
              </Link>
            </h3>
            <p
              title={job.companyName}
              className="mt-1 line-clamp-1 text-[13px] font-semibold text-[#525259]"
            >
              {job.companyName}
            </p>
          </div>
        </div>

        {/* Clean Unboxed Spec Strip (.ki-card-specs) */}
        <div className="mb-3 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 border-y border-[#F0EEE7] py-2.5 text-[12px] font-semibold text-[#4A4A50]">
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <MapPin className="h-[13px] w-[13px] shrink-0 text-[#8A8A92]" aria-hidden="true" />
            <span className="truncate">{locationFact}</span>
          </span>

          <span className="inline-flex min-w-0 items-center gap-1.5">
            <Briefcase className="h-[13px] w-[13px] shrink-0 text-[#8A8A92]" aria-hidden="true" />
            <span className="truncate">{employmentExperienceText}</span>
          </span>

          {!hasDuplicateClusterBadge ? (
            <span className="inline-flex min-w-0 items-center gap-1.5 text-[#6E6E75]">
              <span className="truncate">{clusterLabel}</span>
            </span>
          ) : null}
        </div>

        {/* Skill Pills (max 2) */}
        <div className="flex flex-wrap items-center gap-1.5">
          {skillBadges.map((badge) => (
            <Chip
              key={`${badge.variant}-${badge.label}`}
              variant={badge.variant}
              title={badge.label}
              className="max-w-[152px] truncate text-[11.5px]"
            >
              <span className="truncate">{badge.label}</span>
            </Chip>
          ))}
        </div>
      </div>

      {/* Anchored Compensation & Detail Footer (.ki-card-foot) */}
      <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-[#ECEAE2] pt-3.5 pb-[18px]">
        <div className="min-w-[155px] flex-1">
          <span className="mb-0.5 block text-[10px] font-bold tracking-[0.06em] text-ink-muted uppercase">
            {job.matchSummary ? "Kecocokan & Estimasi Gaji" : "Estimasi Gaji"}
          </span>
          <span
            className={cn(
              "inline-flex max-w-full items-center gap-1.5 truncate text-[14.5px] font-extrabold tracking-[-0.015em]",
              hasExplicitSalary ? "text-crimson" : "text-ink-secondary",
            )}
          >
            <Wallet
              className={cn(
                "h-3.5 w-3.5 shrink-0",
                hasExplicitSalary ? "text-crimson" : "text-ink-muted",
              )}
              aria-hidden="true"
            />
            <span className="truncate">
              {salaryText}
              {salaryAlignment === "meets" ? (
                <span className="font-bold text-match"> &middot; Sesuai target</span>
              ) : salaryAlignment === "below" ? (
                <span className="font-semibold text-accent-gap"> &middot; Di bawah target</span>
              ) : null}
            </span>
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <Link
            href={`/jobs/${job.id}`}
            prefetch={false}
            className="inline-flex min-h-[36px] items-center justify-center rounded-[10px] border border-[#E5E3DC] bg-[#FAF9F4] px-3 py-1.5 text-[12.5px] font-bold text-ink transition-colors group-hover:border-obsidian group-hover:bg-obsidian group-hover:text-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson"
          >
            Cek Detail
          </Link>

          {safeUrl ? (
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({
                variant: "soft",
                size: "sm",
                className: "min-h-[36px] rounded-[10px] px-3 text-[12.5px]",
              })}
            >
              Lamar &#8599;
            </a>
          ) : (
            <Link
              href={`/jobs/${job.id}`}
              prefetch={false}
              className={buttonVariants({
                variant: "soft",
                size: "sm",
                className: "min-h-[36px] rounded-[10px] px-3 text-[12.5px]",
              })}
            >
              Lihat Info
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
