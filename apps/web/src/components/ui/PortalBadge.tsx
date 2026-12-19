import { cn } from "./cn";

export const PORTAL_LOGO_MAP: Readonly<Record<string, { src: string; label: string }>> = {
  glints: { src: "/portals/glints.png", label: "Glints" },
  karirhub: { src: "/portals/karirhub.png", label: "Karirhub" },
  techinasia: { src: "/portals/techinasia.png", label: "Tech in Asia" },
  kalibrr: { src: "/portals/kalibrr.png", label: "Kalibrr" },
  dealls: { src: "/portals/dealls.png", label: "Dealls" },
  foundit: { src: "/portals/foundit.png", label: "Foundit" },
  pintarnya: { src: "/portals/pintarnya.png", label: "Pintarnya" },
  kitalulus: { src: "/portals/kitalulus.png", label: "KitaLulus" },
  jobstreet: { src: "/portals/jobstreet.png", label: "JobStreet" },
};

export interface PortalBadgeProps {
  portal: string;
  label?: string;
  size?: "xs" | "sm" | "md";
  showLabel?: boolean;
  className?: string;
}

const IMG_SIZE: Record<"xs" | "sm" | "md", string> = {
  xs: "h-3.5 w-3.5",
  sm: "h-4 w-4",
  md: "h-5 w-5",
};

export function PortalBadge({
  portal,
  label,
  size = "sm",
  showLabel = true,
  className,
}: PortalBadgeProps) {
  const key = portal
    .trim()
    .toLowerCase()
    .replace(/[^a-z]/g, "");
  const entry = PORTAL_LOGO_MAP[key];
  const displayLabel = label ?? entry?.label ?? portal;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-hairline bg-surface px-2.5 py-0.5 text-xs font-semibold text-ink-secondary whitespace-nowrap",
        className,
      )}
    >
      {entry ? (
        // biome-ignore lint/performance/noImgElement: static local PNG portal icons
        <img
          src={entry.src}
          alt={displayLabel}
          className={cn("shrink-0 rounded-[4px] object-contain", IMG_SIZE[size])}
          loading="lazy"
        />
      ) : null}
      {showLabel ? <span>{displayLabel}</span> : null}
    </span>
  );
}
