"use client";

import { ArrowRight, Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Chip, type ChipVariant } from "@/components/ui/Chip";
import { cn } from "@/components/ui/cn";
import { PORTAL_LOGO_MAP } from "@/components/ui/PortalBadge";

export interface PortalStatusCardItem {
  portal: string;
  displayName: string;
  activeJobsCount: number;
  jobsFound: number | null;
  jobsInserted: number | null;
  jobsUpdated: number | null;
  syncRelative: string;
  statusLabel: string;
  statusVariant: ChipVariant;
  isHealthy: boolean;
  note: string;
}

interface PortalStatusExplorerProps {
  portals: readonly PortalStatusCardItem[];
  portalCount: number;
}

type StatusFilterKey = "all" | "active";

export function PortalStatusExplorer({ portals, portalCount }: PortalStatusExplorerProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<StatusFilterKey>("all");

  const activeCount = useMemo(() => portals.filter((p) => p.isHealthy).length, [portals]);

  const filteredPortals = useMemo(() => {
    const kw = query.trim().toLowerCase();
    return portals.filter((p) => {
      if (filter === "active" && !p.isHealthy) {
        return false;
      }
      if (kw && !p.displayName.toLowerCase().includes(kw) && !p.portal.toLowerCase().includes(kw)) {
        return false;
      }
      return true;
    });
  }, [portals, query, filter]);

  return (
    <section aria-label={`Daftar ${portalCount} Portal Sumber`}>
      {/* Filter Bar */}
      <div className="flex flex-col justify-between gap-4 tablet:flex-row tablet:items-center">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
            Kesehatan {portalCount} Sumber Portal Resmi
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            Pantau jumlah lowongan aktif, hasil sinkronisasi terakhir, dan tautan filter langsung
            per portal. Lowongan yang tayang di lebih dari satu portal dihitung di tiap sumbernya.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <label className="relative flex items-center">
            <Search
              className="pointer-events-none absolute left-3.5 h-4 w-4 text-ink-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari portal..."
              aria-label="Cari portal sumber"
              className="h-10 w-full rounded-full border border-input-border bg-surface pl-9.5 pr-4 text-sm text-ink placeholder:text-ink-muted focus:border-crimson focus:outline-none sm:w-52"
            />
          </label>

          <fieldset className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-hairline bg-surface p-1">
            <legend className="sr-only">Filter status portal</legend>
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={cn(
                "cursor-pointer whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors",
                filter === "all"
                  ? "bg-obsidian text-white"
                  : "text-ink-secondary hover:bg-canvas hover:text-ink",
              )}
            >
              Semua ({portals.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter("active")}
              className={cn(
                "cursor-pointer whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors",
                filter === "active"
                  ? "bg-obsidian text-white"
                  : "text-ink-secondary hover:bg-canvas hover:text-ink",
              )}
            >
              Aktif Normal ({activeCount})
            </button>
          </fieldset>
        </div>
      </div>

      {/* Portal Cards Grid */}
      {filteredPortals.length === 0 ? (
        <div className="mt-5 rounded-[18px] border border-hairline bg-surface p-8 text-center shadow-card">
          <p className="text-sm font-semibold text-ink">
            Tidak ada portal yang cocok dengan pencarian &ldquo;{query}&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setFilter("all");
            }}
            className="mt-3 cursor-pointer text-xs font-bold text-crimson hover:underline"
          >
            Tampilkan semua portal
          </button>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:grid-cols-3">
          {filteredPortals.map((item) => {
            const logoKey = item.portal
              .trim()
              .toLowerCase()
              .replace(/[^a-z]/g, "");
            const logoEntry = PORTAL_LOGO_MAP[logoKey];

            return (
              <article
                key={item.portal}
                className="flex flex-col justify-between rounded-[18px] border border-hairline bg-surface p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-border-strong hover:shadow-elevated"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-hairline bg-canvas-alt p-1">
                        {logoEntry ? (
                          // biome-ignore lint/performance/noImgElement: static local PNG portal icons
                          <img
                            src={logoEntry.src}
                            alt={item.displayName}
                            className="h-8 w-8 object-contain"
                            loading="lazy"
                          />
                        ) : (
                          <span className="text-xs font-extrabold text-ink">
                            {item.displayName.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-extrabold tracking-tight text-ink">
                          {item.displayName}
                        </h3>
                        <p className="text-xs leading-snug text-ink-muted">
                          Diperbarui {item.syncRelative}
                        </p>
                      </div>
                    </div>

                    <Chip variant={item.statusVariant} className="shrink-0">
                      {item.statusLabel}
                    </Chip>
                  </div>

                  {/* 3-Column Metrics */}
                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-[12px] border border-hairline bg-canvas-alt p-3">
                    <div className="min-w-0">
                      <span className="block text-[11px] font-semibold text-ink-muted">Aktif</span>
                      <strong className="tnum-strict mt-0.5 block text-sm font-extrabold text-ink">
                        {item.activeJobsCount.toLocaleString("id-ID")}
                      </strong>
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[11px] font-semibold text-ink-muted">
                        Ditemukan
                      </span>
                      <strong className="tnum-strict mt-0.5 block text-sm font-extrabold text-ink">
                        {item.jobsFound !== null ? item.jobsFound.toLocaleString("id-ID") : "—"}
                      </strong>
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[11px] font-semibold text-ink-muted">
                        Baru / Ubah
                      </span>
                      <strong className="mt-0.5 block text-sm font-extrabold text-crimson">
                        {item.jobsInserted !== null
                          ? `${item.jobsInserted.toLocaleString("id-ID")} / ${(item.jobsUpdated ?? 0).toLocaleString("id-ID")}`
                          : "—"}
                      </strong>
                    </div>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-ink-secondary">{item.note}</p>
                </div>

                <Link
                  href={`/jobs?portal=${encodeURIComponent(item.portal)}`}
                  className="mt-4 inline-flex items-center gap-1.5 border-t border-hairline pt-3.5 text-xs font-bold text-crimson transition-colors hover:text-crimson-dark"
                >
                  <span>Lihat lowongan {item.displayName}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
