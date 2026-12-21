import type { MetadataRoute } from "next";
import { resolvePublicAppOrigin } from "@/lib/auth/client-config";
import { getCachedPublicCatalogJobs } from "@/lib/catalog/query";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = resolvePublicAppOrigin();
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, lastModified: now, changeFrequency: "hourly", priority: 1.0 },
    { url: `${baseUrl}/jobs`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: `${baseUrl}/pricing`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/how-it-works`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${baseUrl}/interview`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${baseUrl}/partner`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/team`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/feedback`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
  ];

  try {
    const recentJobs = await getCachedPublicCatalogJobs({
      limit: 50,
      sort: "newest",
      diversifyCompanies: false,
    });

    const jobEntries: MetadataRoute.Sitemap = recentJobs.items.map((job) => ({
      url: `${baseUrl}/jobs/${job.id}`,
      lastModified: job.lastSeenAt ? new Date(job.lastSeenAt) : now,
      changeFrequency: "daily",
      priority: 0.8,
    }));

    return [...staticRoutes, ...jobEntries];
  } catch {
    return staticRoutes;
  }
}
