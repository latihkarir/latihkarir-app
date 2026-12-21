import { SkeletonBox } from "@/components/ui/Skeleton";

export default function AdminAuditLogsLoading() {
  return (
    <div className="space-y-6">
      <section className="rounded-[22px] border border-hairline bg-surface p-5 shadow-card tablet:p-6">
        <div className="space-y-3">
          <SkeletonBox className="h-5 w-40 rounded-full" />
          <SkeletonBox className="h-8 w-80 max-w-full" />
          <SkeletonBox className="h-4 w-72 max-w-full" />
        </div>
      </section>
      <SkeletonBox className="h-20 rounded-[20px]" />
      <SkeletonBox className="h-96 rounded-[20px]" />
    </div>
  );
}
