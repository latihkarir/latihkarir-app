import { CatalogSectionSkeleton } from "@/components/catalog/CatalogSkeletons";
import { SkeletonBox } from "@/components/ui/Skeleton";

export default function JobsCatalogLoading() {
  return (
    <div className="bg-canvas-alt">
      <section className="border-b border-hairline bg-surface">
        <div className="mx-auto flex w-full max-w-[1440px] flex-col justify-between gap-3.5 px-4 py-5 sm:flex-row sm:items-end tablet:px-6 desktop:px-10">
          <div className="max-w-2xl space-y-3">
            <SkeletonBox className="h-6 w-44 rounded-full" />
            <SkeletonBox className="h-8 w-80 max-w-full sm:h-9 sm:w-[440px]" />
            <SkeletonBox className="h-4 w-72 max-w-full sm:w-[400px]" />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <SkeletonBox className="h-10 w-32 rounded-full" />
            <SkeletonBox className="h-10 w-36 rounded-full" />
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-[1440px] px-4 py-5 tablet:px-6 desktop:px-10">
        <CatalogSectionSkeleton />
      </section>
    </div>
  );
}
