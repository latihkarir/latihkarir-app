import { SkeletonBox } from "@/components/ui/Skeleton";

export default function AdminOverviewLoading() {
  return (
    <div className="space-y-6">
      <section className="rounded-[22px] border border-hairline bg-surface p-5 shadow-card tablet:p-6">
        <div className="space-y-3">
          <SkeletonBox className="h-5 w-44 rounded-full" />
          <SkeletonBox className="h-8 w-96 max-w-full" />
          <SkeletonBox className="h-4 w-80 max-w-full" />
        </div>
      </section>
      <div className="grid grid-cols-2 gap-3.5 tablet:grid-cols-3 desktop:grid-cols-4">
        <SkeletonBox className="h-28 rounded-[18px]" />
        <SkeletonBox className="h-28 rounded-[18px]" />
        <SkeletonBox className="h-28 rounded-[18px]" />
        <SkeletonBox className="h-28 rounded-[18px]" />
      </div>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <SkeletonBox className="h-80 rounded-[20px] xl:col-span-7" />
        <SkeletonBox className="h-80 rounded-[20px] xl:col-span-5" />
      </div>
    </div>
  );
}
