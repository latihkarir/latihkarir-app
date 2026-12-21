import { SkeletonBox } from "@/components/ui/Skeleton";

export default function AdminAiUsageLoading() {
  return (
    <div className="space-y-6">
      <section className="rounded-[22px] border border-hairline bg-surface p-5 shadow-card tablet:p-6">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div className="max-w-2xl space-y-2.5">
            <SkeletonBox className="h-5 w-44 rounded-full" />
            <SkeletonBox className="h-8 w-72 sm:w-96" />
            <SkeletonBox className="h-4 w-80 max-w-full" />
          </div>
          <SkeletonBox className="h-10 w-32 rounded-full" />
        </div>
      </section>

      <section aria-label="Memuat monitoring AI" className="space-y-6">
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <SkeletonBox className="h-28 rounded-[18px]" />
          <SkeletonBox className="h-28 rounded-[18px]" />
          <SkeletonBox className="h-28 rounded-[18px]" />
          <SkeletonBox className="h-28 rounded-[18px]" />
        </div>

        <SkeletonBox className="h-64 rounded-[20px]" />
        <SkeletonBox className="h-72 rounded-[20px]" />
      </section>
    </div>
  );
}
