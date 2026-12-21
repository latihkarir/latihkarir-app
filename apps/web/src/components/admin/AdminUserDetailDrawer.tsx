"use client";

import type { AdminUserDetailDto } from "@lamarin/db";
import {
  AlertCircle,
  AlertTriangle,
  Award,
  BriefcaseBusiness,
  CheckCircle2,
  Coins,
  Cpu,
  CreditCard,
  FileText,
  KeyRound,
  LoaderCircle,
  LogOut,
  MailCheck,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserX,
  X,
} from "lucide-react";
import Link from "next/link";
import { type SyntheticEvent, useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Chip, type ChipVariant } from "@/components/ui/Chip";
import { cn } from "@/components/ui/cn";
import { Monogram } from "@/components/ui/Monogram";
import {
  type AdminUserAuthStatusDto,
  AI_ACTION_BADGES,
  AI_USAGE_STATUS_BADGES,
  CREDIT_ORDER_STATUS_META,
  CREDIT_TX_TYPE_LABELS,
} from "@/lib/admin/types";
import {
  CLUSTER_META,
  EMPLOYMENT_TYPE_LABELS,
  EXPERIENCE_LEVEL_SHORT_LABELS,
  getPortalDisplayLabel,
  WORK_MODE_LABELS,
} from "@/lib/catalog/format";

export interface AdminUserDetailDrawerProps {
  userId: string;
  currentAdminUserId: string;
  onClose: () => void;
  onUserUpdated: () => void;
}

type DrawerTab = "overview" | "credits" | "activity" | "security";

const TRACKER_STATUS_META: Readonly<Record<string, { label: string; variant: ChipVariant }>> = {
  saved: { label: "Disimpan", variant: "neutral" },
  applied: { label: "Sudah Melamar", variant: "crimson" },
  interview: { label: "Wawancara", variant: "amber" },
  offer: { label: "Penawaran", variant: "match" },
  rejected: { label: "Ditolak", variant: "rose" },
};

const MISSION_STATUS_META: Readonly<Record<string, { label: string; variant: ChipVariant }>> = {
  pending: { label: "Menunggu", variant: "amber" },
  approved: { label: "Disetujui", variant: "match" },
  rejected: { label: "Ditolak", variant: "rose" },
};

function formatWibDateTime(value: Date | string | null | undefined): string {
  if (!value) {
    return "—";
  }
  const ts = value instanceof Date ? value.getTime() : Date.parse(String(value));
  if (!Number.isFinite(ts)) {
    return "—";
  }
  return `${new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date(ts))} WIB`;
}

function formatRupiah(amount: number): string {
  return `Rp ${new Intl.NumberFormat("id-ID").format(Math.round(amount))}`;
}

