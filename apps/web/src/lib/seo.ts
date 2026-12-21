import type { EmploymentType, JobDetailDto } from "@lamarin/db";
import type { Metadata } from "next";
import {
  formatJobDescriptionDisplay,
  getPortalDisplayLabel,
  PORTAL_COUNT,
} from "@/lib/catalog/format";
import { safeExternalUrl } from "@/lib/security/url";

export const SITE_NAME = "Latih Karir";
export const SITE_ALTERNATE_NAMES = ["latihkarir", "latihkarir.id"] as const;
export const SITE_DESCRIPTION = `Temukan lowongan kerja resmi terkurasi lintas jenjang dari ${PORTAL_COUNT} portal karier Indonesia, lengkap dengan AI CV Review, AI CV Builder ATS, dan pelacak lamaran pribadi.`;

export const DEFAULT_OG_IMAGE = {
  url: "/brand/lk-png/latihkarir-share-card-hd-1200.png",
  width: 1200,
  height: 630,
  alt: "Latih Karir — Agregator Lowongan Kerja & AI CV Review Indonesia",
} as const;

export interface BuildPublicMetadataInput {
  title: string;
  description: string;
  path: string;
  ogTitle?: string;
  ogDescription?: string;
  twitterTitle?: string;
  twitterDescription?: string;
  type?: "website" | "article";
  robots?: Metadata["robots"];
}

/**
 * Builds complete Next.js page metadata while preserving site-wide OpenGraph and Twitter fields
 * (Next.js App Router shallowly replaces `openGraph` and `twitter` objects defined in root layout).
 */
export function buildPublicMetadata(input: BuildPublicMetadataInput): Metadata {
  const ogTitle = input.ogTitle ?? input.title;
  const ogDescription = input.ogDescription ?? input.description;
  const twitterTitle = input.twitterTitle ?? ogTitle;
  const twitterDescription = input.twitterDescription ?? ogDescription;

  return {
    title: input.title,
    description: input.description,
    alternates: { canonical: input.path },
    ...(input.robots ? { robots: input.robots } : {}),
    openGraph: {
      type: input.type ?? "website",
      locale: "id_ID",
      siteName: SITE_NAME,
      title: ogTitle,
      description: ogDescription,
      url: input.path,
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: twitterTitle,
      description: twitterDescription,
      images: [DEFAULT_OG_IMAGE.url],
    },
  };
}

