import { PortalHealthSkeleton, SkeletonBox } from "@/components/ui/Skeleton";
import { PORTAL_KEYS } from "@/lib/catalog/format";

export default function AdminScraperLoading() {
  return (
    <div className="space-y-6">
      <section className="rounded-[22px] border border-hairline bg-surface p-5 shadow-card tablet:p-6">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div className="max-w-2xl space-y-2.5">
            <SkeletonBox className="h-5 w-40 rounded-full" />
            <SkeletonBox className="h-8 w-72 sm:w-96" />
            <SkeletonBox className="h-4 w-80 max-w-full" />
          </div>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <SkeletonBox className="h-11 w-full rounded-full sm:w-44" />
            <SkeletonBox className="h-11 w-full rounded-full sm:w-40" />
          </div>
        </div>
      </section>

      <section aria-label="Memuat dasbor admin" className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <SkeletonBox className="h-28 rounded-[18px]" />
          <SkeletonBox className="h-28 rounded-[18px]" />
          <SkeletonBox className="h-28 rounded-[18px]" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PORTAL_KEYS.map((portalKey) => (
            <PortalHealthSkeleton key={portalKey} />
          ))}
        </div>

        <div className="rounded-[20px] border border-hairline bg-surface p-6 shadow-card">
          <div className="space-y-3">
            <SkeletonBox className="h-12 w-full rounded-xl" />
            <SkeletonBox className="h-12 w-full rounded-xl" />
            <SkeletonBox className="h-12 w-full rounded-xl" />
          </div>
        </div>
      </section>
    </div>
  );
}