export function AdminUserDetailDrawer({
  userId,
  currentAdminUserId,
  onClose,
  onUserUpdated,
}: AdminUserDetailDrawerProps) {
  const [activeTab, setActiveTab] = useState<DrawerTab>("overview");
  const [detail, setDetail] = useState<AdminUserDetailDto | null>(null);
  const [authStatus, setAuthStatus] = useState<AdminUserAuthStatusDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Credit adjustment form
  const [creditDeltaInput, setCreditDeltaInput] = useState("10");
  const [creditReason, setCreditReason] = useState("");
  const [isAdjustingCredits, setIsAdjustingCredits] = useState(false);

  // Role change form
  const [nextRole, setNextRole] = useState<"user" | "admin">("user");
  const [roleReason, setRoleReason] = useState("");
  const [isUpdatingRole, setIsUpdatingRole] = useState(false);

  // Auth moderation form
  const [banDuration, setBanDuration] = useState<"24h" | "168h" | "720h" | "876000h">("720h");
  const [authReason, setAuthReason] = useState("");
  const [authActionBusy, setAuthActionBusy] = useState<string | null>(null);

  const [actionNotice, setActionNotice] = useState<{
    tone: "match" | "danger";
    message: string;
  } | null>(null);

  const loadUserDetail = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setLoadError(null);

      try {
        const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
          method: "GET",
          cache: "no-store",
          signal,
        });
        const json = (await res.json().catch(() => null)) as {
          data?: {
            detail?: AdminUserDetailDto;
            authStatus?: AdminUserAuthStatusDto;
          };
          error?: { message?: string };
        } | null;

        if (!res.ok || !json?.data?.detail) {
          throw new Error(json?.error?.message ?? "Gagal memuat detail lengkap pengguna.");
        }

        if (!signal?.aborted) {
          setDetail(json.data.detail);
          setAuthStatus(json.data.authStatus ?? null);
          setNextRole(json.data.detail.profile.role);
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
        if (!signal?.aborted) {
          setLoadError(err instanceof Error ? err.message : "Gagal memuat detail pengguna.");
        }
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    [userId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadUserDetail(controller.signal);
    return () => controller.abort();
  }, [loadUserDetail]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isAdjustingCredits && !isUpdatingRole && !authActionBusy) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isAdjustingCredits, isUpdatingRole, authActionBusy, onClose]);

  async function handleAdjustCredits(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail || isAdjustingCredits) {
      return;
    }

    setActionNotice(null);
    const parsedDelta = Number(creditDeltaInput.trim());
    if (!Number.isInteger(parsedDelta) || parsedDelta === 0 || Math.abs(parsedDelta) > 10_000) {
      setActionNotice({
        tone: "danger",
        message: "Jumlah perubahan kredit harus bilangan bulat non-nol antara -10.000 s/d +10.000.",
      });
      return;
    }

    if (creditReason.trim().length < 4) {
      setActionNotice({
        tone: "danger",
        message: "Masukkan alasan penyesuaian kredit minimal 4 karakter.",
      });
      return;
    }

    setIsAdjustingCredits(true);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(detail.profile.id)}/credits`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          delta: parsedDelta,
          reason: creditReason.trim(),
        }),
      });

      const json = (await res.json().catch(() => null)) as {
        data?: {
          previousBalance?: number;
          newBalance?: number;
          delta?: number;
        };
        error?: { message?: string };
      } | null;

      if (!res.ok || !json?.data) {
        throw new Error(json?.error?.message ?? "Gagal menyesuaikan saldo kredit.");
      }

      setCreditReason("");
      setActionNotice({
        tone: "match",
        message: `Saldo kredit diperbarui dari ${json.data.previousBalance} menjadi ${json.data.newBalance} (${parsedDelta > 0 ? `+${parsedDelta}` : parsedDelta} kredit).`,
      });
      void loadUserDetail();
      onUserUpdated();
    } catch (err) {
      setActionNotice({
        tone: "danger",
        message: err instanceof Error ? err.message : "Gagal menyesuaikan saldo kredit.",
      });
    } finally {
      setIsAdjustingCredits(false);
    }
  }

  async function handleRoleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail || isUpdatingRole) {
      return;
    }

    setActionNotice(null);
    if (roleReason.trim().length < 4) {
      setActionNotice({
        tone: "danger",
        message: "Alasan perubahan peran minimal 4 karakter.",
      });
      return;
    }

    setIsUpdatingRole(true);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(detail.profile.id)}/role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: nextRole,
          reason: roleReason.trim(),
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        data?: { role?: "user" | "admin"; unchanged?: boolean };
        error?: { message?: string };
      } | null;

      if (!res.ok || !json?.data) {
        throw new Error(json?.error?.message ?? "Gagal mengubah peran pengguna.");
      }

      setRoleReason("");
      setActionNotice({
        tone: "match",
        message: json.data.unchanged
          ? `Peran akun sudah berada pada "${nextRole}".`
          : `Peran akun berhasil diubah menjadi "${nextRole}".`,
      });
      void loadUserDetail();
      onUserUpdated();
    } catch (err) {
      setActionNotice({
        tone: "danger",
        message: err instanceof Error ? err.message : "Gagal mengubah peran pengguna.",
      });
    } finally {
      setIsUpdatingRole(false);
    }
  }

  async function handleAuthModeration(
    action: "verify_email" | "ban" | "unban" | "revoke_sessions",
  ) {
    if (!detail || authActionBusy) {
      return;
    }
    setActionNotice(null);

    if (authReason.trim().length < 4) {
      setActionNotice({
        tone: "danger",
        message: "Masukkan alasan moderasi akun minimal 4 karakter sebelum melanjutkan.",
      });
      return;
    }

    setAuthActionBusy(action);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(detail.profile.id)}/auth`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          banDuration,
          reason: authReason.trim(),
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        data?: { message?: string };
        error?: { message?: string };
      } | null;

      if (!res.ok || !json?.data) {
        throw new Error(json?.error?.message ?? "Gagal menjalankan moderasi akun.");
      }

      setAuthReason("");
      setActionNotice({
        tone: "match",
        message: json.data.message ?? "Tindakan moderasi akun berhasil dijalankan.",
      });
      void loadUserDetail();
      onUserUpdated();
    } catch (err) {
      setActionNotice({
        tone: "danger",
        message: err instanceof Error ? err.message : "Gagal menjalankan moderasi akun.",
      });
    } finally {
      setAuthActionBusy(null);
    }
  }

  const displayName = detail?.profile.fullName?.trim() || detail?.profile.email || "Pengguna";
  const isSelf = detail?.profile.id === currentAdminUserId;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-obsidian/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Inspeksi Pengguna 360 Derajat"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Tutup panel pengguna"
        onClick={() => {
          if (!isAdjustingCredits && !isUpdatingRole && !authActionBusy) {
            onClose();
          }
        }}
        className="flex-1 cursor-default"
      />

      <aside className="relative flex h-full w-full max-w-3xl flex-col bg-white shadow-proof">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-hairline px-5 py-4">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-crimson">
              Inspeksi Pengguna 360°
            </p>
            <h2 className="mt-0.5 truncate text-base font-extrabold text-ink">
              {detail ? `${displayName} (${detail.profile.email})` : "Memuat profil pengguna..."}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={Boolean(isAdjustingCredits || isUpdatingRole || authActionBusy)}
            aria-label="Tutup panel detail pengguna"
            className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink-secondary hover:bg-canvas"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {isLoading && !detail ? (
            <div className="space-y-4">
              <div className="h-24 animate-pulse rounded-xl bg-canvas" />
              <div className="h-12 animate-pulse rounded-xl bg-canvas" />
              <div className="h-64 animate-pulse rounded-xl bg-canvas" />
            </div>
          ) : loadError || !detail ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-danger-border bg-danger-soft p-4 text-sm text-danger"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{loadError ?? "Profil pengguna tidak ditemukan."}</span>
            </div>
          ) : (
            <div className="space-y-5">
              {actionNotice ? (
                <div
                  role={actionNotice.tone === "danger" ? "alert" : "status"}
                  className={cn(
                    "flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium",
                    actionNotice.tone === "match"
                      ? "border-match-border bg-match-soft text-match"
                      : "border-danger-border bg-danger-soft text-danger",
                  )}
                >
                  {actionNotice.tone === "match" ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{actionNotice.message}</span>
                </div>
              ) : null}

              {/* Top User Summary Card */}
              <div className="bg-obsidian-surface rounded-2xl p-4 text-white shadow-proof sm:p-5">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 items-center gap-3.5">
                    <Monogram name={displayName} size="md" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Chip variant={detail.profile.role === "admin" ? "teal" : "neutral"}>
                          {detail.profile.role === "admin" ? "Admin" : "User"}
                        </Chip>
                        <Chip variant={detail.profile.emailVerifiedAt ? "match" : "amber"}>
                          {detail.profile.emailVerifiedAt
                            ? "Email Terverifikasi"
                            : "Belum Verifikasi"}
                        </Chip>
                        {authStatus?.isBanned ? <Chip variant="rose">Ditangguhkan</Chip> : null}
                        {isSelf ? <Chip variant="crimson">Akun Anda</Chip> : null}
                      </div>
                      <h3 className="mt-1.5 truncate text-lg font-extrabold">{displayName}</h3>
                      <p className="truncate text-xs text-white/75">{detail.profile.email}</p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-left sm:text-right">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-crimson-border">
                      Saldo Kredit AI
                    </p>
                    <p className="tnum-strict mt-0.5 text-2xl font-extrabold text-white">
                      {detail.wallet.balance}
                    </p>
                    <p className="text-[11px] text-white/75">
                      Kode:{" "}
                      <span className="font-mono font-semibold">
                        {detail.wallet.referralCode ?? "—"}
                      </span>
                    </p>
                  </div>
                </div>
              </div>

              {/* Drawer Navigation Tabs */}
              <div
                role="tablist"
                aria-label="Bagian detail pengguna"
                className="flex flex-wrap gap-1.5 rounded-xl border border-hairline bg-canvas p-1.5"
              >
                {(
                  [
                    { key: "overview", label: "Profil & Preferensi" },
                    { key: "credits", label: "Kredit & Order" },
                    { key: "activity", label: "CV & Aktivitas" },
                    { key: "security", label: "Peran & Keamanan" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab.key}
                    onClick={() => setActiveTab(tab.key)}
                    className={cn(
                      "min-h-[38px] flex-1 cursor-pointer rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap",
                      activeTab === tab.key
                        ? "bg-crimson text-white"
                        : "text-ink-secondary hover:bg-white hover:text-ink",
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* TAB 1: OVERVIEW */}
              {activeTab === "overview" ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-hairline bg-white p-4">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                      Identitas &amp; Preferensi Karier
                    </h4>
                    <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-2.5 text-xs sm:grid-cols-2">
                      <div>
                        <dt className="text-ink-muted">User ID</dt>
                        <dd className="break-all font-mono text-[11px] text-ink">
                          {detail.profile.id}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-ink-muted">Terdaftar / Terverifikasi</dt>
                        <dd className="font-medium text-ink">
                          {formatWibDateTime(detail.profile.createdAt)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-ink-muted">Kota &amp; Sistem Kerja</dt>
                        <dd className="font-semibold text-ink">
                          {detail.profile.preferredCity || "Semua kota"} ·{" "}
                          {detail.profile.preferredWorkMode
                            ? WORK_MODE_LABELS[detail.profile.preferredWorkMode]
                            : "Fleksibel"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-ink-muted">Preferensi Gaji</dt>
                        <dd className="font-semibold text-ink">
                          {detail.profile.preferredSalaryMin
                            ? `${formatRupiah(detail.profile.preferredSalaryMin)}+`
                            : "Tidak diset"}
                          {detail.profile.preferSalaryDisclosed ? " (Hanya gaji terbuka)" : ""}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-3 space-y-2 border-t border-hairline pt-3 text-xs">
                      <div>
                        <span className="font-semibold text-ink-muted">Klaster Diminati: </span>
                        {detail.profile.preferredClusters.length > 0 ? (
                          <span className="font-medium text-ink">
                            {detail.profile.preferredClusters
                              .map((c) => CLUSTER_META[c]?.label ?? c)
                              .join(", ")}
                          </span>
                        ) : (
                          <span className="text-ink-muted">Belum diatur</span>
                        )}
                      </div>

                      <div>
                        <span className="font-semibold text-ink-muted">Peran Target: </span>
                        {detail.profile.preferredRoles.length > 0 ? (
                          <span className="font-medium text-ink">
                            {detail.profile.preferredRoles.join(", ")}
                          </span>
                        ) : (
                          <span className="text-ink-muted">Belum diatur</span>
                        )}
                      </div>

                      <div>
                        <span className="font-semibold text-ink-muted">Tipe &amp; Level: </span>
                        <span className="font-medium text-ink">
                          {[
                            ...detail.profile.preferredEmploymentTypes.map(
                              (t) => EMPLOYMENT_TYPE_LABELS[t] ?? t,
                            ),
                            ...detail.profile.preferredExperienceLevels.map(
                              (l) => EXPERIENCE_LEVEL_SHORT_LABELS[l] ?? l,
                            ),
                          ].join(", ") || "Semua tipe & level"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Tracker + AI Stats + Referral */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-hairline bg-white p-4">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                          Tracker Lamaran
                        </h4>
                        <BriefcaseBusiness className="h-4 w-4 text-crimson" aria-hidden="true" />
                      </div>
                      <p className="tnum-strict mt-2 text-2xl font-extrabold text-ink">
                        {detail.applicationBreakdown.total}
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px]">
                        <Chip variant="neutral">
                          Simpan{" "}
                          <span className="tnum-strict">{detail.applicationBreakdown.saved}</span>
                        </Chip>
                        <Chip variant="crimson">
                          Lamar{" "}
                          <span className="tnum-strict">{detail.applicationBreakdown.applied}</span>
                        </Chip>
                        <Chip variant="amber">
                          Wawancara{" "}
                          <span className="tnum-strict">
                            {detail.applicationBreakdown.interview}
                          </span>
                        </Chip>
                        <Chip variant="match">
                          Penawaran{" "}
                          <span className="tnum-strict">{detail.applicationBreakdown.offer}</span>
                        </Chip>
                        <Chip variant="rose">
                          Ditolak{" "}
                          <span className="tnum-strict">
                            {detail.applicationBreakdown.rejected}
                          </span>
                        </Chip>
                      </div>
                    </div>

                    <div className="rounded-xl border border-hairline bg-white p-4">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                          Pemakaian AI (30 Hari) &amp; Referral
                        </h4>
                        <Cpu className="h-4 w-4 text-crimson" aria-hidden="true" />
                      </div>
                      <p className="tnum-strict mt-2 text-2xl font-extrabold text-ink">
                        {detail.aiStats30d.totalCalls}
                      </p>
                      <p className="mt-1 text-xs text-ink-muted">
                        <span className="tnum-strict text-match">
                          {detail.aiStats30d.successCalls}
                        </span>{" "}
                        sukses ·{" "}
                        <span className="tnum-strict text-accent-gap">
                          {detail.aiStats30d.rateLimitedCalls}
                        </span>{" "}
                        limit ·{" "}
                        <span className="tnum-strict text-danger">
                          {detail.aiStats30d.fallbackOrErrorCalls}
                        </span>{" "}
                        fallback/error
                      </p>
                      <div className="mt-2.5 border-t border-hairline pt-2.5 text-xs text-ink-secondary">
                        <p>
                          Undang teman:{" "}
                          <span className="tnum-strict font-bold">
                            {detail.referralInfo.referralsRewardedCount}
                          </span>{" "}
                          berhasil /{" "}
                          <span className="tnum-strict">
                            {detail.referralInfo.referralsSentCount}
                          </span>{" "}
                          klaim
                        </p>
                        {detail.referralInfo.referredBy ? (
                          <p className="mt-0.5 text-[11px] text-ink-muted">
                            Diundang oleh {detail.referralInfo.referredBy.inviterEmail} (
                            {detail.referralInfo.referredBy.referralCodeUsed})
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              {/* TAB 2: CREDITS & ORDERS */}
              {activeTab === "credits" ? (
                <div className="space-y-4">
                  {/* Wallet KPIs */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-xl border border-hairline bg-canvas/70 p-3">
                      <span className="text-[11px] font-medium text-ink-muted">Saldo Aktif</span>
                      <p className="tnum-strict mt-1 text-lg font-extrabold text-crimson">
                        {detail.wallet.balance}
                      </p>
                    </div>
                    <div className="rounded-xl border border-hairline bg-canvas/70 p-3">
                      <span className="text-[11px] font-medium text-ink-muted">Total Masuk</span>
                      <p className="tnum-strict mt-1 text-lg font-extrabold text-match">
                        +{detail.wallet.lifetimeEarned}
                      </p>
                    </div>
                    <div className="rounded-xl border border-hairline bg-canvas/70 p-3">
                      <span className="text-[11px] font-medium text-ink-muted">Total Terpakai</span>
                      <p className="tnum-strict mt-1 text-lg font-extrabold text-ink">
                        {detail.wallet.lifetimeSpent}
                      </p>
                    </div>
                    <div className="rounded-xl border border-hairline bg-canvas/70 p-3">
                      <span className="text-[11px] font-medium text-ink-muted">
                        Streak Check-in
                      </span>
                      <p className="tnum-strict mt-1 text-lg font-extrabold text-accent-gap">
                        {detail.wallet.currentCheckinStreak} hari
                      </p>
                    </div>
                  </div>

                  {/* Admin Credit Adjustment Form */}
                  <form
                    onSubmit={handleAdjustCredits}
                    className="rounded-xl border border-crimson-border bg-crimson-soft p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-bold text-crimson-dark">
                          Penyesuaian Saldo Kredit Manual
                        </h4>
                        <p className="text-xs text-crimson">
                          Tambah atau kurangi saldo kredit pengguna secara instan &amp; tercatat di
                          audit log.
                        </p>
                      </div>
                      <Coins className="h-5 w-5 text-crimson" aria-hidden="true" />
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {["+10", "+25", "+50", "+100", "-5", "-15"].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setCreditDeltaInput(preset.replace("+", ""))}
                          className="min-h-[32px] cursor-pointer rounded-lg border border-crimson-border bg-white px-2.5 text-xs font-bold text-crimson hover:bg-crimson-tint"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label
                          htmlFor="admin-credit-delta"
                          className="block text-xs font-semibold text-crimson-dark"
                        >
                          Delta Kredit (+/-) *
                        </label>
                        <input
                          id="admin-credit-delta"
                          type="number"
                          required
                          value={creditDeltaInput}
                          onChange={(e) => setCreditDeltaInput(e.target.value)}
                          className="mt-1 min-h-[40px] w-full rounded-lg border border-crimson-border bg-white px-3 text-sm font-bold text-ink"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label
                          htmlFor="admin-credit-reason"
                          className="block text-xs font-semibold text-crimson-dark"
                        >
                          Alasan Penyesuaian (wajib, min 4 karakter) *
                        </label>
                        <input
                          id="admin-credit-reason"
                          type="text"
                          required
                          minLength={4}
                          maxLength={240}
                          value={creditReason}
                          onChange={(e) => setCreditReason(e.target.value)}
                          placeholder="Contoh: Kompensasi kendala OCR PDF atau bonus promo"
                          className="mt-1 min-h-[40px] w-full rounded-lg border border-crimson-border bg-white px-3 text-sm text-ink"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        disabled={isAdjustingCredits}
                        className="min-h-[40px]"
                      >
                        {isAdjustingCredits ? (
                          <>
                            <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                            <span>Memproses...</span>
                          </>
                        ) : (
                          <span>Terapkan Perubahan Kredit</span>
                        )}
                      </Button>
                    </div>
                  </form>

                  {/* Recent Credit Transactions */}
                  <div className="rounded-xl border border-hairline bg-white p-4">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                      Riwayat Mutasi Kredit Terbaru
                    </h4>
                    {detail.recentTransactions.length === 0 ? (
                      <p className="mt-3 text-xs text-ink-muted">Belum ada mutasi kredit.</p>
                    ) : (
                      <div className="mt-3 divide-y divide-hairline">
                        {detail.recentTransactions.map((tx) => (
                          <div
                            key={tx.id}
                            className="flex items-start justify-between gap-3 py-2.5 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-ink">
                                {CREDIT_TX_TYPE_LABELS[tx.txType] ?? tx.txType}
                              </p>
                              <p className="text-ink-secondary">{tx.description}</p>
                              <p className="mt-0.5 text-[11px] text-ink-muted">
                                {formatWibDateTime(tx.createdAt)}
                              </p>
                            </div>
                            <div className="shrink-0 text-right">
                              <span
                                className={cn(
                                  "tnum-strict font-extrabold",
                                  tx.amount >= 0 ? "text-match" : "text-danger",
                                )}
                              >
                                {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}
                              </span>
                              <p className="text-[11px] text-ink-muted">
                                Saldo <span className="tnum-strict">{tx.balanceAfter}</span>
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Orders & Missions */}
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    <div className="rounded-xl border border-hairline bg-white p-4">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                          Order Top-Up Midtrans
                        </h4>
                        <CreditCard className="h-4 w-4 text-crimson" aria-hidden="true" />
                      </div>
                      {detail.recentOrders.length === 0 ? (
                        <p className="mt-3 text-xs text-ink-muted">Belum ada transaksi top-up.</p>
                      ) : (
                        <div className="mt-3 space-y-2.5">
                          {detail.recentOrders.map((order) => {
                            const meta = CREDIT_ORDER_STATUS_META[order.status] ?? {
                              label: order.status,
                              variant: "neutral" as const,
                            };
                            return (
                              <div
                                key={order.id}
                                className="rounded-lg border border-hairline bg-canvas/70 p-2.5 text-xs"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-mono text-[11px] font-bold text-ink">
                                    {order.orderId}
                                  </span>
                                  <Chip variant={meta.variant}>{meta.label}</Chip>
                                </div>
                                <p className="mt-1 text-ink-secondary">
                                  {order.packageName} (+
                                  <span className="tnum-strict">{order.creditsAmount}</span> cr) ·{" "}
                                  {formatRupiah(order.grossAmountIdr)}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl border border-hairline bg-white p-4">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                          Klaim &amp; Bukti Misi
                        </h4>
                        <Award className="h-4 w-4 text-accent-gap" aria-hidden="true" />
                      </div>
                      {detail.missionClaims.length === 0 &&
                      detail.missionSubmissions.length === 0 ? (
                        <p className="mt-3 text-xs text-ink-muted">
                          Belum ada klaim atau submisi misi.
                        </p>
                      ) : (
                        <div className="mt-3 space-y-2 text-xs">
                          {detail.missionClaims.map((claim) => (
                            <div
                              key={claim.id}
                              className="flex items-center justify-between rounded-lg border border-hairline bg-canvas/70 px-3 py-2"
                            >
                              <span>
                                {claim.missionKey} ({claim.periodKey})
                              </span>
                              <span className="tnum-strict font-bold text-match">
                                +{claim.creditsAwarded}
                              </span>
                            </div>
                          ))}
                          {detail.missionSubmissions.map((sub) => {
                            const sm = MISSION_STATUS_META[sub.status] ?? {
                              label: sub.status,
                              variant: "neutral" as const,
                            };
                            return (
                              <div
                                key={sub.id}
                                className="flex items-center justify-between rounded-lg border border-hairline bg-canvas/70 px-3 py-2"
                              >
                                <span>{sub.missionKey}</span>
                                <Chip variant={sm.variant}>{sm.label}</Chip>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : null}

              {/* TAB 3: CV & ACTIVITY */}
              {activeTab === "activity" ? (
                <div className="space-y-4">
                  {/* CV Profiles */}
                  <div className="rounded-xl border border-hairline bg-white p-4">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                        Daftar CV Tersimpan ({detail.cvProfiles.length})
                      </h4>
                      <FileText className="h-4 w-4 text-crimson" aria-hidden="true" />
                    </div>
                    {detail.cvProfiles.length === 0 ? (
                      <p className="mt-3 text-xs text-ink-muted">Belum mengunggah CV.</p>
                    ) : (
                      <div className="mt-3 space-y-2.5">
                        {detail.cvProfiles.map((cv) => (
                          <div
                            key={cv.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-hairline bg-canvas/70 p-3 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-bold text-ink">{cv.label}</span>
                                {cv.isActive ? <Chip variant="match">CV Aktif</Chip> : null}
                                {cv.shareUnlockedAt ? (
                                  <Chip variant="crimson">Share Terbuka</Chip>
                                ) : null}
                              </div>
                              <p className="mt-0.5 text-ink-secondary">
                                {cv.targetRole ? `Target: ${cv.targetRole} · ` : ""}
                                {cv.fileName ?? "Tanpa nama file"}
                              </p>
                              <p className="text-[11px] text-ink-muted">
                                {formatWibDateTime(cv.createdAt)}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="tnum-strict text-base font-extrabold text-crimson">
                                {cv.overallScore !== null ? `${cv.overallScore}/100` : "—"}
                              </p>
                              {cv.readinessLabel ? (
                                <p className="text-[11px] text-ink-muted">{cv.readinessLabel}</p>
                              ) : null}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Recent Tracker Applications */}
                  <div className="rounded-xl border border-hairline bg-white p-4">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                      Lamaran Tracker Terbaru
                    </h4>
                    {detail.recentApplications.length === 0 ? (
                      <p className="mt-3 text-xs text-ink-muted">Belum ada lamaran tersimpan.</p>
                    ) : (
                      <div className="mt-3 divide-y divide-hairline">
                        {detail.recentApplications.map((app) => {
                          const meta = TRACKER_STATUS_META[app.status] ?? {
                            label: app.status,
                            variant: "neutral" as const,
                          };
                          return (
                            <div
                              key={app.id}
                              className="flex items-center justify-between gap-3 py-2.5 text-xs"
                            >
                              <div className="min-w-0">
                                <Link
                                  href={`/jobs/${app.jobId}`}
                                  target="_blank"
                                  className="block truncate font-bold text-ink hover:text-crimson hover:underline"
                                >
                                  {app.jobTitle}
                                </Link>
                                <p className="text-ink-muted">
                                  {app.companyName} · {getPortalDisplayLabel(app.sourcePortal)}
                                </p>
                              </div>
                              <Chip variant={meta.variant}>{meta.label}</Chip>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Recent Cover Letters & AI Logs */}
                  <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
                    <div className="rounded-xl border border-hairline bg-white p-4">
                      <h4 className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                        Surat Lamaran ({detail.coverLettersCount})
                      </h4>
                      {detail.recentCoverLetters.length === 0 ? (
                        <p className="mt-3 text-xs text-ink-muted">Belum ada surat lamaran.</p>
                      ) : (
                        <div className="mt-3 space-y-2 text-xs">
                          {detail.recentCoverLetters.map((cl) => (
                            <div
                              key={cl.id}
                              className="rounded-lg border border-hairline bg-canvas/70 p-2.5"
                            >
                              <p className="truncate font-bold text-ink">{cl.jobTitle}</p>
                              <p className="text-ink-muted">
                                {cl.companyName} · {cl.tone} · {cl.language.toUpperCase()}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl border border-hairline bg-white p-4">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                          Log AI Terbaru
                        </h4>
                        <Sparkles className="h-4 w-4 text-crimson" aria-hidden="true" />
                      </div>
                      {detail.recentAiLogs.length === 0 ? (
                        <p className="mt-3 text-xs text-ink-muted">Belum ada riwayat AI.</p>
                      ) : (
                        <div className="mt-3 space-y-2 text-xs">
                          {detail.recentAiLogs.map((log) => {
                            const actionMeta = AI_ACTION_BADGES[log.actionType];
                            const statusMeta = AI_USAGE_STATUS_BADGES[log.status];
                            return (
                              <div
                                key={log.id}
                                className="flex items-center justify-between gap-2 rounded-lg border border-hairline bg-canvas/70 px-3 py-2"
                              >
                                <div className="min-w-0">
                                  <p className="font-semibold text-ink">
                                    {actionMeta?.label ?? log.actionType}
                                  </p>
                                  <p className="text-[11px] text-ink-muted">
                                    {formatWibDateTime(log.createdAt)}
                                  </p>
                                </div>
                                <div className="shrink-0 text-right">
                                  <Chip variant={statusMeta?.variant ?? "amber"}>
                                    {statusMeta?.label ?? log.status}
                                  </Chip>
                                  {log.latencyMs !== null ? (
                                    <p className="mt-0.5 text-[11px] text-ink-muted">
                                      {log.latencyMs} ms
                                    </p>
                                  ) : null}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : null}

              {/* TAB 4: ROLE & SECURITY MODERATION */}
              {activeTab === "security" ? (
                <div className="space-y-4">
                  {/* Role Update Card */}
                  <form
                    onSubmit={handleRoleSubmit}
                    className="rounded-xl border border-hairline bg-white p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-bold text-ink">Manajemen Peran Akun (Role)</h4>
                        <p className="text-xs text-ink-muted">
                          Promosikan pengguna terverifikasi menjadi admin atau turunkan kembali ke
                          user biasa.
                        </p>
                      </div>
                      <ShieldCheck className="h-5 w-5 text-crimson" aria-hidden="true" />
                    </div>

                    {isSelf ? (
                      <div className="flex items-start gap-2 rounded-lg border border-accent-gap-border bg-accent-gap-soft p-3 text-xs text-accent-gap">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          Demi keamanan, kamu tidak dapat menurunkan peran akun milikmu sendiri.
                        </span>
                      </div>
                    ) : null}

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label
                          htmlFor="admin-user-role-select"
                          className="block text-xs font-semibold text-ink-secondary"
                        >
                          Peran Target
                        </label>
                        <select
                          id="admin-user-role-select"
                          value={nextRole}
                          onChange={(e) => setNextRole(e.target.value as "user" | "admin")}
                          className="mt-1 min-h-[40px] w-full rounded-lg border border-input-border bg-white px-3 text-sm font-semibold text-ink"
                        >
                          <option value="user">User Biasa</option>
                          <option value="admin">Administrator</option>
                        </select>
                      </div>

                      <div className="sm:col-span-2">
                        <label
                          htmlFor="admin-user-role-reason"
                          className="block text-xs font-semibold text-ink-secondary"
                        >
                          Alasan Perubahan Peran *
                        </label>
                        <input
                          id="admin-user-role-reason"
                          type="text"
                          required
                          minLength={4}
                          maxLength={240}
                          value={roleReason}
                          onChange={(e) => setRoleReason(e.target.value)}
                          placeholder="Contoh: Penambahan anggota tim operasional Latih Karir"
                          className="mt-1 min-h-[40px] w-full rounded-lg border border-input-border bg-white px-3 text-sm text-ink"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <Button
                        type="submit"
                        variant="secondary"
                        size="sm"
                        disabled={
                          isUpdatingRole ||
                          nextRole === detail.profile.role ||
                          (isSelf && nextRole !== "admin")
                        }
                        className="min-h-[40px]"
                      >
                        {isUpdatingRole ? (
                          <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <UserCheck className="h-4 w-4" aria-hidden="true" />
                        )}
                        <span>Simpan Perubahan Peran</span>
                      </Button>
                    </div>
                  </form>

                  {/* Auth Moderation Card */}
                  <div className="rounded-xl border border-hairline bg-white p-4 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-bold text-ink">
                          Moderasi Autentikasi &amp; Sesi (Supabase Auth)
                        </h4>
                        <p className="text-xs text-ink-muted">
                          Status sesi login, verifikasi email darurat, pencabutan sesi, dan
                          penangguhan akun.
                        </p>
                      </div>
                      <KeyRound className="h-5 w-5 text-crimson" aria-hidden="true" />
                    </div>

                    {authStatus?.available ? (
                      <dl className="grid grid-cols-1 gap-3 rounded-lg border border-hairline bg-canvas/70 p-3 text-xs sm:grid-cols-2">
                        <div>
                          <dt className="text-ink-muted">Login Terakhir</dt>
                          <dd className="font-semibold text-ink">
                            {formatWibDateTime(authStatus.lastSignInAt)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-ink-muted">Provider Login</dt>
                          <dd className="font-semibold text-ink">
                            {authStatus.providers.length > 0
                              ? authStatus.providers.join(", ")
                              : "email"}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-ink-muted">Konfirmasi Email Auth</dt>
                          <dd className="font-semibold text-ink">
                            {formatWibDateTime(authStatus.emailConfirmedAt)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-ink-muted">Status Penangguhan</dt>
                          <dd
                            className={cn(
                              "font-bold",
                              authStatus.isBanned ? "text-danger" : "text-match",
                            )}
                          >
                            {authStatus.isBanned
                              ? `Ditangguhkan s/d ${formatWibDateTime(authStatus.bannedUntil)}`
                              : "Aktif (Tidak ditangguhkan)"}
                          </dd>
                        </div>
                      </dl>
                    ) : (
                      <div className="rounded-lg border border-accent-gap-border bg-accent-gap-soft p-3 text-xs text-accent-gap">
                        Detail status Supabase Auth tidak tersedia di lingkungan saat ini (periksa
                        service role key atau koneksi auth).
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="admin-auth-reason"
                        className="block text-xs font-semibold text-ink-secondary"
                      >
                        Alasan Tindakan Moderasi (wajib diisi sebelum mengeksekusi) *
                      </label>
                      <input
                        id="admin-auth-reason"
                        type="text"
                        maxLength={240}
                        value={authReason}
                        onChange={(e) => setAuthReason(e.target.value)}
                        placeholder="Contoh: Aktivitas spam terdeteksi atau permintaan reset sesi dari pengguna"
                        className="mt-1 min-h-[40px] w-full rounded-lg border border-input-border bg-white px-3 text-sm text-ink"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      {!detail.profile.emailVerifiedAt ? (
                        <Button
                          type="button"
                          variant="soft"
                          size="sm"
                          disabled={Boolean(authActionBusy)}
                          onClick={() => void handleAuthModeration("verify_email")}
                          className="min-h-[40px]"
                        >
                          {authActionBusy === "verify_email" ? (
                            <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                          ) : (
                            <MailCheck className="h-4 w-4" aria-hidden="true" />
                          )}
                          <span>Verifikasi Email Manual</span>
                        </Button>
                      ) : null}

                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={Boolean(authActionBusy) || isSelf}
                        onClick={() => void handleAuthModeration("revoke_sessions")}
                        className="min-h-[40px]"
                      >
                        {authActionBusy === "revoke_sessions" ? (
                          <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <LogOut className="h-4 w-4" aria-hidden="true" />
                        )}
                        <span>Cabut Semua Sesi Aktif</span>
                      </Button>

                      {authStatus?.isBanned ? (
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={Boolean(authActionBusy)}
                          onClick={() => void handleAuthModeration("unban")}
                          className="min-h-[40px]"
                        >
                          {authActionBusy === "unban" ? (
                            <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                          ) : (
                            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                          )}
                          <span>Cabut Penangguhan (Unban)</span>
                        </Button>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label="Durasi penangguhan akun"
                            value={banDuration}
                            onChange={(e) =>
                              setBanDuration(e.target.value as "24h" | "168h" | "720h" | "876000h")
                            }
                            className="min-h-[40px] rounded-lg border border-danger-border bg-white px-2.5 text-xs font-semibold text-ink"
                          >
                            <option value="24h">24 Jam</option>
                            <option value="168h">7 Hari</option>
                            <option value="720h">30 Hari</option>
                            <option value="876000h">Permanen (100 thn)</option>
                          </select>
                          <Button
                            type="button"
                            variant="danger"
                            size="sm"
                            disabled={
                              Boolean(authActionBusy) || isSelf || detail.profile.role === "admin"
                            }
                            onClick={() => void handleAuthModeration("ban")}
                            className="min-h-[40px]"
                          >
                            {authActionBusy === "ban" ? (
                              <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                            ) : (
                              <UserX className="h-4 w-4" aria-hidden="true" />
                            )}
                            <span>Tangguhkan Akun</span>
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
