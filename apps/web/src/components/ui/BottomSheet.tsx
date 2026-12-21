"use client";

import { X } from "lucide-react";
import { type ReactNode, useEffect } from "react";
import { createPortal } from "react-dom";
import { cn } from "./cn";

export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  /** Desktop/tablet presentation: "sheet" (centered/bottom) or "drawer" (right slide-over) */
  desktopMode?: "sheet" | "drawer";
  id?: string;
  className?: string;
}

/**
 * Pure React + Tailwind equivalent of the prototype's `.ki-sheet` bottom sheet / slide-over drawer.
 */
export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  desktopMode = "sheet",
  id,
  className,
}: BottomSheetProps) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const content = (
    <div
      id={id}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className={cn(
        "fixed inset-0 z-[60] flex",
        desktopMode === "drawer"
          ? "items-end justify-center tablet:items-stretch tablet:justify-end"
          : "items-end justify-center tablet:items-center tablet:p-4",
      )}
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Tutup panel"
        onClick={onClose}
        className="fixed inset-0 bg-obsidian/55 backdrop-blur-[2px] transition-opacity"
      />

      {/* Sheet Panel */}
      <div
        className={cn(
          "relative z-10 flex max-h-[88dvh] w-full flex-col overflow-hidden bg-surface text-ink shadow-elevated",
          desktopMode === "drawer"
            ? "rounded-t-[24px] tablet:h-full tablet:max-h-none tablet:max-w-[420px] tablet:rounded-none tablet:rounded-l-[24px]"
            : "rounded-t-[24px] tablet:max-w-[540px] tablet:rounded-[24px]",
          className,
        )}
      >
        {/* Drag Handle (mobile visual cue) */}
        <div className="flex justify-center pt-2.5 pb-1 tablet:hidden" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-border-strong" />
        </div>

        {/* Sticky Header */}
        <div className="flex items-start justify-between gap-3 border-b border-hairline px-5 py-3.5">
          <div className="min-w-0">
            <h2 className="text-base font-extrabold tracking-tight text-ink">{title}</h2>
            {subtitle ? <p className="mt-0.5 text-xs text-ink-muted">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-canvas text-ink-secondary transition-colors hover:bg-mist hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {/* Optional Sticky Footer */}
        {footer ? (
          <div className="border-t border-hairline bg-surface px-5 py-3.5">{footer}</div>
        ) : null}
      </div>
    </div>
  );

  if (typeof document !== "undefined") {
    return createPortal(content, document.body);
  }

  return content;
}
