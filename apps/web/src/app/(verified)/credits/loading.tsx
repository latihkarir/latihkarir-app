import { SkeletonBox } from "@/components/ui/Skeleton";

export default function VerifiedCreditsLoading() {
  return (
    <div className="bg-canvas-alt pb-14">
      <section className="border-b border-hairline bg-surface">
        <div className="mx-auto w-full max-w-[1440px] px-4 py-6 tablet:px-6 desktop:px-10">
          <SkeletonBox className="h-56 w-full rounded-[22px]" />
        </div>
      </section>
      <div className="mx-auto mt-6 w-full max-w-[1440px] space-y-6 px-4 tablet:px-6 desktop:px-10">
        <div className="grid grid-cols-1 gap-4 tablet:grid-cols-3">
          <SkeletonBox className="h-44 rounded-[20px]" />
          <SkeletonBox className="h-44 rounded-[20px]" />
          <SkeletonBox className="h-44 rounded-[20px]" />
        </div>
        <SkeletonBox className="h-64 rounded-[20px]" />
      </div>
    </div>
  );
}
