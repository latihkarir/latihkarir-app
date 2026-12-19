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
  const portalLinks = getNormalizedJobPortalLinks(job, safeExternalUrl);
  const safeUrl = portalLinks[0]?.url ?? safeExternalUrl(job.sourceUrl);
  const extraPortalCount = Math.max(0, portalLinks.length - 1);
  const matchScore = job.matchSummary ? Math.round(job.matchSummary.overallScore) : null;

  return (
    <article
      className={cn(
        "group flex h-full min-w-0 flex-col justify-between rounded-[18px] border border-hairline bg-surface p-4 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-crimson-border hover:shadow-elevated sm:p-5",
        className,
      )}
    >
      <div className="min-w-0">
        {/* Line 1: Monogram + Portal/Age/Featured/Company + Match Badge & Quick Bookmark */}
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <Monogram name={job.companyName} size="md" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-medium text-ink-muted">
                <PortalBadge
                  portal={job.sourcePortal}
                  label={portalLabel}
                  size="xs"
                  className="border-hairline bg-canvas-alt px-2 py-0 text-[11px] leading-4 text-ink-secondary"
                />
                <span className="truncate">&middot; {relativeAge}</span>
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
                  <Chip
                    variant="amber"
                    title={
                      freshness.expiresDateLabel
                        ? `Batas lamaran ${freshness.expiresDateLabel}`
                        : undefined
                    }
                    className="px-2 py-0 text-[11px] leading-4"
                  >
                    {freshness.daysUntilExpiry <= 1
                      ? "Tutup segera"
                      : `Tutup ${freshness.daysUntilExpiry} hr lagi`}
                  </Chip>
                ) : freshness.isStaleUnseen ? (
                  <span
                    title={`Terakhir terkonfirmasi ${formatRelativeAgeId(job.lastSeenAt, nowMs)} di ${portalLabel}`}
                    className="text-[11px] font-semibold text-accent-gap"
                  >
                    &middot; Cek status portal
                  </span>
                ) : null}
              </div>
              <p
                title={job.companyName}
                className="mt-1 line-clamp-2 text-[12.5px] font-bold text-ink-secondary"
              >
                {job.companyName}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {matchScore !== null ? (
              <div
                className={cn(
                  "inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold",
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

        {/* Line 2: 2-line clamped Title */}
        <h3 className="mt-2.5 min-w-0">
          <Link
            href={`/jobs/${job.id}`}
            prefetch={false}
            title={job.title}
            className="flex min-h-[44px] items-center rounded text-[15.5px] font-extrabold leading-snug tracking-[-0.015em] text-ink transition-colors group-hover:text-crimson focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson"
          >
            <span className="line-clamp-2">{job.title}</span>
          </Link>
        </h3>

        {/* Line 3: Icon-led Quick-Scan Metadata */}
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12.5px] text-ink-secondary">
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-crimson" aria-hidden="true" />
            <span className="truncate">{locationFact}</span>
          </span>

          <span className="inline-flex min-w-0 items-center gap-1.5">
            <Briefcase className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
            <span className="truncate">{employmentExperienceText}</span>
          </span>

          <span
            className={cn(
              "inline-flex min-w-0 items-center gap-1.5",
              hasExplicitSalary ? "font-bold text-ink" : "font-medium text-ink-muted",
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

        {/* Line 4: Skill Pills (max 2) */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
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

      {/* Line 5: Clean Footer Row */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-3.5">
        <span
          className={cn(
            "min-w-0 truncate text-xs",
            job.matchSummary ? "font-bold text-match" : "font-semibold text-ink-muted",
          )}
        >
          {job.matchSummary
            ? "Cocok dengan profilmu"
            : job.requiredSkills.length > 0
              ? clusterLabel
              : "Detail kualifikasi"}
        </span>

        <div className="flex shrink-0 items-center gap-1.5">
          <Link
            href={`/jobs/${job.id}`}
            prefetch={false}
            className={buttonVariants({
              variant: "secondary",
              size: "sm",
              className: "min-h-[38px] px-3 text-xs",
            })}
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
                className: "min-h-[38px] px-3 text-xs",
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
                className: "min-h-[38px] px-3 text-xs",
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