/**
 * Safely serializes JSON-LD so untrusted strings can never close a `<script>` tag or inject HTML.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replaceAll("<", "\\u003c")
    .replaceAll(">", "\\u003e")
    .replaceAll("&", "\\u0026")
    .replaceAll("\u2028", "\\u2028")
    .replaceAll("\u2029", "\\u2029");
}

function normalizeOrigin(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, "");
}

export function buildWebsiteJsonLd(baseUrl: string): Record<string, unknown> {
  const origin = normalizeOrigin(baseUrl);
  const organizationId = `${origin}/#organization`;
  const websiteId = `${origin}/#website`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": organizationId,
        name: SITE_NAME,
        alternateName: [...SITE_ALTERNATE_NAMES],
        url: origin,
        logo: `${origin}/icon-512.png`,
        description: SITE_DESCRIPTION,
      },
      {
        "@type": "WebSite",
        "@id": websiteId,
        name: SITE_NAME,
        alternateName: [...SITE_ALTERNATE_NAMES],
        url: origin,
        inLanguage: "id-ID",
        publisher: {
          "@id": organizationId,
        },
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${origin}/jobs?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };
}

const SCHEMA_EMPLOYMENT_TYPE: Record<EmploymentType, string> = {
  full_time: "FULL_TIME",
  part_time: "PART_TIME",
  contract: "CONTRACTOR",
  internship: "INTERN",
  freelance: "CONTRACTOR",
};

function toIsoDate(value: Date | string | null | undefined): string | null {
  if (!value) {
    return null;
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function buildSalaryQuantitativeValue(
  salaryMin: number | null,
  salaryMax: number | null,
): Record<string, unknown> | null {
  const validMin = typeof salaryMin === "number" && Number.isFinite(salaryMin) && salaryMin > 0;
  const validMax = typeof salaryMax === "number" && Number.isFinite(salaryMax) && salaryMax > 0;

  if (!validMin && !validMax) {
    return null;
  }

  if (validMin && validMax) {
    if (salaryMin === salaryMax) {
      return { "@type": "QuantitativeValue", value: salaryMin, unitText: "MONTH" };
    }
    return {
      "@type": "QuantitativeValue",
      minValue: Math.min(salaryMin, salaryMax),
      maxValue: Math.max(salaryMin, salaryMax),
      unitText: "MONTH",
    };
  }

  return {
    "@type": "QuantitativeValue",
    ...(validMin ? { minValue: salaryMin } : {}),
    ...(validMax ? { maxValue: salaryMax } : {}),
    unitText: "MONTH",
  };
}

export type JobPostingJsonLdInput = Pick<
  JobDetailDto,
  | "id"
  | "sourcePortal"
  | "externalId"
  | "title"
  | "companyName"
  | "companyLogoUrl"
  | "city"
  | "locationRaw"
  | "workMode"
  | "employmentType"
  | "salaryMin"
  | "salaryMax"
  | "salaryCurrency"
  | "descriptionRaw"
  | "summaryShort"
  | "postedAt"
  | "expiresAt"
  | "createdAt"
>;

export function buildJobPostingJsonLd(
  job: JobPostingJsonLdInput,
  baseUrl: string,
): Record<string, unknown> {
  const origin = normalizeOrigin(baseUrl);
  const portalLabel = getPortalDisplayLabel(job.sourcePortal);
  const formattedDescription = formatJobDescriptionDisplay(job.descriptionRaw).trim();
  const description =
    formattedDescription ||
    job.summaryShort?.trim() ||
    `Lowongan ${job.title} di ${job.companyName} dari ${portalLabel}.`;
  const datePosted = toIsoDate(job.postedAt) ?? toIsoDate(job.createdAt);
  const validThrough = toIsoDate(job.expiresAt);
  const companyLogo = safeExternalUrl(job.companyLogoUrl);
  const salaryValue = buildSalaryQuantitativeValue(job.salaryMin, job.salaryMax);
  const isDirectApply = job.sourcePortal === "manual" || job.sourcePortal === "partner";
  const locality = job.city?.trim() || job.locationRaw?.trim() || "Indonesia";

  const hiringOrganization: Record<string, unknown> = {
    "@type": "Organization",
    name: job.companyName,
    ...(companyLogo ? { logo: companyLogo } : {}),
  };

  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description,
    url: `${origin}/jobs/${job.id}`,
    identifier: {
      "@type": "PropertyValue",
      name: portalLabel,
      value: job.externalId,
    },
    ...(datePosted ? { datePosted } : {}),
    ...(validThrough ? { validThrough } : {}),
    employmentType: SCHEMA_EMPLOYMENT_TYPE[job.employmentType] ?? "FULL_TIME",
    hiringOrganization,
    directApply: isDirectApply,
    ...(job.workMode === "remote"
      ? {
          jobLocationType: "TELECOMMUTE",
          applicantLocationRequirements: {
            "@type": "Country",
            name: "ID",
          },
        }
      : {
          jobLocation: {
            "@type": "Place",
            address: {
              "@type": "PostalAddress",
              addressLocality: locality,
              addressCountry: "ID",
            },
          },
        }),
    ...(salaryValue
      ? {
          baseSalary: {
            "@type": "MonetaryAmount",
            currency: (job.salaryCurrency || "IDR").toUpperCase(),
            value: salaryValue,
          },
        }
      : {}),
  };
}
