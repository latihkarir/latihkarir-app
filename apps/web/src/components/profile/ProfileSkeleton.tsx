import { SkeletonBox } from "@/components/ui/Skeleton";

export function ProfileSkeleton() {
  return (
    <div className="min-h-[calc(100vh-144px)] bg-canvas">
      <section className="mx-auto w-full max-w-[1440px] space-y-5 px-4 py-5 tablet:px-6">
        {/* Profile Hero Header Skeleton */}
        <div className="rounded-[24px] border border-hairline bg-surface p-5 shadow-card tablet:p-6">
          <div className="flex flex-col justify-between gap-4 tablet:flex-row tablet:items-center">
            <div className="flex items-center gap-4">
              <SkeletonBox className="h-14 w-14 shrink-0 rounded-[16px]" />
              <div className="space-y-2">
                <SkeletonBox className="h-6 w-48" />
                <SkeletonBox className="h-4 w-64" />
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <SkeletonBox className="h-10 w-32 rounded-full" />
              <SkeletonBox className="h-10 w-40 rounded-full" />
            </div>
          </div>
        </div>

        {/* 2-Column Master-Detail Skeleton */}
        <div className="grid grid-cols-1 gap-6 desktop:grid-cols-12">
          <div className="space-y-4 desktop:col-span-4">
            <div className="rounded-[20px] border border-hairline bg-surface p-3 shadow-card">
              <div className="grid grid-cols-2 gap-1.5 desktop:grid-cols-1">
                <SkeletonBox className="h-12 w-full rounded-[14px]" />
                <SkeletonBox className="h-12 w-full rounded-[14px]" />
                <SkeletonBox className="h-12 w-full rounded-[14px]" />
                <SkeletonBox className="h-12 w-full rounded-[14px]" />
              </div>
            </div>

            <div className="rounded-[20px] border border-hairline bg-surface p-5 shadow-card">
              <SkeletonBox className="h-4 w-36" />
              <SkeletonBox className="mt-3 h-14 w-full rounded-[12px]" />
              <SkeletonBox className="mt-3 h-9 w-full rounded-full" />
            </div>

            <div className="rounded-[20px] border border-hairline bg-surface p-5 shadow-card">
              <SkeletonBox className="h-4 w-32" />
              <div className="mt-3 space-y-3">
                <SkeletonBox className="h-10 w-full rounded-[12px]" />
                <SkeletonBox className="h-10 w-full rounded-[12px]" />
              </div>
            </div>
          </div>

          <div className="space-y-5 desktop:col-span-8">
            <div className="rounded-[22px] border border-hairline bg-surface p-6 shadow-card">
              <SkeletonBox className="h-5 w-44" />
              <SkeletonBox className="mt-2 h-4 w-72" />
              <div className="mt-5 space-y-4">
                <SkeletonBox className="h-11 w-full rounded-[12px]" />
                <SkeletonBox className="h-11 w-full rounded-[12px]" />
                <SkeletonBox className="h-11 w-40 rounded-full" />
              </div>
            </div>

            <div className="rounded-[22px] border border-hairline bg-surface p-6 shadow-card">
              <SkeletonBox className="h-5 w-48" />
              <SkeletonBox className="mt-2 h-4 w-80" />
              <div className="mt-5 space-y-4">
                <SkeletonBox className="h-11 w-full rounded-[12px]" />
                <SkeletonBox className="h-11 w-44 rounded-full" />
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
