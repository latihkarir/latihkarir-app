import type { HTMLAttributes } from "react";
import { cn } from "./cn";

export type ChipVariant =
  | "neutral"
  | "crimson"
  | "teal"
  | "obsidian"
  | "glass"
  | "match"
  | "amber"
  | "rose";

const CHIP_VARIANT_CLASSES: Record<ChipVariant, string> = {
  neutral: "bg-canvas text-ink-secondary border-hairline",
  crimson: "bg-crimson-soft text-crimson border-crimson-border",
  // Legacy alias mapped cleanly to Crimson brand pill
  teal: "bg-crimson-soft text-crimson border-crimson-border",
  obsidian: "bg-obsidian text-white border-obsidian-700",
  glass: "bg-white/15 text-white border-white/25",
  match: "bg-match-soft text-match border-match-border",
  amber: "bg-accent-gap-soft text-accent-gap border-accent-gap-border",
  rose: "bg-danger-soft text-danger border-danger-border",
};

export interface ChipProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: ChipVariant;
}

export function Chip({ className, variant = "neutral", children, ...props }: ChipProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-5 whitespace-nowrap",
        CHIP_VARIANT_CLASSES[variant],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
