import type { ReactNode } from "react";
import { AdminSubnav } from "@/components/admin/AdminSubnav";
import { extractInitials } from "@/components/ui/initials";
import { getAuthSessionContext } from "@/lib/auth";
import { PORTAL_COUNT } from "@/lib/catalog/format";

export default async function AdminControlCenterLayout({ children }: { children: ReactNode }) {
  const session = await getAuthSessionContext().catch(() => null);
  const operatorName = session?.fullName?.trim() || "Admin Operasional";
  const operatorSubtitle = session?.email || "Operasional Latih Karir";
  const initials = extractInitials(operatorName);

  return (
    <div className="min-h-[calc(100dvh-64px)] bg-canvas pb-14">
      <div className="mx-auto w-full max-w-[1480px] px-4 py-5 tablet:px-6 desktop:py-7">
        <div className="grid grid-cols-1 gap-5 desktop:grid-cols-[260px_minmax(0,1fr)] desktop:items-start desktop:gap-6">
          {/* Left Sticky Executive Sidebar (Desktop) */}
          <aside
            aria-label="Navigasi Control Center"
            className="hidden desktop:sticky desktop:top-[84px] desktop:flex desktop:flex-col desktop:gap-5 desktop:rounded-[22px] desktop:border desktop:border-hairline desktop:bg-surface desktop:p-4 desktop:shadow-card"
          >
            <div className="space-y-3 rounded-[16px] border border-hairline bg-canvas/75 p-3.5">
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-obsidian text-xs font-extrabold tracking-tight text-cream shadow-sm"
                >
                  {initials}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-ink">{operatorName}</p>
                  <p className="truncate text-[11px] font-medium text-ink-muted">
                    {operatorSubtitle}
                  </p>
                </div>
              </div>
              <div
                title={`${PORTAL_COUNT} dari ${PORTAL_COUNT} portal aktif`}
                className="inline-flex w-full items-center justify-between gap-2 rounded-full border border-match-border bg-match-soft px-3 py-1.5 text-[11px] font-bold text-match"
              >
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full bg-match-bright shadow-[0_0_0_3px_rgba(34,197,94,0.2)]"
                  />
                  <span>
                    {PORTAL_COUNT}/{PORTAL_COUNT} Portal Sehat
                  </span>
                </span>
                <span className="text-[10px] font-extrabold uppercase tracking-wider opacity-80">
                  LIVE
                </span>
              </div>
            </div>

            <AdminSubnav mode="sidebar" />
          </aside>

          {/* Right Main Stage */}
          <div className="min-w-0 space-y-5">
            {/* Mobile / Tablet Compact Operator Strip + Horizontal Scroll Rail */}
            <div className="space-y-2.5 desktop:hidden">
              <div className="flex items-center justify-between gap-3 rounded-[16px] border border-hairline bg-surface px-3.5 py-2.5 shadow-card">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-obsidian text-[11px] font-extrabold text-cream"
                  >
                    {initials}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold text-ink">{operatorName}</p>
                    <p className="truncate text-[11px] text-ink-muted">{operatorSubtitle}</p>
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-match-border bg-match-soft px-2.5 py-1 text-[11px] font-bold text-match">
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-match-bright" />
                  <span>
                    {PORTAL_COUNT}/{PORTAL_COUNT} Portal
                  </span>
                </span>
              </div>

              <AdminSubnav mode="rail" />
            </div>

            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
