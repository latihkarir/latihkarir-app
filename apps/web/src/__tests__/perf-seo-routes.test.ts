import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { createServerClientMock, listActiveJobsMock, getAdminAnalyticsDashboardMock } = vi.hoisted(
  () => ({
    createServerClientMock: vi.fn(),
    listActiveJobsMock: vi.fn(),
    getAdminAnalyticsDashboardMock: vi.fn(),
  }),
);

vi.mock("@supabase/ssr", () => ({
  createServerClient: createServerClientMock,
}));

vi.mock("@lamarin/db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@lamarin/db")>();
  return {
    ...actual,
    listActiveJobs: listActiveJobsMock,
    getAdminAnalyticsDashboard: getAdminAnalyticsDashboardMock,
  };
});

import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { getCachedAdminAnalyticsDashboard } from "@/lib/admin/analytics-cache";
import { getCachedPublicCatalogJobs } from "@/lib/catalog/query";
import {
  buildJobPostingJsonLd,
  buildPublicMetadata,
  buildWebsiteJsonLd,
  DEFAULT_OG_IMAGE,
  serializeJsonLd,
} from "@/lib/seo";
import { proxy } from "@/proxy";
import nextConfig from "../../next.config";

describe("performance & SEO optimizations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("proxy skips Supabase session refresh on /api/* routes even when sb-* cookie is present while keeping CSP headers", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://proj.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");

    for (const apiPath of ["/api/profile", "/api/search/ai", "/api/applications", "/api/jobs"]) {
      const res = await proxy(
        new NextRequest(`https://lamarin-drab.vercel.app${apiPath}`, {
          headers: { cookie: "sb-proj-auth-token=active-token" },
        }),
      );
      expect(res.status).toBe(200);
      expect(res.headers.get("Content-Security-Policy")).toContain("script-src 'self'");
    }

    expect(createServerClientMock).not.toHaveBeenCalled();
  });

  it("getCachedPublicCatalogJobs delegates to listActiveJobs when incrementalCache is absent in unit tests", async () => {
    listActiveJobsMock.mockResolvedValue({
      items: [],
      nextCursor: null,
      hasNextPage: false,
    });

    const result = await getCachedPublicCatalogJobs({
      limit: 12,
      sort: "featured_recent",
      diversifyCompanies: true,
    });

    expect(result.items).toEqual([]);
    expect(listActiveJobsMock).toHaveBeenCalledWith({
      limit: 12,
      sort: "featured_recent",
      diversifyCompanies: true,
    });
  });

  it("robots() emits public allowlist, private disallow list, and sitemap URL", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://lamarin-drab.vercel.app");

    const config = robots();
    expect(config.sitemap).toBe("https://lamarin-drab.vercel.app/sitemap.xml");
    expect(Array.isArray(config.rules)).toBe(true);
    const firstRule = Array.isArray(config.rules) ? config.rules[0] : config.rules;
    expect(firstRule?.allow).toContain("/jobs");
    expect(firstRule?.allow).toContain("/pricing");
    expect(firstRule?.allow).toContain("/how-it-works");
    expect(firstRule?.allow).toContain("/interview");
    expect(firstRule?.allow).toContain("/team");
    expect(firstRule?.disallow).toContain("/status");
    expect(firstRule?.disallow).toContain("/admin");
    expect(firstRule?.disallow).toContain("/cv");
  });

  it("sitemap() includes static public routes plus active jobs and falls back gracefully on DB failure", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://lamarin-drab.vercel.app");

    listActiveJobsMock.mockResolvedValueOnce({
      items: [
        {
          id: "11111111-1111-4111-8111-111111111111",
          lastSeenAt: "2026-12-11T10:00:00.000Z",
        },
      ],
      nextCursor: null,
      hasNextPage: false,
    });

    const entries = await sitemap();
    expect(entries.some((entry) => entry.url === "https://lamarin-drab.vercel.app/")).toBe(true);
    expect(entries.some((entry) => entry.url === "https://lamarin-drab.vercel.app/jobs")).toBe(
      true,
    );
    expect(entries.some((entry) => entry.url === "https://lamarin-drab.vercel.app/pricing")).toBe(
      true,
    );
    expect(
      entries.some((entry) => entry.url === "https://lamarin-drab.vercel.app/how-it-works"),
    ).toBe(true);
    expect(entries.some((entry) => entry.url === "https://lamarin-drab.vercel.app/interview")).toBe(
      true,
    );
    expect(entries.some((entry) => entry.url === "https://lamarin-drab.vercel.app/team")).toBe(
      true,
    );
    expect(
      entries.some(
        (entry) =>
          entry.url === "https://lamarin-drab.vercel.app/jobs/11111111-1111-4111-8111-111111111111",
      ),
    ).toBe(true);

    listActiveJobsMock.mockRejectedValueOnce(new Error("DB offline"));
    const fallbackEntries = await sitemap();
    expect(fallbackEntries.length).toBe(8);
  });

  it("proxy uses local getClaims() for page navigations without calling getUser() and defers email_confirmed check to page SSR", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://proj.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://lamarin-drab.vercel.app");

    const getClaimsMock = vi.fn().mockResolvedValueOnce({
      data: { claims: { sub: "11111111-1111-4111-8111-111111111111", email: "a@b.com" } },
      error: null,
    });
    const getUserMock = vi.fn();
    createServerClientMock.mockReturnValueOnce({
      auth: { getClaims: getClaimsMock, getUser: getUserMock },
    });

    const authedRes = await proxy(
      new NextRequest("https://lamarin-drab.vercel.app/admin", {
        headers: { cookie: "sb-proj-auth-token=active-token" },
      }),
    );
    expect(authedRes.status).toBe(200);
    expect(getClaimsMock).toHaveBeenCalledTimes(1);
    expect(getUserMock).not.toHaveBeenCalled();

    const getClaimsAnonMock = vi.fn().mockResolvedValueOnce({
      data: null,
      error: null,
    });
    const getUserAnonMock = vi.fn();
    createServerClientMock.mockReturnValueOnce({
      auth: { getClaims: getClaimsAnonMock, getUser: getUserAnonMock },
    });

    const anonProtectedRes = await proxy(new NextRequest("https://lamarin-drab.vercel.app/admin"));
    expect(anonProtectedRes.status).toBe(307);
    expect(anonProtectedRes.headers.get("location")).toBe(
      "https://lamarin-drab.vercel.app/login?next=%2Fadmin",
    );
    expect(getClaimsAnonMock).toHaveBeenCalledTimes(1);
    expect(getUserAnonMock).not.toHaveBeenCalled();
  });

  it("getCachedAdminAnalyticsDashboard delegates cleanly to getAdminAnalyticsDashboard when incrementalCache is absent", async () => {
    getAdminAnalyticsDashboardMock.mockResolvedValueOnce({ rangeDays: 30, generatedAt: "ok" });
    const res = await getCachedAdminAnalyticsDashboard(30);
    expect(res).toEqual({ rangeDays: 30, generatedAt: "ok" });
    expect(getAdminAnalyticsDashboardMock).toHaveBeenCalledWith(30);
  });

  it("nextConfig.redirects() permanently redirects legacy Indonesian public routes to English paths", async () => {
    const redirects = await nextConfig.redirects?.();
    expect(redirects).toEqual([
      { source: "/wawancara", destination: "/interview", permanent: true },
      { source: "/cara-kerja", destination: "/how-it-works", permanent: true },
      { source: "/harga", destination: "/pricing", permanent: true },
      { source: "/tim", destination: "/team", permanent: true },
    ]);
  });

  it("nextConfig.htmlLimitedBots disables streaming metadata so head tags stay inside <head>", () => {
    expect(nextConfig.htmlLimitedBots).toBeInstanceOf(RegExp);
    expect(nextConfig.htmlLimitedBots?.test("Googlebot/2.1")).toBe(true);
    expect(nextConfig.htmlLimitedBots?.test("Mozilla/5.0")).toBe(true);
  });

  it("sitemap() paginates across cursor pages and stamps home/jobs lastModified from latest job", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://latihkarir.id");

    const olderDate = "2026-12-10T08:00:00.000Z";
    const newerDate = "2026-12-21T12:00:00.000Z";
    listActiveJobsMock
      .mockResolvedValueOnce({
        items: [{ id: "11111111-1111-4111-8111-111111111111", lastSeenAt: olderDate }],
        nextCursor: "cursor-page-2",
        hasNextPage: true,
      })
      .mockResolvedValueOnce({
        items: [{ id: "22222222-2222-4222-8222-222222222222", lastSeenAt: newerDate }],
        nextCursor: null,
        hasNextPage: false,
      });

    const entries = await sitemap();
    expect(listActiveJobsMock).toHaveBeenCalledTimes(2);
    expect(listActiveJobsMock).toHaveBeenNthCalledWith(1, {
      limit: 40,
      sort: "newest",
      diversifyCompanies: false,
    });
    expect(listActiveJobsMock).toHaveBeenNthCalledWith(2, {
      limit: 40,
      sort: "newest",
      diversifyCompanies: false,
      cursor: "cursor-page-2",
    });

    const home = entries.find((e) => e.url === "https://latihkarir.id/");
    const jobs = entries.find((e) => e.url === "https://latihkarir.id/jobs");
    const team = entries.find((e) => e.url === "https://latihkarir.id/team");
    expect(home?.lastModified).toEqual(new Date(newerDate));
    expect(jobs?.lastModified).toEqual(new Date(newerDate));
    expect(team?.lastModified).toBeUndefined();
    expect(entries.some((e) => e.url.endsWith("/jobs/11111111-1111-4111-8111-111111111111"))).toBe(
      true,
    );
    expect(entries.some((e) => e.url.endsWith("/jobs/22222222-2222-4222-8222-222222222222"))).toBe(
      true,
    );
  });

  it("buildPublicMetadata preserves OpenGraph and Twitter share image fields", () => {
    const meta = buildPublicMetadata({
      title: "Judul — Latih Karir",
      description: "Deskripsi halaman",
      path: "/jobs",
      robots: { index: false, follow: true },
    });

    expect(meta.alternates).toEqual({ canonical: "/jobs" });
    expect(meta.robots).toEqual({ index: false, follow: true });
    expect(meta.openGraph).toMatchObject({
      type: "website",
      locale: "id_ID",
      siteName: "Latih Karir",
      title: "Judul — Latih Karir",
      description: "Deskripsi halaman",
      url: "/jobs",
      images: [DEFAULT_OG_IMAGE],
    });
    expect(meta.twitter).toMatchObject({
      card: "summary_large_image",
      title: "Judul — Latih Karir",
      description: "Deskripsi halaman",
      images: [DEFAULT_OG_IMAGE.url],
    });
  });

  it("buildWebsiteJsonLd emits Organization and WebSite with alternateName and SearchAction", () => {
    const jsonLd = buildWebsiteJsonLd("https://latihkarir.id/");
    const graph = jsonLd["@graph"] as Array<Record<string, unknown>>;
    const org = graph.find((node) => node["@type"] === "Organization");
    const site = graph.find((node) => node["@type"] === "WebSite");

    expect(org).toMatchObject({
      name: "Latih Karir",
      alternateName: ["latihkarir", "latihkarir.id"],
      url: "https://latihkarir.id",
      logo: "https://latihkarir.id/icon-512.png",
    });
    expect(site).toMatchObject({
      name: "Latih Karir",
      url: "https://latihkarir.id",
      inLanguage: "id-ID",
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: "https://latihkarir.id/jobs?q={search_term_string}",
        },
      },
    });
  });

  it("buildJobPostingJsonLd handles remote, onsite, salary, directApply, and XSS-safe escaping", () => {
    const remote = buildJobPostingJsonLd(
      {
        id: "11111111-1111-4111-8111-111111111111",
        sourcePortal: "glints",
        externalId: "ext-1",
        title: "Frontend </script><script>alert(1)</script>",
        companyName: "PT Contoh",
        companyLogoUrl: "https://cdn.example.com/logo.png",
        city: "Jakarta",
        locationRaw: "Jakarta Selatan",
        workMode: "remote",
        employmentType: "full_time",
        salaryMin: 8000000,
        salaryMax: 12000000,
        salaryCurrency: "IDR",
        descriptionRaw: "Membangun UI web modern.",
        summaryShort: "Frontend remote.",
        postedAt: new Date("2026-12-20T00:00:00.000Z"),
        expiresAt: new Date("2027-01-20T00:00:00.000Z"),
        createdAt: new Date("2026-12-20T00:00:00.000Z"),
      },
      "https://latihkarir.id",
    );

    expect(remote).toMatchObject({
      "@type": "JobPosting",
      employmentType: "FULL_TIME",
      directApply: false,
      jobLocationType: "TELECOMMUTE",
      applicantLocationRequirements: { "@type": "Country", name: "ID" },
      baseSalary: {
        "@type": "MonetaryAmount",
        currency: "IDR",
        value: {
          "@type": "QuantitativeValue",
          minValue: 8000000,
          maxValue: 12000000,
          unitText: "MONTH",
        },
      },
    });
    expect(serializeJsonLd(remote)).not.toContain("</script>");

    const onsitePartner = buildJobPostingJsonLd(
      {
        id: "22222222-2222-4222-8222-222222222222",
        sourcePortal: "partner",
        externalId: "ext-2",
        title: "Magang Produk",
        companyName: "Startup Mitra",
        companyLogoUrl: "javascript:alert(1)",
        city: "Bandung",
        locationRaw: null,
        workMode: "onsite",
        employmentType: "internship",
        salaryMin: null,
        salaryMax: null,
        salaryCurrency: "IDR",
        descriptionRaw: "",
        summaryShort: "Ringkasan magang produk.",
        postedAt: null,
        expiresAt: null,
        createdAt: new Date("2026-12-21T00:00:00.000Z"),
      },
      "https://latihkarir.id",
    );

    expect(onsitePartner).toMatchObject({
      "@type": "JobPosting",
      employmentType: "INTERN",
      directApply: true,
      description: "Ringkasan magang produk.",
      jobLocation: {
        "@type": "Place",
        address: {
          "@type": "PostalAddress",
          addressLocality: "Bandung",
          addressCountry: "ID",
        },
      },
    });
    expect(onsitePartner.baseSalary).toBeUndefined();
    expect((onsitePartner.hiringOrganization as Record<string, unknown>).logo).toBeUndefined();
  });
});
