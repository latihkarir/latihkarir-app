"use client";

import {
  Activity,
  ArrowUpRight,
  BriefcaseBusiness,
  ClipboardList,
  Coins,
  Cpu,
  LayoutDashboard,
  MessageSquareText,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { cn } from "@/components/ui/cn";
import { SmartScrollRail } from "@/components/ui/SmartScrollRail";

interface AdminRouteItem {
  readonly href: string;
  readonly label: string;
  readonly icon: typeof LayoutDashboard;
  readonly exact: boolean;
}

interface AdminRouteGroup {
  readonly id: string;
  readonly label: string;
  readonly items: readonly AdminRouteItem[];
}

const ADMIN_ROUTE_GROUPS: readonly AdminRouteGroup[] = [
  {
    id: "summary",
    label: "RINGKASAN",
    items: [
      {
        href: "/admin",
        label: "Overview",
        icon: LayoutDashboard,
        exact: true,
      },
    ],
  },
  {
    id: "operations",
    label: "OPERASIONAL",
    items: [
      {
        href: "/admin/jobs",
        label: "Kelola Loker",
        icon: BriefcaseBusiness,
        exact: false,
      },
      {
        href: "/admin/scraper",
        label: "Scraper",
        icon: Activity,
        exact: false,
      },
      {
        href: "/admin/ai-usage",
        label: "AI & Kuota",
        icon: Cpu,
        exact: false,
      },
    ],
  },
  {
    id: "economy",
    label: "PENGGUNA & EKONOMI",
    items: [
      {
        href: "/admin/users",
        label: "Pengguna",
        icon: Users,
        exact: false,
      },
      {
        href: "/admin/credits",
        label: "Kredit & Order",
        icon: Coins,
        exact: false,
      },
      {
        href: "/admin/feedback",
        label: "Masukan",
        icon: MessageSquareText,
        exact: false,
      },
    ],
  },
  {
    id: "system",
    label: "SISTEM",
    items: [
      {
        href: "/admin/audit-logs",
        label: "Audit Log",
        icon: ClipboardList,
        exact: false,
      },
    ],
  },
];

const FLAT_ADMIN_ROUTES: readonly AdminRouteItem[] = ADMIN_ROUTE_GROUPS.flatMap(
  (group) => group.items,
);
export interface AdminSubnavProps {
  mode?: "sidebar" | "rail" | "responsive";
}

function isRouteActive(pathname: string, href: string, exact: boolean): boolean {
  if (exact) {
    return pathname === href;
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminSubnav({ mode = "responsive" }: AdminSubnavProps) {
  const pathname = usePathname() ?? "/admin";
  const activeRailItemRef = useRef<HTMLAnchorElement | null>(null);

  useEffect(() => {
    if (!pathname) return;
    activeRailItemRef.current?.scrollIntoView({
      inline: "center",
      block: "nearest",
      behavior: "instant",
    });
  }, [pathname]);

  const sidebarNav = (
    <div className="space-y-5">
      <nav aria-label="Navigasi panel admin" className="space-y-4">
        {ADMIN_ROUTE_GROUPS.map((group) => (
          <div key={group.id} className="space-y-1">
            <p className="px-2.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-ink-muted">
              {group.label}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isRouteActive(pathname, item.href, item.exact);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={false}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group flex min-h-[42px] items-center gap-2.5 rounded-[12px] px-3 py-2 text-[13px] font-bold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson",
                      active
                        ? "bg-obsidian text-cream shadow-card"
                        : "text-ink-secondary hover:bg-canvas hover:text-ink",
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0 transition-colors",
                        active ? "text-crimson-bright" : "text-ink-muted group-hover:text-ink",
                      )}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <Link
        href="/status"
        prefetch={false}
        className="group flex items-center justify-between gap-2 rounded-[14px] border border-hairline bg-canvas/70 px-3.5 py-3 transition-colors hover:border-crimson-border hover:bg-crimson-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson"
      >
        <div className="min-w-0">
          <p className="text-xs font-extrabold text-ink group-hover:text-crimson">
            Status Layanan Publik
          </p>
          <p className="mt-0.5 truncate text-[11px] font-medium text-ink-muted">
            Cek halaman publik 9 portal
          </p>
        </div>
        <ArrowUpRight
          className="h-4 w-4 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-crimson"
          aria-hidden="true"
        />
      </Link>
    </div>
  );

  const railNav = (
    <SmartScrollRail
      surface="surface"
      ariaLabel="Navigasi panel admin"
      className="rounded-[16px] border border-hairline bg-surface p-1.5 shadow-card"
      trackClassName="gap-1.5"
    >
      {FLAT_ADMIN_ROUTES.map((item) => {
        const Icon = item.icon;
        const active = isRouteActive(pathname, item.href, item.exact);
        return (
          <Link
            key={item.href}
            ref={active ? activeRailItemRef : null}
            href={item.href}
            prefetch={false}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex min-h-[40px] shrink-0 snap-start items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-xs font-bold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson",
              active
                ? "border-obsidian bg-obsidian text-cream shadow-sm"
                : "border-transparent bg-canvas text-ink-secondary hover:border-border hover:text-ink",
            )}
          >
            <Icon
              className={cn(
                "h-3.5 w-3.5 shrink-0",
                active ? "text-crimson-bright" : "text-ink-muted",
              )}
              aria-hidden="true"
            />
            <span>{item.label}</span>
          </Link>
        );
      })}
      <Link
        href="/status"
        prefetch={false}
        className="inline-flex min-h-[40px] shrink-0 snap-start items-center gap-1.5 whitespace-nowrap rounded-full border border-crimson-border bg-crimson-soft px-3.5 text-xs font-bold text-crimson transition-colors hover:bg-crimson-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson"
      >
        <span>Status Publik</span>
        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      </Link>
    </SmartScrollRail>
  );

  if (mode === "sidebar") {
    return sidebarNav;
  }

  if (mode === "rail") {
    return railNav;
  }

  return (
    <>
      <div className="desktop:hidden">{railNav}</div>
      <div className="hidden desktop:block">{sidebarNav}</div>
    </>
  );
}
