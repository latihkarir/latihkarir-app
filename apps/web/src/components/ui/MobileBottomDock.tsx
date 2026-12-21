"use client";

import { Briefcase, FileCheck2, Kanban, LayoutGrid, Video } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { AuthSessionContext } from "@/lib/auth";
import { cn } from "./cn";
import { EditorialHubSheet } from "./MobileNav";

export interface MobileBottomDockProps {
  session: AuthSessionContext | null;
  creditBalance?: number | null;
}

/**
 * Floating 5-tab mobile app dock (matching `.ki-mb-dock` in mobile-tablet.css).
 * Automatically hides on job detail pages (where Sticky Apply Dock takes over).
 */
export function MobileBottomDock({ session, creditBalance = null }: MobileBottomDockProps) {
  const pathname = usePathname();
  const [hubOpen, setHubOpen] = useState(false);

  // Hide on job detail pages (/jobs/<id>) where sticky apply dock renders
  const isJobDetail = /^\/jobs\/[^/]+/.test(pathname);
  if (isJobDetail) {
    return null;
  }

  const tabs = [
    {
      label: "Loker",
      href: "/jobs",
      icon: Briefcase,
      active: pathname === "/" || pathname === "/jobs" || pathname.startsWith("/ai-search"),
    },
    {
      label: "Cek CV",
      href: "/cv",
      icon: FileCheck2,
      badge: "AI",
      active: pathname === "/cv" || pathname.startsWith("/cv/"),
      prefetch: false,
    },
    {
      label: "Wawancara",
      href: "/interview",
      icon: Video,
      badge: "Beta",
      active: pathname === "/interview" || pathname.startsWith("/interview/"),
    },
    {
      label: "Tracker",
      href: "/tracker",
      icon: Kanban,
      active: pathname === "/tracker" || pathname.startsWith("/tracker/"),
      prefetch: false,
    },
  ] as const;

  return (
    <>
      <nav
        aria-label="Navigasi bawah mobile"
        data-print-hide="true"
        className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-[460px] rounded-[20px] border border-hairline bg-surface/95 px-1.5 py-1.5 shadow-elevated backdrop-blur-md tablet:hidden"
      >
        <div className="grid grid-cols-5 items-center gap-0.5">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                prefetch={"prefetch" in tab ? tab.prefetch : undefined}
                className={cn(
                  "relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-[14px] px-1 py-1 text-[10px] font-bold transition-colors",
                  tab.active
                    ? "bg-crimson-soft text-crimson"
                    : "text-ink-muted hover:bg-canvas hover:text-ink",
                )}
              >
                <span className="relative">
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  {"badge" in tab && tab.badge ? (
                    <span
                      className={cn(
                        "absolute -top-1.5 rounded-full bg-crimson px-1 py-[1px] text-[9.5px] font-extrabold leading-none text-white",
                        tab.badge.length > 2 ? "left-3" : "-right-3.5",
                      )}
                    >
                      {tab.badge}
                    </span>
                  ) : null}
                </span>
                <span className="truncate">{tab.label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setHubOpen(true)}
            aria-label="Buka menu lengkap"
            className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-[14px] px-1 py-1 text-[10px] font-bold text-ink-muted transition-colors hover:bg-canvas hover:text-ink cursor-pointer"
          >
            <LayoutGrid className="h-[18px] w-[18px]" aria-hidden="true" />
            <span>Menu</span>
          </button>
        </div>
      </nav>

      <EditorialHubSheet
        open={hubOpen}
        onClose={() => setHubOpen(false)}
        session={session}
        creditBalance={creditBalance}
      />
    </>
  );
}
