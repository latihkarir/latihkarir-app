import { JobCardSkeleton, PortalHealthSkeleton, SkeletonBox } from "@/components/ui/Skeleton";
import { PORTAL_KEYS } from "@/lib/catalog/format";

export function CatalogSectionSkeleton() {
  return (
    <div role="status" aria-label="Memuat katalog lowongan" className="space-y-6">
      <div className="rounded-[20px] border border-hairline bg-surface p-4 shadow-card">
        <div className="flex flex-wrap gap-2">
          <SkeletonBox className="h-9 w-36 rounded-full" />
          <SkeletonBox className="h-9 w-36 rounded-full" />
        </div>
        <div className="mt-3 flex gap-2">
          <SkeletonBox className="h-11 flex-1 rounded-[12px]" />
          <SkeletonBox className="h-11 w-32 rounded-full" />
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-hidden">
        {["all", "it", "data", "ux", "mkt", "ops"].map((slot) => (
          <SkeletonBox key={slot} className="h-10 w-32 shrink-0 rounded-full" />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:grid-cols-3">
        {["c1", "c2", "c3", "c4", "c5", "c6"].map((slot) => (
          <JobCardSkeleton key={slot} />
        ))}
      </div>
    </div>
  );
}

export function JobCopilotSidebarSkeleton() {
  return (
    <div role="status" aria-label="Memuat asisten karier AI" className="space-y-4">
      <div className="rounded-[22px] border border-obsidian-700 bg-obsidian p-6 shadow-proof">
        <SkeletonBox className="h-5 w-32 rounded-full bg-white/15" />
        <SkeletonBox className="mt-4 h-10 w-24 bg-white/15" />
        <div className="mt-5 space-y-3">
          <SkeletonBox className="h-3 w-full bg-white/12" />
          <SkeletonBox className="h-3 w-4/5 bg-white/12" />
          <SkeletonBox className="h-3 w-3/4 bg-white/12" />
        </div>
      </div>

      <div className="rounded-[20px] border border-hairline bg-surface p-6 shadow-card">
        <SkeletonBox className="h-5 w-40" />
        <SkeletonBox className="mt-3 h-20 w-full" />
      </div>
    </div>
  );
}

export function JobDetailSkeleton() {
  return (
    <section
      aria-label="Memuat detail lowongan"
      className="mx-auto w-full max-w-[1440px] px-4 py-6 tablet:px-6 desktop:px-10"
    >
      <SkeletonBox className="mb-5 h-5 w-48" />
      <div className="rounded-[22px] border border-hairline bg-surface p-6 shadow-card">
        <SkeletonBox className="h-8 w-2/3" />
        <SkeletonBox className="mt-3 h-4 w-1/3" />
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <SkeletonBox className="h-16 rounded-[14px]" />
          <SkeletonBox className="h-16 rounded-[14px]" />
          <SkeletonBox className="h-16 rounded-[14px]" />
        </div>
      </div>

      <div className="mt-6 grid gap-6 desktop:grid-cols-[minmax(0,1fr)_390px]">
        <div className="rounded-[22px] border border-hairline bg-surface p-6 shadow-card space-y-4">
          <SkeletonBox className="h-5 w-44" />
          <SkeletonBox className="h-24 w-full" />
          <SkeletonBox className="h-5 w-48" />
          <SkeletonBox className="h-32 w-full" />
        </div>
        <JobCopilotSidebarSkeleton />
      </div>
    </section>
  );
}

export function StatusPageSkeleton() {
  return (
    <section
      aria-label="Memuat status portal"
      className="mx-auto w-full max-w-[1440px] px-4 py-8 tablet:px-6 desktop:px-10"
    >
      <div className="grid grid-cols-2 gap-3 tablet:grid-cols-3">
        <SkeletonBox className="col-span-2 h-28 rounded-[18px] tablet:col-span-1" />
        <SkeletonBox className="h-28 rounded-[18px]" />
        <SkeletonBox className="h-28 rounded-[18px]" />
      </div>
      <div className="mt-6 grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:grid-cols-3">
        {PORTAL_KEYS.map((key) => (
          <PortalHealthSkeleton key={key} />
        ))}
      </div>
    </section>
  );
}
