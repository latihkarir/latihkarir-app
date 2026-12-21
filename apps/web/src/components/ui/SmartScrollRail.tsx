"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { cn } from "./cn";

export interface SmartScrollRailProps {
  children: ReactNode;
  surface?: "surface" | "cream" | "canvas" | "canvas-alt" | "obsidian" | "crimson";
  className?: string;
  trackClassName?: string;
  ariaLabel?: string;
}

const FADE_LEFT: Record<NonNullable<SmartScrollRailProps["surface"]>, string> = {
  surface: "from-surface via-surface/85 to-transparent",
  cream: "from-cream via-cream/85 to-transparent",
  canvas: "from-canvas via-canvas/85 to-transparent",
  "canvas-alt": "from-canvas-alt via-canvas-alt/85 to-transparent",
  obsidian: "from-obsidian via-obsidian/85 to-transparent",
  crimson: "from-crimson via-crimson/85 to-transparent",
};

const FADE_RIGHT: Record<NonNullable<SmartScrollRailProps["surface"]>, string> = {
  surface: "from-surface via-surface/85 to-transparent",
  cream: "from-cream via-cream/85 to-transparent",
  canvas: "from-canvas via-canvas/85 to-transparent",
  "canvas-alt": "from-canvas-alt via-canvas-alt/85 to-transparent",
  obsidian: "from-obsidian via-obsidian/85 to-transparent",
  crimson: "from-crimson via-crimson/85 to-transparent",
};

const BTN_SURFACE: Record<NonNullable<SmartScrollRailProps["surface"]>, string> = {
  surface: "bg-surface/95 text-ink border-hairline hover:bg-canvas",
  cream: "bg-cream/95 text-ink border-border hover:bg-surface",
  canvas: "bg-surface/95 text-ink border-hairline hover:bg-canvas",
  "canvas-alt": "bg-surface/95 text-ink border-hairline hover:bg-canvas",
  obsidian: "bg-obsidian-800/95 text-white border-obsidian-700 hover:bg-obsidian-700",
  crimson: "bg-white/95 text-crimson border-white/40 hover:bg-white",
};

/**
 * Pure React + Tailwind equivalent of the prototype's `.ki-srail` scroll-rail engine:
 * horizontal snap scrolling with frosted edge fades and ‹ › scroll buttons.
 */
export function SmartScrollRail({
  children,
  surface = "surface",
  className,
  trackClassName,
  ariaLabel,
}: SmartScrollRailProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const updateScrollEdges = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setCanPrev(el.scrollLeft > 6);
    setCanNext(maxScroll - el.scrollLeft > 6);
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    updateScrollEdges();

    const ro = new ResizeObserver(updateScrollEdges);
    ro.observe(el);
    el.addEventListener("scroll", updateScrollEdges, { passive: true });
    window.addEventListener("resize", updateScrollEdges, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener("scroll", updateScrollEdges);
      window.removeEventListener("resize", updateScrollEdges);
    };
  }, [updateScrollEdges]);

  const scrollByStep = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(180, Math.round(el.clientWidth * 0.65));
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  };

  return (
    <div className={cn("relative min-w-0", className)} data-rail-label={ariaLabel}>
      <div
        ref={trackRef}
        className={cn(
          "no-scrollbar flex items-center gap-2 overflow-x-auto scroll-smooth",
          trackClassName,
        )}
      >
        {children}
      </div>

      {canPrev ? (
        <div
          className={cn(
            "pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center bg-gradient-to-r from-45% pr-8 pl-0.5",
            FADE_LEFT[surface],
          )}
        >
          <button
            type="button"
            onClick={() => scrollByStep(-1)}
            aria-label="Geser ke kiri"
            className={cn(
              "pointer-events-auto inline-flex h-7 w-7 items-center justify-center rounded-full border shadow-sm backdrop-blur-sm transition-colors cursor-pointer",
              BTN_SURFACE[surface],
            )}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {canNext ? (
        <div
          className={cn(
            "pointer-events-none absolute inset-y-0 right-0 z-10 flex items-center bg-gradient-to-l from-45% pl-8 pr-0.5",
            FADE_RIGHT[surface],
          )}
        >
          <button
            type="button"
            onClick={() => scrollByStep(1)}
            aria-label="Geser ke kanan"
            className={cn(
              "pointer-events-auto inline-flex h-7 w-7 items-center justify-center rounded-full border shadow-sm backdrop-blur-sm transition-colors cursor-pointer",
              BTN_SURFACE[surface],
            )}
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
