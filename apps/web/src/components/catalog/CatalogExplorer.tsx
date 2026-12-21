"use client";

import type {
  AiQuotaStatus,
  CatalogFacetsDto,
  CatalogSortOption,
  CategoryCluster,
  EmploymentType,
  ExperienceLevel,
  UserJobPreferencesRecord,
  WorkMode,
} from "@lamarin/db";
import { CREDIT_COSTS } from "@lamarin/db/credits";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpDown,
  CalendarClock,
  Check,
  Loader2,
  MapPin,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type SyntheticEvent, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CreditConfirmDialog } from "@/components/credits/CreditConfirmDialog";
import { AiSearchResultsPanel } from "@/components/search/AiSearchResultsPanel";
import { useAiJobSearch } from "@/components/search/useAiJobSearch";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { JobCardSkeleton } from "@/components/ui/Skeleton";
import {
  buildCatalogQueryString,
  buildPreferenceCatalogQuery,
  CATEGORY_CLUSTERS,
  type CatalogFilterQuery,
  type CatalogJobCardItem,
  CLUSTER_META,
  countActiveCatalogFilters,
  DEFAULT_CATALOG_FILTER_QUERY,
  DEFAULT_CATALOG_PAGE_SIZE,
  EMPLOYMENT_TYPE_LABELS,
  EXPERIENCE_LEVEL_SHORT_LABELS,
  getPortalDisplayLabel,
  getVisibleSortGroups,
  hasAnyCatalogConstraint,
  isCatalogQueryMatchingPreferences,
  normalizeCatalogRoles,
  PORTAL_KEYS,
  POSTED_WITHIN_OPTIONS,
  SELECTABLE_EXPERIENCE_LEVELS,
  SORT_LABELS,
  WORK_MODE_LABELS,
  WORK_MODES,
} from "@/lib/catalog/format";
import {
  buildActiveCatalogChips,
  CatalogEmptyState,
  type CatalogFilterRemoval,
} from "./CatalogEmptyState";
import type { SavedBookmarkRef } from "./JobBookmarkButton";
import { MonogramJobCard } from "./MonogramJobCard";
import { type JobsSearchTab, type QuickSearchPreset, SearchCapsule } from "./SearchCapsule";

const ORDERED_EMPLOYMENT_TYPES: readonly EmploymentType[] = [
  "internship",
  "full_time",
  "contract",
  "part_time",
  "freelance",
];

interface ParsedJobsApiSuccess {
  ok: true;
  items: CatalogJobCardItem[];
  nextCursor: string | null;
  hasNextPage: boolean;
  personalized: boolean;
  savedJobMap: Record<string, SavedBookmarkRef>;
}

interface ParsedJobsApiError {
  ok: false;
  message: string;
}

interface JobsApiBody {
  data?: unknown;
  meta?: {
    nextCursor?: unknown;
    hasNextPage?: unknown;
    personalized?: unknown;
    savedJobMap?: unknown;
  };
  error?: {
    message?: unknown;
  };
}

function parseJobsApiResponse(
  payload: unknown,
  httpOk: boolean,
): ParsedJobsApiSuccess | ParsedJobsApiError {
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    return { ok: false, message: "Format respons server tidak dikenali." };
  }

  const body = payload as JobsApiBody;

  if (!httpOk || body.error !== undefined) {
    const message =
      body.error && typeof body.error.message === "string"
        ? body.error.message
        : "Gagal memuat daftar lowongan. Silakan coba lagi.";
    return { ok: false, message };
  }

  if (!Array.isArray(body.data)) {
    return { ok: false, message: "Data katalog lowongan tidak tersedia." };
  }

  const meta = typeof body.meta === "object" && body.meta !== null ? body.meta : {};
  const rawSavedMap =
    typeof meta.savedJobMap === "object" &&
    meta.savedJobMap !== null &&
    !Array.isArray(meta.savedJobMap)
      ? (meta.savedJobMap as Record<string, SavedBookmarkRef>)
      : {};

  return {
    ok: true,
    items: body.data as CatalogJobCardItem[],
    nextCursor: typeof meta.nextCursor === "string" ? meta.nextCursor : null,
    hasNextPage: Boolean(meta.hasNextPage),
    personalized: Boolean(meta.personalized),
    savedJobMap: rawSavedMap,
  };
}

function toggleArrayItem<T extends string>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export interface CatalogExplorerProps {
  initialJobs: CatalogJobCardItem[];
  initialNextCursor: string | null;
  initialHasNextPage: boolean;
  facets: CatalogFacetsDto;
  initialQuery: CatalogFilterQuery;
  initialPrefsExplicitlyOff?: boolean;
  initialSearchTab?: JobsSearchTab;
  initialAiQuery?: string;
  initialAiQuota?: AiQuotaStatus | null;
  initialCreditBalance?: number | null;
  nlSearchCost?: number;
  aiDisabledMessage?: string | null;
  isAuthenticated: boolean;
  isVerifiedUser?: boolean;
  userEmail?: string | null;
  initialPersonalized?: boolean;
  userJobPreferences?: UserJobPreferencesRecord | null;
  initialSavedJobMap?: Record<string, SavedBookmarkRef>;
  initialLoadError?: string | null;
  initialNowMs: number;
}

