import type { MetadataRoute } from "next";
import { resolvePublicAppOrigin } from "@/lib/auth/client-config";
import { getCachedPublicCatalogJobs } from "@/lib/catalog/query";

export const dynamic = "force-dynamic";

const SITEMAP_PAGE_SIZE = 40;
const MAX_SITEMAP_PAGES = 25;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = resolvePublicAppOrigin();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, changeFrequency: "hourly", priority: 1.0 },
    { url: `${baseUrl}/jobs`, changeFrequency: "hourly", priority: 0.9 },
    { url: `${baseUrl}/pricing`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/how-it-works`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${baseUrl}/interview`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${baseUrl}/partner`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/team`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/feedback`, changeFrequency: "monthly", priority: 0.4 },
  ];

  const jobEntries: MetadataRoute.Sitemap = [];
  let cursor: string | null = null;
  let latestJobDate: Date | null = null;

  try {
    for (let pageIndex = 0; pageIndex < MAX_SITEMAP_PAGES; pageIndex += 1) {
      const page = await getCachedPublicCatalogJobs({
        limit: SITEMAP_PAGE_SIZE,
        sort: "newest",
        diversifyCompanies: false,
        ...(cursor ? { cursor } : {}),
      });

      for (const job of page.items) {
        const lastModified = job.lastSeenAt ? new Date(job.lastSeenAt) : null;
        if (lastModified && !Number.isNaN(lastModified.getTime())) {
          if (!latestJobDate || lastModified > latestJobDate) {
            latestJobDate = lastModified;
          }
          jobEntries.push({
            url: `${baseUrl}/jobs/${job.id}`,
            lastModified,
            changeFrequency: "daily",
            priority: 0.8,
          });
        } else {
          jobEntries.push({
            url: `${baseUrl}/jobs/${job.id}`,
            changeFrequency: "daily",
            priority: 0.8,
          });
        }
      }

      if (!page.hasNextPage || !page.nextCursor) {
        break;
      }
      cursor = page.nextCursor;
    }

    const resolvedLatestDate = latestJobDate;
    const routesWithLatest: MetadataRoute.Sitemap = resolvedLatestDate
      ? staticRoutes.map((entry) =>
          entry.url === `${baseUrl}/` || entry.url === `${baseUrl}/jobs`
            ? { ...entry, lastModified: resolvedLatestDate }
            : entry,
        )
      : staticRoutes;

    return [...routesWithLatest, ...jobEntries];
  } catch {
    return jobEntries.length > 0 ? [...staticRoutes, ...jobEntries] : staticRoutes;
  }
}
