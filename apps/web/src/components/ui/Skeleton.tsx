import type { HTMLAttributes } from "react";
import { cn } from "./cn";

export interface SkeletonBoxProps extends HTMLAttributes<HTMLDivElement> {}

export function SkeletonBox({ className, ...props }: SkeletonBoxProps) {
  return (
    <div
      aria-hidden="true"
      className={cn("rounded-[10px] bg-mist/90 motion-safe:animate-pulse", className)}
      {...props}
    />
  );
}

export function JobCardSkeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("rounded-[16px] border border-hairline bg-surface p-5 shadow-card", className)}
    >
      <div className="flex items-start gap-3">
        <SkeletonBox className="h-[44px] w-[44px] shrink-0 rounded-[12px]" />
        <div className="flex min-w-0 flex-1 items-center justify-between gap-2 pt-0.5">
          <div className="space-y-1.5">
            <SkeletonBox className="h-3.5 w-28" />
            <SkeletonBox className="h-3 w-20" />
          </div>
          <SkeletonBox className="h-6 w-20 rounded-full" />
        </div>
      </div>

      <SkeletonBox className="mt-4 h-5 w-4/5" />

      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <SkeletonBox className="h-3.5 w-24" />
        <SkeletonBox className="h-3.5 w-20" />
        <SkeletonBox className="h-3.5 w-28" />
      </div>

      <div className="mt-3.5 flex items-center gap-2">
        <SkeletonBox className="h-6 w-20 rounded-full" />
        <SkeletonBox className="h-6 w-24 rounded-full" />
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-hairline pt-3.5">
        <SkeletonBox className="h-9 w-28 rounded-full" />
        <SkeletonBox className="h-9 w-24 rounded-full" />
      </div>
    </div>
  );
}

export function PortalHealthSkeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("rounded-[16px] border border-hairline bg-surface p-5 shadow-card", className)}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <SkeletonBox className="h-10 w-10 rounded-[10px]" />
          <div className="space-y-1.5">
            <SkeletonBox className="h-4 w-32" />
            <SkeletonBox className="h-3 w-24" />
          </div>
        </div>
        <SkeletonBox className="h-6 w-20 rounded-full" />
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3">
        <SkeletonBox className="h-14 rounded-[10px]" />
        <SkeletonBox className="h-14 rounded-[10px]" />
        <SkeletonBox className="h-14 rounded-[10px]" />
      </div>
      <SkeletonBox className="mt-3.5 h-3 w-44" />
    </div>
  );
}
