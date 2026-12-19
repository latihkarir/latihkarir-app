import { AiSearchCardSkeleton } from "@/components/search/AiSearchSkeletons";
import { SkeletonBox } from "@/components/ui/Skeleton";

export default function AiSearchLoading() {
  return (
    <div
      role="status"
      aria-label="Memuat ruang pencarian pintar AI"
      className="min-h-[calc(100vh-144px)] bg-canvas-alt"
    >
      <section className="border-b border-hairline bg-surface">
        <div className="mx-auto flex w-full max-w-[1440px] flex-col justify-between gap-4 px-4 py-5 sm:flex-row sm:items-end tablet:px-6 desktop:px-10">
          <div className="max-w-2xl space-y-3">
            <SkeletonBox className="h-6 w-40 rounded-full" />
            <SkeletonBox className="h-8 w-80 max-w-full sm:h-9 sm:w-[460px]" />
            <SkeletonBox className="h-4 w-72 max-w-full sm:w-[420px]" />
          </div>

          <SkeletonBox className="h-10 w-36 rounded-full" />
        </div>
      </section>

      <section className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-5 tablet:px-6 desktop:px-10">
        <div className="rounded-[20px] border border-hairline bg-surface p-4 shadow-capsule sm:p-5">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
            <SkeletonBox className="h-10 w-64 rounded-full" />
            <SkeletonBox className="h-4 w-44" />
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <SkeletonBox className="h-11 flex-1 rounded-[12px]" />
            <SkeletonBox className="h-11 w-full rounded-full sm:w-40" />
          </div>

          <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-hairline pt-3.5">
            <SkeletonBox className="h-4 w-28" />
            <SkeletonBox className="h-8 w-44 rounded-full" />
            <SkeletonBox className="h-8 w-48 rounded-full" />
            <SkeletonBox className="h-8 w-40 rounded-full" />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:grid-cols-3">
          <AiSearchCardSkeleton />
          <AiSearchCardSkeleton />
          <AiSearchCardSkeleton />
          <AiSearchCardSkeleton />
          <AiSearchCardSkeleton />
          <AiSearchCardSkeleton />
        </div>
      </section>
    </div>
  );
}
