import { SkeletonBox } from "@/components/ui/Skeleton";

const SKELETON_COLUMNS = ["saved", "applied", "interview", "offer", "rejected"] as const;
const SKELETON_KPIS = ["total", "applied", "interview", "offer"] as const;

export function TrackerSkeleton() {
  return (
    <div
      role="status"
      aria-label="Memuat pelacak lamaran kerja"
      className="min-h-[calc(100vh-144px)] bg-canvas"
    >
      <section className="mx-auto w-full max-w-[1440px] space-y-4 px-4 py-5 tablet:px-6">
        {/* Unified 2-Column Workspace Hero Skeleton */}
        <div className="rounded-[24px] border border-hairline bg-surface p-5 shadow-card tablet:p-6 desktop:grid desktop:grid-cols-[minmax(0,1fr)_340px] desktop:gap-6">
          <div className="space-y-5">
            <div className="space-y-2.5">
              <SkeletonBox className="h-3.5 w-44 rounded-full" />
              <SkeletonBox className="h-8 w-64 rounded-lg" />
              <SkeletonBox className="h-4 w-96 max-w-full rounded-md" />
            </div>
            <div className="grid grid-cols-2 gap-2.5 tablet:grid-cols-4">
              {SKELETON_KPIS.map((key) => (
                <div
                  key={key}
                  className="rounded-[16px] border border-hairline bg-canvas/60 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <SkeletonBox className="h-3.5 w-10" />
                    <SkeletonBox className="h-6 w-8" />
                  </div>
                  <SkeletonBox className="mt-2 h-4 w-20" />
                  <SkeletonBox className="mt-1 h-3 w-24" />
                </div>
              ))}
            </div>
          </div>
          <div className="mt-4 rounded-[18px] border border-hairline bg-cream/60 p-4 desktop:mt-0">
            <SkeletonBox className="h-3.5 w-32" />
            <SkeletonBox className="mt-2 h-6 w-44" />
            <SkeletonBox className="mt-3 h-2.5 w-full rounded-full" />
            <SkeletonBox className="mt-4 h-16 w-full rounded-[12px]" />
          </div>
        </div>

        {/* Toolbar Skeleton */}
        <div className="rounded-[18px] border border-hairline bg-surface p-3.5 shadow-card">
          <div className="flex flex-col gap-3 desktop:flex-row desktop:items-center desktop:justify-between">
            <SkeletonBox className="h-10 w-full rounded-full desktop:max-w-sm" />
            <SkeletonBox className="h-10 w-full rounded-full desktop:w-[460px]" />
          </div>
          <div className="mt-3 flex gap-2 border-t border-hairline pt-3">
            <SkeletonBox className="h-8 w-20 rounded-full" />
            <SkeletonBox className="h-8 w-24 rounded-full" />
            <SkeletonBox className="h-8 w-20 rounded-full" />
            <SkeletonBox className="h-8 w-24 rounded-full" />
          </div>
        </div>

        {/* 5-Column Kanban Skeleton */}
        <div className="grid grid-cols-1 gap-3.5 tablet:grid-cols-2 desktop:grid-cols-5">
          {SKELETON_COLUMNS.map((col) => (
            <div
              key={col}
              className="min-h-[320px] overflow-hidden rounded-[18px] border border-hairline bg-surface/75 shadow-card"
            >
              <SkeletonBox className="h-[3px] w-full rounded-none" />
              <div className="p-3">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="space-y-1.5">
                    <SkeletonBox className="h-3.5 w-24" />
                    <SkeletonBox className="h-3 w-32" />
                  </div>
                  <SkeletonBox className="h-6 w-8 rounded-full" />
                </div>

                <div className="space-y-2.5">
                  <div className="rounded-[14px] border border-hairline bg-surface p-3 shadow-card">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <SkeletonBox className="h-7 w-7 shrink-0 rounded-[8px]" />
                        <SkeletonBox className="h-3.5 w-24" />
                      </div>
                      <SkeletonBox className="h-5 w-10 rounded-full" />
                    </div>
                    <SkeletonBox className="mt-2.5 h-4 w-11/12" />
                    <SkeletonBox className="mt-2 h-3 w-3/4" />
                    <div className="mt-3 border-t border-hairline pt-2.5">
                      <SkeletonBox className="h-8 w-full rounded-full" />
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <SkeletonBox className="h-7 w-24 rounded-full" />
                        <div className="flex gap-1">
                          <SkeletonBox className="h-7 w-7 rounded-full" />
                          <SkeletonBox className="h-7 w-7 rounded-full" />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