export function CatalogExplorer({
  initialJobs,
  initialNextCursor,
  initialHasNextPage,
  facets,
  initialQuery,
  initialPrefsExplicitlyOff = false,
  initialSearchTab = "catalog",
  initialAiQuery = "",
  initialAiQuota = null,
  initialCreditBalance = null,
  nlSearchCost = CREDIT_COSTS.NL_SEARCH,
  aiDisabledMessage = null,
  isAuthenticated,
  isVerifiedUser = false,
  userEmail = null,
  initialPersonalized = false,
  userJobPreferences = null,
  initialSavedJobMap = {},
  initialLoadError = null,
  initialNowMs,
}: CatalogExplorerProps) {
  const searchParams = useSearchParams();
  const urlTab: JobsSearchTab = searchParams.get("tab") === "ai" ? "ai" : "catalog";
  const urlQ = (searchParams.get("q") ?? "").trim().slice(0, 300);
  const [activeTab, setActiveTab] = useState<JobsSearchTab>(initialSearchTab);
  const prevUrlTabRef = useRef<JobsSearchTab>(urlTab);

  const [query, setQuery] = useState<CatalogFilterQuery>(initialQuery);
  const [jobs, setJobs] = useState<CatalogJobCardItem[]>(initialJobs);
  const [nextCursor, setNextCursor] = useState<string | null>(initialNextCursor);
  const [hasNextPage, setHasNextPage] = useState<boolean>(initialHasNextPage);
  const [personalized, setPersonalized] = useState<boolean>(initialPersonalized);
  const [savedJobMap, setSavedJobMap] =
    useState<Record<string, SavedBookmarkRef>>(initialSavedJobMap);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(initialLoadError);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState<boolean>(false);
  const [cityInput, setCityInput] = useState<string>(initialQuery.city);
  const [nowMs, setNowMs] = useState<number>(initialNowMs);
  const [prefsExplicitlyOff, setPrefsExplicitlyOff] = useState<boolean>(initialPrefsExplicitlyOff);
  const [isOnboardingDismissed, setIsOnboardingDismissed] = useState<boolean>(false);
  const [isCvNudgeDismissed, setIsCvNudgeDismissed] = useState<boolean>(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef<number>(0);

  const resolvedPrefs = useMemo(
    () =>
      isVerifiedUser && userJobPreferences
        ? buildPreferenceCatalogQuery(userJobPreferences, query.sort)
        : null,
    [isVerifiedUser, userJobPreferences, query.sort],
  );
  const hasActionablePrefs = Boolean(resolvedPrefs?.hasActionablePrefs);
  const isPreferenceActive = useMemo(
    () => isCatalogQueryMatchingPreferences(query, resolvedPrefs),
    [query, resolvedPrefs],
  );

  function syncAiUrl(committedQuery: string) {
    if (typeof window === "undefined") {
      return;
    }
    const clean = committedQuery.trim().slice(0, 300);
    const nextUrl = clean
      ? `${window.location.pathname}?tab=ai&q=${encodeURIComponent(clean)}`
      : `${window.location.pathname}?tab=ai`;
    window.history.replaceState(null, "", nextUrl);
  }

  const aiSearch = useAiJobSearch({
    isVerifiedUser,
    initialQuery: initialAiQuery,
    initialQuota: initialAiQuota,
    initialCreditBalance,
    costPerQuery: nlSearchCost,
    autoSearchOnMount: initialSearchTab === "ai",
    onQueryCommitted: (committedQuery) => {
      syncAiUrl(committedQuery);
    },
    onReset: () => {
      syncAiUrl("");
    },
  });

  const {
    activeQuery: aiActiveQuery,
    setQueryInput: setAiQueryInput,
    refreshQuotaIfNeeded: refreshAiQuotaIfNeeded,
  } = aiSearch;

  useEffect(() => {
    if (urlTab !== prevUrlTabRef.current) {
      prevUrlTabRef.current = urlTab;
      setActiveTab(urlTab);
      if (urlTab === "ai" && urlQ.length > 0 && urlQ !== aiActiveQuery) {
        setAiQueryInput(urlQ);
      }
    }
  }, [urlTab, urlQ, aiActiveQuery, setAiQueryInput]);

  useEffect(() => {
    if (activeTab === "ai" && isVerifiedUser) {
      void refreshAiQuotaIfNeeded();
    }
  }, [activeTab, isVerifiedUser, refreshAiQuotaIfNeeded]);

  useEffect(() => {
    setNowMs(Date.now());
    try {
      setIsOnboardingDismissed(
        window.localStorage.getItem("lamarin_jobs_onboarding_dismissed_v1") === "1",
      );
      setIsCvNudgeDismissed(
        window.localStorage.getItem("lamarin_jobs_cv_nudge_dismissed_v1") === "1",
      );
    } catch {
      // Ignore storage access errors in restricted browsing modes.
    }
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    setCityInput(query.city);
  }, [query.city]);

  useEffect(() => {
    if (!isMobileDrawerOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsMobileDrawerOpen(false);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isMobileDrawerOpen]);

  const activeFilterCount = useMemo(() => countActiveCatalogFilters(query), [query]);
  const activeChips = useMemo(() => buildActiveCatalogChips(query), [query]);
  const hasAnyActiveFilterOrSearch = activeChips.length > 0;

  function syncBrowserUrl(
    nextQuery: CatalogFilterQuery,
    nextPrefsOff: boolean,
    nextResolvedPrefs = resolvedPrefs,
  ) {
    if (typeof window === "undefined") {
      return;
    }
    const isExactPrefMatch = isCatalogQueryMatchingPreferences(nextQuery, nextResolvedPrefs);
    if (isExactPrefMatch && !nextPrefsOff) {
      const cleanParams = new URLSearchParams();
      if (nextQuery.sort !== "featured_recent") {
        cleanParams.set("sort", nextQuery.sort);
      }
      if (typeof nextQuery.limit === "number" && nextQuery.limit !== DEFAULT_CATALOG_PAGE_SIZE) {
        cleanParams.set("limit", String(nextQuery.limit));
      }
      const cleanQs = cleanParams.toString();
      window.history.replaceState(
        null,
        "",
        cleanQs ? `${window.location.pathname}?${cleanQs}` : window.location.pathname,
      );
      return;
    }

    const params = new URLSearchParams(
      buildCatalogQueryString(nextQuery, { includeCursor: false, includeLimit: true }),
    );
    if (nextPrefsOff && !hasAnyCatalogConstraint(nextQuery)) {
      params.set("prefs", "off");
    }
    const qs = params.toString();
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState(null, "", nextUrl);
  }

  async function runCatalogFetch(
    nextQuery: CatalogFilterQuery,
    options: { prefsOff?: boolean } = {},
  ) {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    requestSeqRef.current += 1;
    const seq = requestSeqRef.current;

    const cleanQuery: CatalogFilterQuery = {
      ...nextQuery,
      cursor: null,
    };
    const nextResolvedPrefs =
      isVerifiedUser && userJobPreferences
        ? buildPreferenceCatalogQuery(userJobPreferences, cleanQuery.sort)
        : null;
    const nextPrefsOff =
      options.prefsOff !== undefined
        ? options.prefsOff
        : isCatalogQueryMatchingPreferences(cleanQuery, nextResolvedPrefs)
          ? false
          : nextResolvedPrefs?.hasActionablePrefs && !hasAnyCatalogConstraint(cleanQuery)
            ? true
            : prefsExplicitlyOff;

    setPrefsExplicitlyOff(nextPrefsOff);
    setQuery(cleanQuery);
    syncBrowserUrl(cleanQuery, nextPrefsOff, nextResolvedPrefs);
    setIsLoadingMore(false);
    setIsRefreshing(true);
    setErrorMessage(null);

    try {
      const qs = buildCatalogQueryString(cleanQuery, {
        includeCursor: false,
        includeLimit: true,
      });
      const response = await fetch(`/api/jobs${qs ? `?${qs}` : ""}`, {
        method: "GET",
        signal: controller.signal,
        headers: {
          Accept: "application/json",
        },
      });

      const json: unknown = await response.json().catch(() => null);
      if (controller.signal.aborted || seq !== requestSeqRef.current) {
        return;
      }

      const parsed = parseJobsApiResponse(json, response.ok);
      if (!parsed.ok) {
        setErrorMessage(parsed.message);
        return;
      }

      setJobs(parsed.items);
      setNextCursor(parsed.nextCursor);
      setHasNextPage(parsed.hasNextPage);
      setPersonalized(parsed.personalized);
      setSavedJobMap((prev) => ({ ...prev, ...parsed.savedJobMap }));
      setNowMs(Date.now());
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      if (seq !== requestSeqRef.current) {
        return;
      }
      setErrorMessage("Tidak dapat terhubung ke server katalog. Periksa koneksi lalu coba lagi.");
    } finally {
      if (seq === requestSeqRef.current) {
        setIsRefreshing(false);
      }
    }
  }

  async function handleLoadMore() {
    if (!hasNextPage || !nextCursor || isLoadingMore || isRefreshing) {
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    requestSeqRef.current += 1;
    const seq = requestSeqRef.current;

    setIsLoadingMore(true);
    setErrorMessage(null);

    try {
      const qs = buildCatalogQueryString(
        {
          ...query,
          cursor: nextCursor,
        },
        { includeLimit: true },
      );

      const response = await fetch(`/api/jobs${qs ? `?${qs}` : ""}`, {
        method: "GET",
        signal: controller.signal,
        headers: {
          Accept: "application/json",
        },
      });

      const json: unknown = await response.json().catch(() => null);
      if (controller.signal.aborted || seq !== requestSeqRef.current) {
        return;
      }

      const parsed = parseJobsApiResponse(json, response.ok);
      if (!parsed.ok) {
        setErrorMessage(parsed.message);
        return;
      }

      setJobs((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        const merged = [...prev];
        for (const item of parsed.items) {
          if (!seen.has(item.id)) {
            seen.add(item.id);
            merged.push(item);
          }
        }
        return merged;
      });
      setNextCursor(parsed.nextCursor);
      setHasNextPage(parsed.hasNextPage);
      setPersonalized(parsed.personalized);
      setSavedJobMap((prev) => ({ ...prev, ...parsed.savedJobMap }));
      setNowMs(Date.now());
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      if (seq !== requestSeqRef.current) {
        return;
      }
      setErrorMessage("Gagal memuat halaman berikutnya. Silakan coba lagi.");
    } finally {
      if (seq === requestSeqRef.current) {
        setIsLoadingMore(false);
      }
    }
  }

  function handleSavedChange(jobId: string, next: SavedBookmarkRef | null) {
    setSavedJobMap((prev) => {
      const copy = { ...prev };
      if (next) {
        copy[jobId] = next;
      } else {
        delete copy[jobId];
      }
      return copy;
    });
  }

  function handleSearchChange(q: string) {
    void runCatalogFetch({
      ...query,
      q,
    });
  }

  function handleQuickPreset(preset: QuickSearchPreset) {
    void runCatalogFetch({
      ...DEFAULT_CATALOG_FILTER_QUERY,
      q: preset.q,
      cluster: preset.cluster ?? "all",
      employmentTypes: preset.employmentTypes ?? [],
      workModes: preset.workModes ?? [],
      city: preset.city ?? "",
      sort: query.sort,
    });
  }

  function handleClusterSelect(cluster: CategoryCluster | "all") {
    if (query.cluster === cluster) {
      return;
    }
    void runCatalogFetch({
      ...query,
      cluster,
    });
  }

  function handleSortChange(sort: CatalogSortOption) {
    if (query.sort === sort) {
      return;
    }
    void runCatalogFetch({
      ...query,
      sort,
    });
  }

  function handleToggleEmploymentType(type: EmploymentType) {
    void runCatalogFetch({
      ...query,
      employmentTypes: toggleArrayItem(query.employmentTypes, type),
    });
  }

  function handleToggleExperienceLevel(level: ExperienceLevel) {
    void runCatalogFetch({
      ...query,
      experienceLevels: toggleArrayItem(query.experienceLevels, level),
    });
  }

  function handleToggleWorkMode(mode: WorkMode) {
    void runCatalogFetch({
      ...query,
      workModes: toggleArrayItem(query.workModes, mode),
    });
  }

  function handleTogglePortal(portal: string) {
    void runCatalogFetch({
      ...query,
      sourcePortals: toggleArrayItem(query.sourcePortals, portal),
    });
  }

  function handleSelectCity(city: string) {
    const trimmed = city.trim();
    const nextCity = query.city.trim().toLowerCase() === trimmed.toLowerCase() ? "" : trimmed;
    void runCatalogFetch({
      ...query,
      city: nextCity,
    });
  }

  function handleCityFormSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = cityInput.trim();
    if (trimmed === query.city.trim()) {
      return;
    }
    void runCatalogFetch({
      ...query,
      city: trimmed,
    });
  }

  function handleToggleFeatured() {
    void runCatalogFetch({
      ...query,
      featuredOnly: !query.featuredOnly,
    });
  }

  function handleToggleHasSalary() {
    void runCatalogFetch({
      ...query,
      hasSalaryOnly: !query.hasSalaryOnly,
    });
  }

  function handleSelectPostedDays(days: 7 | 30 | null) {
    const nextDays = query.postedWithinDays === days ? null : days;
    void runCatalogFetch({
      ...query,
      postedWithinDays: nextDays,
    });
  }

  function handleRemoveFilter(removal: CatalogFilterRemoval) {
    switch (removal.kind) {
      case "q":
        void runCatalogFetch({ ...query, q: "" });
        break;
      case "role": {
        const targetLower = removal.value.trim().toLowerCase();
        void runCatalogFetch({
          ...query,
          roles: query.roles.filter((item) => item.trim().toLowerCase() !== targetLower),
        });
        break;
      }
      case "cluster":
        void runCatalogFetch({ ...query, cluster: "all" });
        break;
      case "city":
        setCityInput("");
        void runCatalogFetch({ ...query, city: "" });
        break;
      case "featuredOnly":
        void runCatalogFetch({ ...query, featuredOnly: false });
        break;
      case "hasSalaryOnly":
        void runCatalogFetch({ ...query, hasSalaryOnly: false });
        break;
      case "postedWithinDays":
        void runCatalogFetch({ ...query, postedWithinDays: null });
        break;
      case "employmentType":
        void runCatalogFetch({
          ...query,
          employmentTypes: query.employmentTypes.filter((item) => item !== removal.value),
        });
        break;
      case "experienceLevel":
        void runCatalogFetch({
          ...query,
          experienceLevels: query.experienceLevels.filter((item) => item !== removal.value),
        });
        break;
      case "workMode":
        void runCatalogFetch({
          ...query,
          workModes: query.workModes.filter((item) => item !== removal.value),
        });
        break;
      case "sourcePortal":
        void runCatalogFetch({
          ...query,
          sourcePortals: query.sourcePortals.filter((item) => item !== removal.value),
        });
        break;
    }
  }

  function handleClearSidebarFilters() {
    setCityInput("");
    void runCatalogFetch({
      ...query,
      employmentTypes: [],
      experienceLevels: [],
      workModes: [],
      sourcePortals: [],
      city: "",
      featuredOnly: false,
      hasSalaryOnly: false,
      postedWithinDays: null,
    });
  }

  function handleResetAll() {
    setCityInput("");
    void runCatalogFetch(
      {
        ...DEFAULT_CATALOG_FILTER_QUERY,
        limit: query.limit,
      },
      { prefsOff: hasActionablePrefs },
    );
  }

  function handleEnablePreferences() {
    if (!resolvedPrefs?.hasActionablePrefs) {
      return;
    }
    setCityInput(resolvedPrefs.targetCity);
    void runCatalogFetch(
      {
        ...resolvedPrefs.query,
        limit: query.limit,
      },
      { prefsOff: false },
    );
  }

  function handleDisablePreferences() {
    setCityInput("");
    void runCatalogFetch(
      {
        ...DEFAULT_CATALOG_FILTER_QUERY,
        sort: query.sort,
        limit: query.limit,
      },
      { prefsOff: true },
    );
  }

  function handleDismissOnboarding() {
    setIsOnboardingDismissed(true);
    try {
      window.localStorage.setItem("lamarin_jobs_onboarding_dismissed_v1", "1");
    } catch {
      // Ignore storage access errors.
    }
  }

  function handleDismissCvNudge() {
    setIsCvNudgeDismissed(true);
    try {
      window.localStorage.setItem("lamarin_jobs_cv_nudge_dismissed_v1", "1");
    } catch {
      // Ignore storage access errors.
    }
  }

  const showMatchSortOption = personalized || query.sort === "match_desc";

  const knownFilteredTotal: number | null = (() => {
    if (!hasAnyActiveFilterOrSearch) {
      return facets.totalActive;
    }
    if (
      query.q.trim().length > 0 ||
      query.roles.length > 0 ||
      query.city.trim().length > 0 ||
      query.featuredOnly ||
      query.postedWithinDays !== null
    ) {
      return null;
    }

    const activeDimCount =
      (query.cluster !== "all" ? 1 : 0) +
      (query.employmentTypes.length > 0 ? 1 : 0) +
      (query.experienceLevels.length > 0 ? 1 : 0) +
      (query.workModes.length > 0 ? 1 : 0) +
      (query.sourcePortals.length > 0 ? 1 : 0) +
      (query.hasSalaryOnly ? 1 : 0);

    if (activeDimCount !== 1) {
      return null;
    }
    if (query.cluster !== "all") {
      return facets.clusters[query.cluster] ?? null;
    }
    const firstType = query.employmentTypes[0];
    if (query.employmentTypes.length === 1 && firstType) {
      return facets.employmentTypes[firstType] ?? null;
    }
    const firstLevel = query.experienceLevels[0];
    if (query.experienceLevels.length === 1 && firstLevel) {
      return facets.experienceLevels?.[firstLevel] ?? null;
    }
    const firstMode = query.workModes[0];
    if (query.workModes.length === 1 && firstMode) {
      return facets.workModes[firstMode] ?? null;
    }
    const firstPortal = query.sourcePortals[0];
    if (query.sourcePortals.length === 1 && firstPortal) {
      return facets.sourcePortals[firstPortal] ?? null;
    }
    if (query.hasSalaryOnly) {
      return facets.withSalaryCount ?? null;
    }
    return null;
  })();

  function renderFilterPanelContent(idPrefix: string) {
    return (
      <div className="space-y-4">
        {idPrefix !== "mobile" ? (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-[13px] font-extrabold tracking-[-0.01em] text-ink">
                Saring Loker
              </h2>
              {activeFilterCount > 0 ? (
                <span className="tnum-strict inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-crimson px-1.5 text-[11px] font-bold text-white">
                  {activeFilterCount}
                </span>
              ) : null}
            </div>

            {activeFilterCount > 0 ? (
              <button
                type="button"
                onClick={handleClearSidebarFilters}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-lg px-2 text-xs font-bold text-crimson hover:bg-crimson-soft lg:min-h-[28px]"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Reset</span>
              </button>
            ) : null}
          </div>
        ) : null}

        {/* Tipe Pekerjaan */}
        <div className="border-t border-hairline pt-3.5">
          <h3 className="text-[11px] font-extrabold tracking-[0.08em] text-ink-muted uppercase">
            Tipe Pekerjaan
          </h3>
          <div className="mt-2 space-y-0.5">
            {ORDERED_EMPLOYMENT_TYPES.map((type) => {
              const checked = query.employmentTypes.includes(type);
              const count = facets.employmentTypes[type] ?? 0;
              const inputId = `${idPrefix}-type-${type}`;

              return (
                <label
                  key={type}
                  htmlFor={inputId}
                  className={cn(
                    "flex min-h-[40px] cursor-pointer items-center justify-between gap-2 rounded-[10px] px-2 py-1 text-[13px] transition-colors lg:min-h-[34px]",
                    checked
                      ? "bg-crimson-soft font-bold text-crimson"
                      : "font-medium text-ink-secondary hover:bg-canvas-alt hover:text-ink",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <input
                      id={inputId}
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleEmploymentType(type)}
                      className="h-4 w-4 rounded border-input-border accent-crimson"
                    />
                    <span className="truncate">{EMPLOYMENT_TYPE_LABELS[type]}</span>
                  </span>
                  <span
                    className={cn(
                      "tnum-strict shrink-0 text-[11px] font-semibold",
                      count === 0 ? "text-ink-muted/45" : "text-ink-muted",
                    )}
                  >
                    {count}
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Level Pengalaman */}
        <div className="border-t border-hairline pt-3.5">
          <h3 className="text-[11px] font-extrabold tracking-[0.08em] text-ink-muted uppercase">
            Level Pengalaman
          </h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {SELECTABLE_EXPERIENCE_LEVELS.map((level) => {
              const active = query.experienceLevels.includes(level);
              const count = facets.experienceLevels?.[level];
              return (
                <button
                  key={level}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleToggleExperienceLevel(level)}
                  className={cn(
                    "inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] border px-2.5 text-xs font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson lg:min-h-[32px]",
                    active
                      ? "border-crimson bg-gradient-to-br from-[#E70000] to-[#C50000] text-white shadow-[0_4px_12px_rgba(197,0,0,0.22)]"
                      : "border-hairline bg-canvas-alt text-ink-secondary hover:border-crimson-border hover:bg-crimson-soft/60 hover:text-crimson",
                  )}
                >
                  <span>{EXPERIENCE_LEVEL_SHORT_LABELS[level] ?? level}</span>
                  {typeof count === "number" ? (
                    <span
                      className={cn(
                        "tnum-strict text-[10.5px]",
                        active
                          ? "text-white/75"
                          : count === 0
                            ? "text-ink-muted/45"
                            : "text-ink-muted",
                      )}
                    >
                      {count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* Sistem Kerja */}
        <div className="border-t border-hairline pt-3.5">
          <h3 className="text-[11px] font-extrabold tracking-[0.08em] text-ink-muted uppercase">
            Sistem Kerja
          </h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {WORK_MODES.map((mode) => {
              const active = query.workModes.includes(mode);
              const count = facets.workModes[mode] ?? 0;
              return (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleToggleWorkMode(mode)}
                  className={cn(
                    "inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] border px-2.5 text-xs font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson lg:min-h-[32px]",
                    active
                      ? "border-crimson bg-gradient-to-br from-[#E70000] to-[#C50000] text-white shadow-[0_4px_12px_rgba(197,0,0,0.22)]"
                      : "border-hairline bg-canvas-alt text-ink-secondary hover:border-crimson-border hover:bg-crimson-soft/60 hover:text-crimson",
                  )}
                >
                  <span>{WORK_MODE_LABELS[mode]}</span>
                  <span
                    className={cn(
                      "tnum-strict text-[10.5px]",
                      active
                        ? "text-white/75"
                        : count === 0
                          ? "text-ink-muted/45"
                          : "text-ink-muted",
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Waktu Tayang */}
        <div className="border-t border-hairline pt-3.5">
          <h3 className="flex items-center gap-1.5 text-[11px] font-extrabold tracking-[0.08em] text-ink-muted uppercase">
            <CalendarClock className="h-3.5 w-3.5 text-crimson" aria-hidden="true" />
            <span>Waktu Tayang</span>
          </h3>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={query.postedWithinDays === null}
              onClick={() => handleSelectPostedDays(null)}
              className={cn(
                "inline-flex min-h-[38px] cursor-pointer items-center rounded-[10px] border px-2.5 text-xs font-semibold transition-all lg:min-h-[32px]",
                query.postedWithinDays === null
                  ? "border-crimson bg-gradient-to-br from-[#E70000] to-[#C50000] text-white shadow-[0_4px_12px_rgba(197,0,0,0.22)]"
                  : "border-hairline bg-canvas-alt text-ink-secondary hover:border-crimson-border hover:bg-crimson-soft/60 hover:text-crimson",
              )}
            >
              Semua
            </button>
            {POSTED_WITHIN_OPTIONS.map((days) => {
              const active = query.postedWithinDays === days;
              return (
                <button
                  key={days}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleSelectPostedDays(days)}
                  className={cn(
                    "inline-flex min-h-[38px] cursor-pointer items-center rounded-[10px] border px-2.5 text-xs font-semibold transition-all lg:min-h-[32px]",
                    active
                      ? "border-crimson bg-gradient-to-br from-[#E70000] to-[#C50000] text-white shadow-[0_4px_12px_rgba(197,0,0,0.22)]"
                      : "border-hairline bg-canvas-alt text-ink-secondary hover:border-crimson-border hover:bg-crimson-soft/60 hover:text-crimson",
                  )}
                >
                  <span className="tnum-strict">{days}</span>&nbsp;Hari
                </button>
              );
            })}
          </div>
        </div>

        {/* Kota */}
        <div className="border-t border-hairline pt-3.5">
          <h3 className="text-[11px] font-extrabold tracking-[0.08em] text-ink-muted uppercase">
            Kota
          </h3>

          <form onSubmit={handleCityFormSubmit} className="mt-2 flex items-center gap-1.5">
            <div className="relative min-w-0 flex-1">
              <MapPin
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                id={`${idPrefix}-city-input`}
                name="city"
                type="text"
                value={cityInput}
                onChange={(event) => setCityInput(event.target.value)}
                maxLength={80}
                placeholder="Cari nama kota..."
                aria-label="Filter berdasarkan kota"
                className="h-9 min-h-[40px] w-full rounded-[10px] border border-input-border bg-canvas-alt pr-2 pl-8 text-xs font-medium text-ink placeholder:text-ink-muted focus:border-crimson focus:bg-white focus:outline-none lg:h-9 lg:min-h-[34px]"
              />
            </div>
            <Button
              type="submit"
              variant="secondary"
              size="sm"
              className="min-h-[40px] shrink-0 rounded-[10px] lg:min-h-[34px]"
            >
              Terapkan
            </Button>
          </form>

          {facets.topCities.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {facets.topCities.slice(0, 6).map((item) => {
                const active = query.city.trim().toLowerCase() === item.city.toLowerCase();
                return (
                  <button
                    key={item.city}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectCity(item.city)}
                    className={cn(
                      "inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-[10px] border px-2.5 text-[11.5px] font-semibold transition-all lg:min-h-[30px]",
                      active
                        ? "border-crimson bg-gradient-to-br from-[#E70000] to-[#C50000] text-white shadow-[0_4px_12px_rgba(197,0,0,0.22)]"
                        : "border-hairline bg-canvas-alt text-ink-secondary hover:border-crimson-border hover:bg-crimson-soft/60 hover:text-crimson",
                    )}
                  >
                    <span>{item.city}</span>
                    <span
                      className={cn(
                        "tnum-strict text-[10.5px]",
                        active ? "text-white/75" : "text-ink-muted",
                      )}
                    >
                      {item.count}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        {/* Portal Sumber */}
        <div className="border-t border-hairline pt-3.5">
          <h3 className="text-[11px] font-extrabold tracking-[0.08em] text-ink-muted uppercase">
            Portal Sumber
          </h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {PORTAL_KEYS.map((portal) => {
              const active = query.sourcePortals.includes(portal);
              const count = facets.sourcePortals[portal] ?? 0;

              return (
                <button
                  key={portal}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleTogglePortal(portal)}
                  className={cn(
                    "inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] border px-2.5 text-xs font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson lg:min-h-[32px]",
                    active
                      ? "border-crimson bg-gradient-to-br from-[#E70000] to-[#C50000] text-white shadow-[0_4px_12px_rgba(197,0,0,0.22)]"
                      : "border-hairline bg-canvas-alt text-ink-secondary hover:border-crimson-border hover:bg-crimson-soft/60 hover:text-crimson",
                  )}
                >
                  <span>{getPortalDisplayLabel(portal)}</span>
                  <span
                    className={cn(
                      "tnum-strict text-[10.5px]",
                      active
                        ? "text-white/75"
                        : count === 0
                          ? "text-ink-muted/45"
                          : "text-ink-muted",
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Transparansi Gaji & Unggulan Toggles */}
        <div className="space-y-1 border-t border-hairline pt-3.5">
          <label
            htmlFor={`${idPrefix}-has-salary-only`}
            className={cn(
              "flex min-h-[40px] cursor-pointer items-center justify-between gap-2 rounded-[10px] px-2 py-1 text-[13px] transition-colors lg:min-h-[34px]",
              query.hasSalaryOnly
                ? "bg-crimson-soft font-bold text-crimson"
                : "font-medium text-ink-secondary hover:bg-canvas-alt hover:text-ink",
            )}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <input
                id={`${idPrefix}-has-salary-only`}
                type="checkbox"
                checked={query.hasSalaryOnly}
                onChange={handleToggleHasSalary}
                className="h-4 w-4 rounded border-input-border accent-crimson"
              />
              <span className="truncate">Gaji Ditampilkan</span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-semibold">
              {typeof facets.withSalaryCount === "number" ? (
                <span
                  className={cn(
                    "tnum-strict",
                    facets.withSalaryCount === 0 ? "text-ink-muted/45" : "text-ink-muted",
                  )}
                >
                  {facets.withSalaryCount}
                </span>
              ) : null}
              <Wallet className="h-3.5 w-3.5 text-crimson" aria-hidden="true" />
            </span>
          </label>

          <label
            htmlFor={`${idPrefix}-featured-only`}
            className={cn(
              "flex min-h-[40px] cursor-pointer items-center justify-between gap-2 rounded-[10px] px-2 py-1 text-[13px] transition-colors lg:min-h-[34px]",
              query.featuredOnly
                ? "bg-accent-gap-soft font-bold text-accent-gap"
                : "font-medium text-ink-secondary hover:bg-canvas-alt hover:text-ink",
            )}
          >
            <span className="flex items-center gap-2.5">
              <input
                id={`${idPrefix}-featured-only`}
                type="checkbox"
                checked={query.featuredOnly}
                onChange={handleToggleFeatured}
                className="h-4 w-4 rounded border-input-border accent-crimson"
              />
              <span>Lowongan Unggulan</span>
            </span>
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-accent-gap" aria-hidden="true" />
          </label>
        </div>
      </div>
    );
  }

  function handleTabChange(nextTab: JobsSearchTab) {
    if (nextTab === activeTab) {
      return;
    }

    setIsMobileDrawerOpen(false);

    if (nextTab === "ai") {
      if (aiSearch.queryInput.trim().length === 0 && query.q.trim().length > 0) {
        aiSearch.setQueryInput(query.q.trim());
      }
      setActiveTab("ai");
      syncAiUrl(aiSearch.activeQuery);
      return;
    }

    setActiveTab("catalog");
    syncBrowserUrl(query, prefsExplicitlyOff);
  }

  return (
    <div className="space-y-3.5 sm:space-y-4">
      {/* Elevated Search Capsule */}
      <SearchCapsule
        activeTab={activeTab}
        onTabChange={handleTabChange}
        catalogValue={query.q}
        onCatalogSearchChange={handleSearchChange}
        onQuickPreset={handleQuickPreset}
        isCatalogLoading={isRefreshing}
        hideQuickPresets={isPreferenceActive || hasAnyActiveFilterOrSearch}
        aiValue={aiSearch.queryInput}
        onAiValueChange={aiSearch.handleQueryInputChange}
        onAiSubmit={aiSearch.submitSearch}
        onAiClear={aiSearch.handleClearQueryInput}
        onAiSamplePromptClick={aiSearch.handleSamplePromptClick}
        onAiRemoveChip={aiSearch.handleRemoveChip}
        onAiReset={aiSearch.handleResetWorkspace}
        detectedChips={aiSearch.detectedChips}
        relaxedFilters={aiSearch.searchResult?.relaxed ? aiSearch.searchResult.relaxedFilters : []}
        aiQuota={aiSearch.quota}
        creditBalance={aiSearch.creditBalance}
        nlSearchCost={nlSearchCost}
        aiDisabledMessage={aiDisabledMessage}
        isAiLoading={aiSearch.isLoading}
        aiValidationError={aiSearch.validationError}
        hasAiError={Boolean(aiSearch.errorState)}
        isAuthenticated={isAuthenticated}
        isVerifiedUser={isVerifiedUser}
        userEmail={userEmail}
      />

      <CreditConfirmDialog
        open={Boolean(aiSearch.pendingConfirmSearch)}
        title="Konfirmasi Pencarian Pintar AI"
        description={
          aiSearch.pendingConfirmSearch
            ? `Pencarian semantik untuk "${aiSearch.pendingConfirmSearch.query}" akan menggunakan ${nlSearchCost} kredit. Klik "Muat Lebih Banyak" dan ubah chip filter setelah hasil muncul tetap gratis.`
            : ""
        }
        costCredits={nlSearchCost}
        currentBalance={aiSearch.creditBalance}
        confirmLabel={`Temukan Loker (-${nlSearchCost} Kredit)`}
        allowSessionSkip
        onConfirm={aiSearch.confirmPendingSearch}
        onClose={aiSearch.cancelPendingSearch}
      />

      {activeTab === "ai" ? (
        <AiSearchResultsPanel
          isAuthenticated={isAuthenticated}
          isVerifiedUser={isVerifiedUser}
          userEmail={userEmail}
          aiQueryInput={aiSearch.queryInput}
          activeQuery={aiSearch.activeQuery}
          searchResult={aiSearch.searchResult}
          detectedChips={aiSearch.detectedChips}
          hasSearched={aiSearch.hasSearched}
          isLoading={aiSearch.isLoading}
          isLoadingMore={aiSearch.isLoadingMore}
          loadMoreError={aiSearch.loadMoreError}
          hasMore={aiSearch.hasMore}
          totalAvailable={aiSearch.totalAvailable}
          errorState={aiSearch.errorState}
          savedJobMap={savedJobMap}
          preferredSalaryMin={userJobPreferences?.preferredSalaryMin ?? null}
          nowMs={nowMs}
          onSavedChange={handleSavedChange}
          onRetry={aiSearch.handleRetry}
          onLoadMore={() => void aiSearch.loadMore()}
          onClearDetectedFilters={aiSearch.handleClearDetectedFilters}
          onReset={aiSearch.handleResetWorkspace}
          onSwitchToCatalog={() => handleTabChange("catalog")}
        />
      ) : (
        <>
          {/* Clean Editorial Cluster Tabs */}
          <div
            role="tablist"
            aria-label="Filter bidang karier"
            className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:flex-wrap md:gap-2 md:overflow-visible md:pb-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={query.cluster === "all"}
              onClick={() => handleClusterSelect("all")}
              className={cn(
                "inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[12px] border px-3.5 text-xs font-bold whitespace-nowrap transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson lg:min-h-[36px]",
                query.cluster === "all"
                  ? "border-crimson bg-gradient-to-br from-[#E70000] to-[#C50000] text-white shadow-[0_4px_12px_rgba(197,0,0,0.22)]"
                  : "border-hairline bg-surface text-ink-secondary hover:border-crimson-border hover:text-crimson",
              )}
            >
              <span>Semua</span>
              <span
                className={cn(
                  "tnum-strict rounded-full px-1.5 py-0.5 text-[10.5px]",
                  query.cluster === "all"
                    ? "bg-white/18 text-white"
                    : facets.totalActive === 0
                      ? "bg-canvas text-ink-muted/50"
                      : "bg-canvas text-ink-muted",
                )}
              >
                {facets.totalActive}
              </span>
            </button>

            {CATEGORY_CLUSTERS.map((cluster) => {
              const active = query.cluster === cluster;
              const count = facets.clusters[cluster] ?? 0;

              return (
                <button
                  key={cluster}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleClusterSelect(cluster)}
                  className={cn(
                    "inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[12px] border px-3.5 text-xs font-bold whitespace-nowrap transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson lg:min-h-[36px]",
                    active
                      ? "border-crimson bg-gradient-to-br from-[#E70000] to-[#C50000] text-white shadow-[0_4px_12px_rgba(197,0,0,0.22)]"
                      : "border-hairline bg-surface text-ink-secondary hover:border-crimson-border hover:text-crimson",
                  )}
                >
                  <span>{CLUSTER_META[cluster].label}</span>
                  <span
                    className={cn(
                      "tnum-strict rounded-full px-1.5 py-0.5 text-[10.5px]",
                      active
                        ? "bg-white/18 text-white"
                        : count === 0
                          ? "bg-canvas text-ink-muted/50"
                          : "bg-canvas text-ink-muted",
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Saved job preferences toggle bar or onboarding prompt (verified users) */}
          {isVerifiedUser && resolvedPrefs?.hasActionablePrefs ? (
            (() => {
              const {
                targetRoles: preferredRoles,
                targetCluster,
                targetCity,
                targetEmploymentTypes,
                targetExperienceLevels,
                targetHasSalaryOnly,
              } = resolvedPrefs;
              const preferredSalaryMin = userJobPreferences?.preferredSalaryMin ?? null;
              const isCustomized = !isPreferenceActive && hasAnyActiveFilterOrSearch;

              const summaryParts: string[] = [];
              if (targetCluster !== "all") {
                summaryParts.push(CLUSTER_META[targetCluster].label);
              } else if ((userJobPreferences?.preferredClusters?.length ?? 0) > 1) {
                summaryParts.push(
                  (userJobPreferences?.preferredClusters ?? [])
                    .map((item) => CLUSTER_META[item]?.label ?? item)
                    .join(" / "),
                );
              }
              if (targetEmploymentTypes.length > 0) {
                summaryParts.push(
                  targetEmploymentTypes
                    .map((item) => EMPLOYMENT_TYPE_LABELS[item] ?? item)
                    .join(" / "),
                );
              }
              if (targetExperienceLevels.length > 0) {
                summaryParts.push(
                  targetExperienceLevels
                    .map((item) => EXPERIENCE_LEVEL_SHORT_LABELS[item] ?? item)
                    .join(" / "),
                );
              }
              if (userJobPreferences?.preferredWorkMode) {
                summaryParts.push(WORK_MODE_LABELS[userJobPreferences.preferredWorkMode]);
              }
              if (targetCity) {
                summaryParts.push(targetCity);
              }
              if (targetHasSalaryOnly) {
                summaryParts.push("Info Gaji");
              }
              if (preferredSalaryMin !== null && preferredSalaryMin > 0) {
                const millions = preferredSalaryMin / 1_000_000;
                const formattedMillions = Number.isInteger(millions)
                  ? String(millions)
                  : millions.toFixed(1).replace(".", ",");
                summaryParts.push(
                  preferredSalaryMin >= 1_000_000
                    ? `Target ≥ Rp ${formattedMillions} jt`
                    : `Target ≥ Rp ${Math.round(preferredSalaryMin / 1_000)} rb`,
                );
              }
              if (summaryParts.length === 0 && preferredRoles.length > 0) {
                summaryParts.push(preferredRoles.join(", "));
              }

              return (
                <div
                  className={cn(
                    "flex flex-col gap-2.5 rounded-[16px] border px-3.5 py-2.5 text-xs shadow-card transition-colors sm:px-4 sm:py-3",
                    isPreferenceActive
                      ? "border-crimson-border bg-gradient-to-r from-crimson-soft via-white to-white"
                      : "border-hairline bg-white",
                  )}
                >
                  <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 items-center gap-2 text-ink-secondary">
                      <SlidersHorizontal
                        className="h-4 w-4 shrink-0 text-crimson"
                        aria-hidden="true"
                      />
                      <p className="min-w-0 truncate">
                        <span className="font-semibold text-ink">Preferensi kamu:</span>{" "}
                        <span className="text-ink-muted">{summaryParts.join(" · ")}</span>
                      </p>
                      {isCustomized ? (
                        <span className="hidden shrink-0 rounded-full border border-accent-gap-border bg-accent-gap-soft px-2 py-0.5 text-[10.5px] font-semibold text-accent-gap sm:inline-flex">
                          Disesuaikan
                        </span>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isPreferenceActive}
                        aria-label={
                          isPreferenceActive
                            ? "Matikan filter preferensi"
                            : "Aktifkan filter preferensi"
                        }
                        title={
                          isPreferenceActive
                            ? "Klik untuk mematikan filter preferensi dan melihat semua lowongan"
                            : "Klik untuk menerapkan filter preferensi kamu"
                        }
                        disabled={isRefreshing}
                        onClick={() => {
                          if (isPreferenceActive) {
                            handleDisablePreferences();
                          } else {
                            handleEnablePreferences();
                          }
                        }}
                        className={cn(
                          "inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson disabled:cursor-not-allowed disabled:opacity-60 lg:min-h-[34px]",
                          isPreferenceActive
                            ? "border-match-border bg-match-soft text-match hover:bg-[#BBF7D0]/60"
                            : "border-crimson-border bg-crimson-soft text-crimson hover:bg-crimson-tint",
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            "relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors",
                            isPreferenceActive ? "bg-match" : "bg-input-border",
                          )}
                        >
                          <span
                            className={cn(
                              "inline-block h-3 w-3 rounded-full bg-white shadow-xs transition-transform",
                              isPreferenceActive ? "translate-x-3.5" : "translate-x-0.5",
                            )}
                          />
                        </span>
                        <span>
                          {isPreferenceActive ? "Preferensi Aktif" : "Terapkan Preferensi"}
                        </span>
                      </button>

                      <Link
                        href="/profile?tab=preferensi"
                        prefetch={false}
                        className="inline-flex min-h-[44px] items-center px-2 text-xs font-semibold text-ink-muted hover:text-crimson hover:underline lg:min-h-[34px]"
                      >
                        Ubah
                      </Link>
                    </div>
                  </div>

                  {preferredRoles.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-1.5 border-t border-hairline pt-2">
                      <span className="text-[11px] font-medium text-ink-muted">
                        Posisi incaran:
                      </span>
                      {preferredRoles.map((role) => {
                        const roleLower = role.trim().toLowerCase();
                        const roleActive = query.roles.some(
                          (item) => item.trim().toLowerCase() === roleLower,
                        );
                        return (
                          <button
                            key={role}
                            type="button"
                            aria-pressed={roleActive}
                            disabled={isRefreshing}
                            onClick={() => {
                              const nextRoles = roleActive
                                ? query.roles.filter(
                                    (item) => item.trim().toLowerCase() !== roleLower,
                                  )
                                : normalizeCatalogRoles([...query.roles, role]);
                              void runCatalogFetch({
                                ...query,
                                roles: nextRoles,
                              });
                            }}
                            className={cn(
                              "inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-full border px-2.5 text-[11.5px] font-semibold transition-colors lg:min-h-[30px]",
                              roleActive
                                ? "border-crimson bg-crimson text-white"
                                : "border-hairline bg-surface-input text-ink-secondary hover:border-crimson-border hover:bg-crimson-soft hover:text-crimson",
                            )}
                          >
                            {roleActive ? (
                              <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                            ) : null}
                            <span>{role}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              );
            })()
          ) : isVerifiedUser &&
            userJobPreferences?.preferredSalaryMin !== null &&
            userJobPreferences?.preferredSalaryMin !== undefined &&
            userJobPreferences.preferredSalaryMin > 0 ? (
            (() => {
              const salaryMin = userJobPreferences.preferredSalaryMin;
              const millions = salaryMin / 1_000_000;
              const formattedMillions = Number.isInteger(millions)
                ? String(millions)
                : millions.toFixed(1).replace(".", ",");
              const salaryLabel =
                salaryMin >= 1_000_000
                  ? `Rp ${formattedMillions} jt`
                  : `Rp ${Math.round(salaryMin / 1_000)} rb`;

              return (
                <div className="flex flex-col justify-between gap-2 rounded-[16px] border border-hairline bg-white px-3.5 py-2.5 text-xs shadow-card sm:flex-row sm:items-center sm:px-4">
                  <div className="flex min-w-0 items-center gap-2 text-ink-secondary">
                    <Wallet className="h-4 w-4 shrink-0 text-crimson" aria-hidden="true" />
                    <p className="min-w-0">
                      <span className="font-semibold text-ink">Target gaji ≥ {salaryLabel}</span>{" "}
                      <span className="text-ink-muted">
                        (ditandai di kartu) · Tambah posisi atau kota agar katalog otomatis
                        tersaring.
                      </span>
                    </p>
                  </div>
                  <Link
                    href="/profile?tab=preferensi"
                    prefetch={false}
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1 font-bold text-crimson hover:underline lg:min-h-[34px]"
                  >
                    <span>Lengkapi Preferensi</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              );
            })()
          ) : isVerifiedUser && !isOnboardingDismissed ? (
            !personalized ? (
              <div className="flex flex-col justify-between gap-2.5 rounded-[16px] border border-crimson-border bg-crimson-soft px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:px-4">
                <div className="flex min-w-0 items-start gap-2 text-crimson-dark sm:items-center">
                  <Sparkles
                    className="mt-0.5 h-4 w-4 shrink-0 text-crimson sm:mt-0"
                    aria-hidden="true"
                  />
                  <p className="min-w-0">
                    <span className="font-bold text-crimson">Personalisasi katalogmu:</span> Atur
                    preferensi posisi &amp; kota agar katalog otomatis tersaring, atau unggah CV
                    untuk lihat skor kecocokan AI.
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <Link
                    href="/profile?tab=preferensi"
                    prefetch={false}
                    className="inline-flex min-h-[44px] items-center rounded-lg border border-crimson-border bg-white px-3 font-semibold text-crimson transition-colors hover:bg-crimson-tint/40 lg:min-h-[34px]"
                  >
                    Atur Preferensi
                  </Link>
                  <Link
                    href="/cv"
                    prefetch={false}
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-lg bg-crimson px-3 font-semibold text-white transition-colors hover:bg-crimson-bright lg:min-h-[34px]"
                  >
                    <span>Unggah CV</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    onClick={handleDismissOnboarding}
                    aria-label="Sembunyikan saran personalisasi"
                    className="inline-flex h-11 w-11 min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-lg text-crimson-dark transition-colors hover:bg-crimson-tint/60 lg:h-8 lg:w-8 lg:min-h-[32px] lg:min-w-[32px]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col justify-between gap-2 rounded-[16px] border border-hairline bg-white px-3.5 py-2.5 text-xs shadow-card sm:flex-row sm:items-center sm:px-4">
                <div className="flex min-w-0 items-center gap-2 text-ink-secondary">
                  <MapPin className="h-4 w-4 shrink-0 text-crimson" aria-hidden="true" />
                  <p className="min-w-0">
                    <span className="font-semibold text-ink">Belum ada preferensi kerja</span>{" "}
                    <span className="text-ink-muted">
                      · Atur posisi, kota, &amp; sistem kerja agar lowongan yang pas langsung tampil
                      otomatis.
                    </span>
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <Link
                    href="/profile?tab=preferensi"
                    prefetch={false}
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-crimson-border bg-crimson-soft px-3 font-semibold text-crimson transition-colors hover:bg-crimson-tint lg:min-h-[34px]"
                  >
                    <span>Atur Preferensi</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    onClick={handleDismissOnboarding}
                    aria-label="Sembunyikan saran preferensi"
                    className="inline-flex h-11 w-11 min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-canvas hover:text-ink lg:h-8 lg:w-8 lg:min-h-[32px] lg:min-w-[32px]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )
          ) : null}

          {/* Helpful prompt for verified users who already have actionable preferences but no CV yet */}
          {isVerifiedUser && hasActionablePrefs && !personalized && !isCvNudgeDismissed ? (
            <div className="flex flex-col justify-between gap-2 rounded-[16px] border border-crimson-border bg-crimson-soft px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:px-4">
              <div className="flex items-center gap-2 text-crimson-dark">
                <Sparkles className="h-4 w-4 shrink-0 text-crimson" aria-hidden="true" />
                <span>
                  Ingin melihat persentase kecocokan AI di setiap kartu lowongan? Unggah file PDF CV
                  di studio analisis.
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <Link
                  href="/cv"
                  prefetch={false}
                  className="inline-flex min-h-[44px] shrink-0 items-center font-bold text-crimson hover:underline lg:min-h-[34px]"
                >
                  Buka AI CV Review →
                </Link>
                <button
                  type="button"
                  onClick={handleDismissCvNudge}
                  aria-label="Sembunyikan ajakan unggah CV"
                  className="inline-flex h-11 w-11 min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-lg text-crimson-dark transition-colors hover:bg-crimson-tint/60 lg:h-8 lg:w-8 lg:min-h-[32px] lg:min-w-[32px]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : null}

          {/* Main Catalog Workspace: Sticky Desktop Sidebar + Results Column */}
          <div className="flex items-start gap-5 xl:gap-6">
            <aside
              aria-label="Panel filter lowongan"
              className="hidden shrink-0 space-y-4 lg:sticky lg:top-20 lg:block lg:w-[258px] wide:w-[268px]"
            >
              <div className="tracker-kanban-scroll max-h-[calc(100vh-12rem)] overflow-y-auto rounded-[20px] border border-hairline bg-surface p-4 shadow-card">
                {renderFilterPanelContent("desktop")}
              </div>

              {/* Visual Sidebar CV AI Card (matching prototype ki-rail-promo with photo) */}
              <div className="flex flex-col gap-2.5 overflow-hidden rounded-[18px] border border-white/12 bg-[#141414] bg-[radial-gradient(240px_160px_at_95%_5%,rgba(231,0,0,0.34),transparent_70%)] p-[14px_15px] text-[#FFFDEF] shadow-elevated">
                {/* biome-ignore lint/performance/noImgElement: static local asset matching prototype ki-rail-promo */}
                <img
                  src="/images/genz-ai-search.jpg"
                  alt="Cek kesiapan CV sebelum melamar"
                  loading="lazy"
                  className="block h-[112px] w-full rounded-[12px] border border-white/16 object-cover"
                />
                <div>
                  <span className="mb-1 inline-block text-[10px] font-extrabold tracking-[0.06em] text-[#FF6B6B] uppercase">
                    ANALISIS CV AI
                  </span>
                  <strong className="block text-[14px] font-extrabold leading-[1.3] text-[#FFFDEF]">
                    Cek kesiapan CV sebelum melamar.
                  </strong>
                  <p className="mt-1 text-xs leading-[1.45] text-white/78">
                    Nilai 4 bagian + saran perbaikan PDF &amp; Canva.
                  </p>
                </div>
                <Link
                  href="/cv"
                  prefetch={false}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#E70000] px-3.5 py-[9px] text-[12.5px] font-extrabold text-[#FFFDEF] transition-all hover:-translate-y-[1px] hover:bg-[#C50000]"
                >
                  <span>Cek CV Gratis</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </aside>

            <div className="min-w-0 flex-1 space-y-3.5">
              {/* Clean Lightweight Feed Toolbar (No Heavy Box Nesting) */}
              <div className="flex flex-col gap-3 border-b border-hairline pb-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                  <p className="w-full text-[13px] font-semibold text-ink-muted sm:w-auto">
                    {knownFilteredTotal !== null ? (
                      <>
                        Menampilkan{" "}
                        <span className="tnum-strict font-extrabold text-ink">{jobs.length}</span>{" "}
                        dari{" "}
                        <span className="tnum-strict font-extrabold text-ink">
                          {knownFilteredTotal}
                        </span>{" "}
                        lowongan aktif
                      </>
                    ) : (
                      <>
                        Menampilkan{" "}
                        <span className="tnum-strict font-extrabold text-ink">{jobs.length}</span>
                        {hasNextPage ? "+" : ""} lowongan sesuai filter
                      </>
                    )}
                  </p>

                  {activeChips.map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => handleRemoveFilter(chip.removal)}
                      aria-label={`Hapus filter ${chip.label}`}
                      className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-[10px] border border-crimson-border bg-crimson-soft px-2.5 text-[11.5px] font-bold text-crimson transition-colors hover:bg-crimson hover:text-white lg:min-h-[30px]"
                    >
                      <span>{chip.label}</span>
                      <X className="h-3 w-3 shrink-0" aria-hidden="true" />
                    </button>
                  ))}

                  {activeChips.length > 1 ? (
                    <button
                      type="button"
                      onClick={handleResetAll}
                      className="inline-flex min-h-[36px] cursor-pointer items-center px-2 text-xs font-bold text-ink-muted underline-offset-2 hover:text-crimson hover:underline lg:min-h-[30px] lg:px-1.5"
                    >
                      Reset
                    </button>
                  ) : null}
                </div>

                <div className="flex shrink-0 items-center justify-between gap-2.5 sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setIsMobileDrawerOpen(true)}
                    className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[10px] border border-hairline bg-surface px-3.5 text-xs font-bold text-ink shadow-xs transition-colors hover:border-crimson hover:text-crimson focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson lg:hidden"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5 text-crimson" aria-hidden="true" />
                    <span>Filter</span>
                    {activeFilterCount > 0 ? (
                      <span className="tnum-strict inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-crimson px-1.5 text-[11px] font-bold text-white">
                        {activeFilterCount}
                      </span>
                    ) : null}
                  </button>

                  <div className="flex min-w-0 flex-1 items-center justify-end gap-2 sm:flex-initial">
                    <label
                      htmlFor="catalog-sort-select"
                      className="sr-only sm:not-sr-only sm:inline-flex sm:items-center sm:gap-1.5 sm:text-xs sm:font-bold sm:text-ink-muted"
                    >
                      <ArrowUpDown className="h-3.5 w-3.5 text-crimson" aria-hidden="true" />
                      <span>Urutkan:</span>
                    </label>
                    <select
                      id="catalog-sort-select"
                      value={query.sort}
                      onChange={(event) =>
                        handleSortChange(event.target.value as CatalogSortOption)
                      }
                      className="h-10 min-h-[42px] w-full min-w-0 cursor-pointer rounded-[10px] border border-hairline bg-surface pl-3 pr-8 text-xs font-bold text-ink shadow-xs focus:border-crimson focus:outline-none focus:ring-2 focus:ring-crimson/15 sm:w-auto lg:h-9 lg:min-h-[36px]"
                    >
                      {getVisibleSortGroups(showMatchSortOption).map((group) => (
                        <optgroup key={group.id} label={group.label}>
                          {group.options.map((optionValue) => (
                            <option key={optionValue} value={optionValue}>
                              {SORT_LABELS[optionValue]}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Mobile-First Architectural Status Alert Card (Centered Focal Layout on Mobile -> Horizontal Bar on Desktop) */}
              {errorMessage ? (
                <div
                  role="alert"
                  className="relative overflow-hidden rounded-[22px] bg-surface p-5 shadow-[0_12px_32px_rgba(20,20,20,0.06)] ring-1 ring-hairline sm:p-6"
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-12 left-1/2 h-32 w-56 -translate-x-1/2 rounded-full bg-crimson-soft/90 blur-2xl sm:top-1/2 sm:-left-10 sm:h-36 sm:w-36 sm:translate-x-0 sm:-translate-y-1/2"
                  />

                  <div className="relative z-10 flex flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:justify-between sm:gap-5 sm:text-left">
                    <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start sm:gap-4">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[15px] bg-gradient-to-br from-[#E70000] to-[#C50000] text-white shadow-[0_8px_18px_rgba(197,0,0,0.24)] ring-4 ring-crimson-soft sm:ring-0">
                        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-crimson-soft px-2.5 py-0.5 text-[10.5px] font-extrabold tracking-[0.06em] text-crimson uppercase">
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-crimson-bright"
                            aria-hidden="true"
                          />
                          Sinkronisasi Katalog
                        </span>
                        <h3 className="mt-2 text-[16.5px] font-extrabold leading-snug tracking-[-0.02em] text-ink sm:mt-1.5 sm:text-base">
                          Daftar lowongan belum dapat dimuat
                        </h3>
                        <p className="mx-auto mt-1.5 max-w-[32ch] text-[13.5px] leading-relaxed text-ink-muted sm:mx-0 sm:mt-1 sm:max-w-xl sm:text-sm">
                          {errorMessage}
                        </p>
                      </div>
                    </div>

                    <div className="w-full shrink-0 border-t border-hairline/80 pt-3.5 sm:w-auto sm:border-t-0 sm:pt-0">
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => void runCatalogFetch(query)}
                        className="h-11 w-full rounded-[12px] bg-gradient-to-br from-[#E70000] to-[#C50000] px-5 text-[13px] font-extrabold shadow-[0_8px_18px_rgba(197,0,0,0.22)] hover:from-[#C50000] hover:to-[#9E0000] sm:h-10 sm:w-auto sm:rounded-[11px] sm:px-4.5 sm:text-xs"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Coba Lagi</span>
                      </Button>
                    </div>
                  </div>
                </div>
              ) : null}
              {isRefreshing && jobs.length === 0 ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <JobCardSkeleton />
                  <JobCardSkeleton />
                  <JobCardSkeleton />
                  <JobCardSkeleton />
                  <JobCardSkeleton />
                  <JobCardSkeleton />
                </div>
              ) : !isRefreshing && jobs.length === 0 && !errorMessage ? (
                <CatalogEmptyState
                  query={query}
                  isPreferenceActive={isPreferenceActive}
                  onDisablePreferences={hasActionablePrefs ? handleDisablePreferences : undefined}
                  onClearCity={() => handleSelectCity("")}
                  onRemoveFilter={handleRemoveFilter}
                  onResetAll={handleResetAll}
                />
              ) : jobs.length > 0 ? (
                <>
                  <div
                    aria-busy={isRefreshing}
                    className={cn(
                      "grid grid-cols-1 gap-4 transition-opacity duration-150 md:grid-cols-2",
                      isRefreshing ? "pointer-events-none opacity-65" : "opacity-100",
                    )}
                  >
                    {jobs.map((job) => (
                      <MonogramJobCard
                        key={job.id}
                        job={job}
                        nowMs={nowMs}
                        savedApplication={savedJobMap[job.id] ?? null}
                        canBookmark={isVerifiedUser}
                        bookmarkLoginHref={
                          !isAuthenticated ? `/login?next=/jobs/${job.id}` : "/verify-email"
                        }
                        preferredSalaryMin={userJobPreferences?.preferredSalaryMin ?? null}
                        onSavedChange={handleSavedChange}
                      />
                    ))}
                  </div>

                  {/* Keyset Pagination Footer */}
                  <div className="flex flex-col items-center justify-between gap-3 rounded-[16px] border border-hairline bg-white px-4 py-4 shadow-card sm:flex-row">
                    <p className="text-xs font-medium text-ink-muted">
                      {knownFilteredTotal !== null ? (
                        <>
                          Menampilkan{" "}
                          <span className="tnum-strict font-bold text-ink">{jobs.length}</span> dari{" "}
                          <span className="tnum-strict font-bold text-ink">
                            {knownFilteredTotal}
                          </span>{" "}
                          lowongan
                        </>
                      ) : (
                        <>
                          Menampilkan{" "}
                          <span className="tnum-strict font-bold text-ink">{jobs.length}</span>{" "}
                          lowongan
                        </>
                      )}
                      {!hasNextPage ? " · Semua hasil yang cocok sudah ditampilkan" : ""}
                    </p>

                    {hasNextPage && nextCursor ? (
                      <Button
                        variant="secondary"
                        size="md"
                        onClick={() => void handleLoadMore()}
                        disabled={isLoadingMore || isRefreshing}
                        className="min-h-[44px] w-full sm:w-auto"
                      >
                        {isLoadingMore ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            <span>Memuat Lowongan…</span>
                          </>
                        ) : (
                          <span>Muat Lebih Banyak</span>
                        )}
                      </Button>
                    ) : null}
                  </div>
                </>
              ) : null}
            </div>
          </div>

          {/* Mobile Filter Drawer */}
          {isMobileDrawerOpen && typeof document !== "undefined"
            ? createPortal(
                <div className="fixed inset-0 z-[60] flex justify-end lg:hidden">
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="Tutup panel filter"
                    onClick={() => setIsMobileDrawerOpen(false)}
                    className="fixed inset-0 bg-obsidian/40 backdrop-blur-[1px]"
                  />

                  <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Filter lowongan"
                    className="relative z-10 flex h-full w-full max-w-[340px] flex-col bg-white shadow-proof"
                  >
                    <div className="flex h-16 items-center justify-between border-b border-hairline px-4">
                      <div className="flex items-center gap-2">
                        <SlidersHorizontal className="h-4 w-4 text-crimson" aria-hidden="true" />
                        <span className="text-base font-bold text-ink">Filter Lowongan</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsMobileDrawerOpen(false)}
                        aria-label="Tutup panel filter"
                        className="inline-flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-ink-secondary hover:bg-canvas"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </div>

                    <div className="flex-1 overflow-y-auto px-4 pt-4 pb-8">
                      {renderFilterPanelContent("mobile")}
                    </div>

                    <div className="flex items-center gap-2.5 border-t border-hairline bg-surface-input p-4 shadow-[0_-6px_16px_rgba(20,20,20,0.06)]">
                      {activeFilterCount > 0 ? (
                        <Button
                          variant="secondary"
                          size="lg"
                          onClick={handleClearSidebarFilters}
                          className="min-h-[44px] flex-1"
                        >
                          Reset
                        </Button>
                      ) : null}
                      <Button
                        variant="primary"
                        size="lg"
                        onClick={() => setIsMobileDrawerOpen(false)}
                        className="min-h-[44px] flex-1 gap-1"
                      >
                        <span>Lihat Hasil</span>
                        <span className="tnum-strict">({jobs.length})</span>
                      </Button>
                    </div>
                  </div>
                </div>,
                document.body,
              )
            : null}
        </>
      )}
    </div>
  );
}
