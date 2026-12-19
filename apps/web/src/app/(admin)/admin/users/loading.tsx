import { SkeletonBox } from "@/components/ui/Skeleton";

export default function AdminUsersLoading() {
  return (
    <div className="space-y-6">
      <section className="rounded-[22px] border border-hairline bg-surface p-5 shadow-card tablet:p-6">
        <div className="space-y-3">
          <SkeletonBox className="h-5 w-44 rounded-full" />
          <SkeletonBox className="h-8 w-96 max-w-full" />
          <SkeletonBox className="h-4 w-80 max-w-full" />
        </div>
      </section>
      <div className="grid grid-cols-2 gap-3 tablet:grid-cols-3 xl:grid-cols-6">
        <SkeletonBox className="h-24 rounded-[16px]" />
        <SkeletonBox className="h-24 rounded-[16px]" />
        <SkeletonBox className="h-24 rounded-[16px]" />
        <SkeletonBox className="h-24 rounded-[16px]" />
        <SkeletonBox className="h-24 rounded-[16px]" />
        <SkeletonBox className="h-24 rounded-[16px]" />
      </div>
      <SkeletonBox className="h-20 rounded-[20px]" />
      <SkeletonBox className="h-96 rounded-[20px]" />
    </div>
  );
}
