import { Chip } from "./Chip";
import { cn } from "./cn";

/**
 * Shared 64×64 vector geometry for the Latih Karir brand mark ("LK" monogram).
 * Reused across React UI components and Canvas share cards so all surfaces stay in sync.
 */
export const BRAND_MARK_VIEWBOX = "0 0 64 64";

export const BRAND_MARK_L_PATH = "M13 17H21V40H29V47H13V17Z";
export const BRAND_MARK_K_PATH = "M39 17H49L38.5 32L49 47H39L28.5 32L39 17Z";

/** Borderless larger LK paths (matching assets/svg/lk-icon-borderless.svg) */
export const BRAND_MARK_BORDERLESS_L_PATH = "M10 12H20V42.5H30.5V52H10V12Z";
export const BRAND_MARK_BORDERLESS_K_PATH = "M42 12H54L40.5 32L54 52H42L28.5 32L42 12Z";

/** Backward-compatible export alias for Canvas share renderer */
export const BRAND_MARK_ARROW_PATH = BRAND_MARK_K_PATH;

export type BrandMarkVariant =
  | "primary"
  | "dark"
  | "borderless"
  | "borderless-dark"
  | "mono-dark"
  | "mono-white";

export interface BrandMarkProps {
  size?: number;
  variant?: BrandMarkVariant;
  decorative?: boolean;
  label?: string;
  className?: string;
}

export function BrandMark({
  size = 34,
  variant = "primary",
  decorative = false,
  label = "Latih Karir",
  className,
}: BrandMarkProps) {
  const accessibilityProps = decorative
    ? { "aria-hidden": true as const }
    : { role: "img" as const, "aria-label": label };

  if (variant === "borderless" || variant === "borderless-dark") {
    const lFill = variant === "borderless-dark" ? "#FFFFFF" : "#DC2626";
    const kFill = variant === "borderless-dark" ? "#FCA5A5" : "#991B1B";

    return (
      <svg
        width={size}
        height={size}
        viewBox={BRAND_MARK_VIEWBOX}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={cn("shrink-0", className)}
        {...accessibilityProps}
      >
        <title>{label}</title>
        <path d={BRAND_MARK_BORDERLESS_L_PATH} fill={lFill} />
        <path d={BRAND_MARK_BORDERLESS_K_PATH} fill={kFill} />
      </svg>
    );
  }

  let rectFill = "#DC2626";
  let lFill = "#FFFFFF";
  let kFill = "#FCA5A5";

  if (variant === "dark") {
    rectFill = "#FFFFFF";
    lFill = "#DC2626";
    kFill = "#991B1B";
  } else if (variant === "mono-dark") {
    rectFill = "#141414";
    lFill = "#FFFFFF";
    kFill = "#D4D4D8";
  } else if (variant === "mono-white") {
    rectFill = "#FFFFFF";
    lFill = "#141414";
    kFill = "#52525B";
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox={BRAND_MARK_VIEWBOX}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...accessibilityProps}
    >
      <title>{label}</title>
      <rect x="4" y="4" width="56" height="56" rx="14" fill={rectFill} />
      <path d={BRAND_MARK_L_PATH} fill={lFill} />
      <path d={BRAND_MARK_K_PATH} fill={kFill} />
    </svg>
  );
}

export type BrandWordmarkSize = "xs" | "sm" | "md" | "lg";

const WORDMARK_SIZE_CLASSES: Record<BrandWordmarkSize, string> = {
  xs: "text-[15px]",
  sm: "text-base",
  md: "text-[18px]",
  lg: "text-xl",
};

export interface BrandWordmarkProps {
  surface?: "light" | "dark" | "crimson";
  size?: BrandWordmarkSize;
  className?: string;
}

export function BrandWordmark({ surface = "light", size = "md", className }: BrandWordmarkProps) {
  const isDarkSurface = surface === "dark" || surface === "crimson";

  return (
    <span
      className={cn(
        "inline-flex items-baseline font-extrabold tracking-[-0.025em] leading-none select-none",
        WORDMARK_SIZE_CLASSES[size],
        isDarkSurface ? "text-white" : "text-ink",
        className,
      )}
    >
      <span>Latih</span>
      <span className={cn("ml-[0.18em]", isDarkSurface ? "text-white/90" : "text-crimson")}>
        Karir
      </span>
    </span>
  );
}

export interface BrandLogoProps {
  surface?: "light" | "dark" | "crimson";
  markVariant?: BrandMarkVariant;
  markSize?: number;
  wordmarkSize?: BrandWordmarkSize;
  showBadge?: boolean;
  badgeText?: string;
  badgeClassName?: string;
  className?: string;
}

export function BrandLogo({
  surface = "light",
  markVariant,
  markSize = 32,
  wordmarkSize = "md",
  showBadge = false,
  badgeText = "AI Karir",
  badgeClassName,
  className,
}: BrandLogoProps) {
  const resolvedVariant: BrandMarkVariant =
    markVariant ??
    (surface === "crimson" ? "dark" : surface === "dark" ? "borderless-dark" : "primary");

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <BrandMark size={markSize} variant={resolvedVariant} decorative />
      <BrandWordmark surface={surface} size={wordmarkSize} />
      {showBadge ? (
        <Chip
          variant={surface === "light" ? "crimson" : "glass"}
          className={cn("text-[11px] font-bold tracking-tight", badgeClassName)}
        >
          {badgeText}
        </Chip>
      ) : null}
    </span>
  );
}
