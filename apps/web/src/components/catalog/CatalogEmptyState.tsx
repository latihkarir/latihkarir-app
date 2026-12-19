"use client";

import { RotateCcw, Search, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/Button";
import {
  type CatalogFilterQuery,
  CLUSTER_META,
  EMPLOYMENT_TYPE_LABELS,
  EXPERIENCE_LEVEL_SHORT_LABELS,
  getPortalDisplayLabel,
  WORK_MODE_LABELS,
} from "@/lib/catalog/format";

export type CatalogFilterRemoval =
  | { kind: "q" }
  | { kind: "role"; value: string }
  | { kind: "cluster" }
  | { kind: "city" }
  | { kind: "featuredOnly" }
  | { kind: "hasSalaryOnly" }
  | { kind: "postedWithinDays" }
  | { kind: "employmentType"; value: string }
  | { kind: "experienceLevel"; value: string }
  | { kind: "workMode"; value: string }
  | { kind: "sourcePortal"; value: string };

export interface ActiveCatalogChipItem {
  id: string;
  label: string;
  removal: CatalogFilterRemoval;
}

export function buildActiveCatalogChips(query: CatalogFilterQuery): ActiveCatalogChipItem[] {
  const chips: ActiveCatalogChipItem[] = [];

  if (query.q.trim().length > 0) {
    chips.push({
      id: "q",
      label: `Kata kunci: "${query.q.trim()}"`,
      removal: { kind: "q" },
    });
  }
  for (const role of query.roles) {
    chips.push({
      id: `role-${role.toLowerCase()}`,
      label: `Posisi: ${role}`,
      removal: { kind: "role", value: role },
    });
  }
  if (query.cluster !== "all") {
    chips.push({
      id: `cluster-${query.cluster}`,
      label: `Bidang: ${CLUSTER_META[query.cluster].label}`,
      removal: { kind: "cluster" },
    });
  }
  if (query.city.trim().length > 0) {
    chips.push({
      id: `city-${query.city.trim()}`,
      label: `Kota: ${query.city.trim()}`,
      removal: { kind: "city" },
    });
  }
  for (const type of query.employmentTypes) {
    chips.push({
      id: `type-${type}`,
      label: EMPLOYMENT_TYPE_LABELS[type] ?? type,
      removal: { kind: "employmentType", value: type },
    });
  }
  for (const level of query.experienceLevels) {
    chips.push({
      id: `level-${level}`,
      label: `Level: ${EXPERIENCE_LEVEL_SHORT_LABELS[level] ?? level}`,
      removal: { kind: "experienceLevel", value: level },
    });
  }
  for (const mode of query.workModes) {
    chips.push({
      id: `mode-${mode}`,
      label: WORK_MODE_LABELS[mode] ?? mode,
      removal: { kind: "workMode", value: mode },
    });
  }
  for (const portal of query.sourcePortals) {
    chips.push({
      id: `portal-${portal}`,
      label: `Portal: ${getPortalDisplayLabel(portal)}`,
      removal: { kind: "sourcePortal", value: portal },
    });
  }
  if (query.hasSalaryOnly) {
    chips.push({
      id: "hasSalaryOnly",
      label: "Menampilkan Gaji",
      removal: { kind: "hasSalaryOnly" },
    });
  }
  if (query.postedWithinDays !== null) {
    chips.push({
      id: `posted-${query.postedWithinDays}`,
      label: `${query.postedWithinDays} Hari Terakhir`,
      removal: { kind: "postedWithinDays" },
    });
  }
  if (query.featuredOnly) {
    chips.push({
      id: "featuredOnly",
      label: "Partner Unggulan",
      removal: { kind: "featuredOnly" },
    });
  }

  return chips;
}

export interface CatalogEmptyStateProps {
  query: CatalogFilterQuery;
  isPreferenceActive?: boolean;
  onDisablePreferences?: () => void;
  onClearCity: () => void;
  onRemoveFilter: (removal: CatalogFilterRemoval) => void;
  onResetAll: () => void;
}

export function CatalogEmptyState({
  query,
  isPreferenceActive = false,
  onDisablePreferences,
  onClearCity,
  onRemoveFilter,
  onResetAll,
}: CatalogEmptyStateProps) {
  const activeChips = buildActiveCatalogChips(query);
  const hasCityFilter = query.city.trim().length > 0;

  return (
    <div className="rounded-[24px] bg-surface px-6 py-10 shadow-[0_12px_32px_rgba(20,20,20,0.05)] ring-1 ring-hairline sm:px-8 sm:py-12">
      <div className="mx-auto max-w-lg text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[15px] bg-gradient-to-br from-[#E70000] to-[#C50000] text-white shadow-[0_8px_18px_rgba(197,0,0,0.22)]">
          <Search className="h-5 w-5" aria-hidden="true" />
        </div>

        <h3 className="mt-4 text-lg font-extrabold tracking-[-0.02em] text-ink">
          {isPreferenceActive
            ? "Belum ada lowongan yang pas dengan preferensi kamu"
            : "Belum ada lowongan untuk kombinasi filter ini"}
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
          {isPreferenceActive
            ? "Nonaktifkan preferensi sementara atau lepas sebagian filter di bawah untuk membuka semua lowongan aktif."
            : "Lepas salah satu filter di bawah untuk memperluas hasil pencarian."}
        </p>

        {activeChips.length > 0 ? (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
            {activeChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => onRemoveFilter(chip.removal)}
                aria-label={`Hapus filter ${chip.label}`}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-crimson-border bg-crimson-soft px-3 text-xs font-bold text-crimson transition-colors hover:bg-crimson hover:text-white"
              >
                <span>{chip.label}</span>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ))}
          </div>
        ) : null}

        <div className="mt-6 flex flex-col items-center justify-center gap-2.5 sm:flex-row sm:flex-wrap">
          {isPreferenceActive && onDisablePreferences ? (
            <Button
              variant="primary"
              size="md"
              onClick={onDisablePreferences}
              className="min-h-[42px] w-full sm:w-auto"
            >
              Matikan Preferensi &amp; Lihat Semua Loker
            </Button>
          ) : null}

          {hasCityFilter ? (
            <Button
              variant={isPreferenceActive && onDisablePreferences ? "secondary" : "primary"}
              size="md"
              onClick={onClearCity}
              className="min-h-[42px] w-full sm:w-auto"
            >
              Semua Kota
            </Button>
          ) : null}

          <Button
            variant={
              (isPreferenceActive && onDisablePreferences) || hasCityFilter
                ? "secondary"
                : "primary"
            }
            size="md"
            onClick={onResetAll}
            className="min-h-[42px] w-full sm:w-auto"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset Filter</span>
          </Button>

          <Link
            href="/cv"
            className={buttonVariants({
              variant: "secondary",
              size: "md",
              className: "min-h-[42px] w-full sm:w-auto",
            })}
          >
            <Sparkles className="h-3.5 w-3.5 text-crimson" aria-hidden="true" />
            <span>Cek Kecocokan CV</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
