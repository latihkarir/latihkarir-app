import { cn } from "./cn";
import { extractInitials } from "./initials";

export type MonogramSize = "sm" | "md" | "lg";

interface MonogramPalette {
  name: "crimson" | "obsidian" | "emerald" | "slate" | "amber";
  classes: string;
}

const MONOGRAM_PALETTES: readonly [
  MonogramPalette,
  MonogramPalette,
  MonogramPalette,
  MonogramPalette,
  MonogramPalette,
] = [
  { name: "crimson", classes: "bg-crimson-soft text-crimson border-crimson-border" },
  { name: "obsidian", classes: "bg-obsidian text-cream border-obsidian-700" },
  { name: "emerald", classes: "bg-match-soft text-match border-match-border/70" },
  { name: "slate", classes: "bg-canvas-alt text-ink-secondary border-hairline" },
  { name: "amber", classes: "bg-accent-gap-soft text-accent-gap border-accent-gap-border" },
];

const SIZE_CLASSES: Record<MonogramSize, string> = {
  sm: "h-10 w-10 text-xs rounded-[10px]",
  md: "h-[44px] w-[44px] text-sm rounded-[12px]",
  lg: "h-[58px] w-[58px] text-lg rounded-[16px]",
};

function selectPalette(name: string): MonogramPalette {
  const normalized = name.trim().toLowerCase();
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const index = (hash >>> 0) % MONOGRAM_PALETTES.length;
  return MONOGRAM_PALETTES[index] ?? MONOGRAM_PALETTES[0];
}

export interface MonogramProps {
  name: string;
  size?: MonogramSize;
  className?: string;
}

export function Monogram({ name, size = "md", className }: MonogramProps) {
  const palette = selectPalette(name);
  const initials = extractInitials(name);

  return (
    <div
      aria-hidden="true"
      data-palette={palette.name}
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center border font-extrabold tracking-tight",
        palette.classes,
        SIZE_CLASSES[size],
        className,
      )}
    >
      {initials}
    </div>
  );
}
