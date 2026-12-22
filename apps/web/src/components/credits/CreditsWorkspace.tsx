"use client";

import type {
  CreditOrderDto,
  CreditOverviewDto,
  CreditPackageDefinition,
  CreditPackageKey,
  CreditTxType,
} from "@lamarin/db";
import { CREDIT_COSTS, CREDIT_MISSIONS, MAX_MISSION_PROOF_BYTES } from "@lamarin/db/credits";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  CreditCard,
  Crown,
  ExternalLink,
  FilePenLine,
  Flame,
  Gift,
  History,
  Info,
  Loader2,
  MessageCircle,
  RefreshCw,
  RotateCcw,
  ScanText,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  Users,
  Video,
  X,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  type DragEvent,
  type SyntheticEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Chip, type ChipVariant } from "@/components/ui/Chip";
import { cn } from "@/components/ui/cn";
import { SmartScrollRail } from "@/components/ui/SmartScrollRail";
import { resolvePublicAppOrigin } from "@/lib/auth/client-config";
import {
  clearPendingReferralCode,
  dispatchCreditsUpdated,
  readPendingReferralCode,
} from "@/lib/credits/client";
import type { MidtransPublicConfig } from "@/lib/payments/midtrans";

interface MidtransSnapCallbacks {
  onSuccess?: (result: unknown) => void;
  onPending?: (result: unknown) => void;
  onError?: (result: unknown) => void;
  onClose?: () => void;
}

interface MidtransWindow extends Window {
  snap?: {
    pay: (snapToken: string, callbacks?: MidtransSnapCallbacks) => void;
  };
}

export interface CreditsWorkspaceProps {
  initialOverview: CreditOverviewDto;
  packages: readonly CreditPackageDefinition[];
  costs?: {
    CV_REVIEW: number;
    CV_BUILDER?: number;
    INTERVIEW?: number;
    NL_SEARCH: number;
    DEEP_MATCH: number;
  };
  youtubeIntroUrl: string | null;
  midtrans: MidtransPublicConfig;
  cspNonce?: string | null;
}

const ORDER_STATUS_META: Readonly<Record<string, { label: string; variant: ChipVariant }>> = {
  created: { label: "Menyiapkan", variant: "neutral" },
  pending: { label: "Menunggu Bayar", variant: "amber" },
  paid: { label: "Lunas", variant: "match" },
  failed: { label: "Gagal", variant: "rose" },
  expired: { label: "Kedaluwarsa", variant: "neutral" },
  canceled: { label: "Dibatalkan", variant: "neutral" },
  refunded: { label: "Refund", variant: "rose" },
};

const PACKAGE_META: Readonly<
  Record<
    CreditPackageKey,
    {
      subtitle: string;
      paymentHint: string;
      ctaLabel: string;
    }
  >
> = {
  mini: {
    subtitle: "Tambah saldo cepat",
    paymentHint: "QRIS & E-Wallet instan",
    ctaLabel: "Beli Paket Mini",
  },
  starter: {
    subtitle: "Siap bedah CV pertama",
    paymentHint: "QRIS & E-Wallet instan",
    ctaLabel: "Beli Paket Starter",
  },
  pejuang: {
    subtitle: "Pilihan paling populer",
    paymentHint: "QRIS, E-Wallet & Virtual Account",
    ctaLabel: "Pilih Paket Pejuang",
  },
  allout: {
    subtitle: "Pencarian karier & lamaran intensif",
    paymentHint: "Semua metode pembayaran aktif",
    ctaLabel: "Beli All-Out Karier",
  },
};

function buildPackageHighlights(
  pkg: CreditPackageDefinition,
  costs: { cvReviewCost: number; nlSearchCost: number; deepMatchCost: number },
): string[] {
  const meta = PACKAGE_META[pkg.key];
  const { cvReviewCost, nlSearchCost, deepMatchCost } = costs;

  if (pkg.key === "mini") {
    return [
      nlSearchCost > 0
        ? `${Math.floor(pkg.credits / nlSearchCost)}x Pencarian Pintar AI (${nlSearchCost} cr)`
        : "Pencarian Pintar AI (Gratis)",
      deepMatchCost > 0
        ? `${Math.floor(pkg.credits / deepMatchCost)}x Saran Taktis Lamaran (${deepMatchCost} cr)`
        : "Saran Taktis Lamaran (Gratis)",
      meta.paymentHint,
    ];
  }

  if (pkg.key === "starter") {
    const cvCount = cvReviewCost > 0 ? Math.floor(pkg.credits / cvReviewCost) : 0;
    const remainder = cvReviewCost > 0 ? pkg.credits - cvCount * cvReviewCost : pkg.credits;
    const remainderSearchCount = nlSearchCost > 0 ? Math.floor(remainder / nlSearchCost) : 0;
    return [
      cvReviewCost > 0
        ? `${cvCount}x AI CV Review Lengkap (${cvReviewCost} cr)`
        : "AI CV Review Lengkap (Gratis)",
      nlSearchCost > 0
        ? remainderSearchCount > 0
          ? `Plus ${remainderSearchCount}x Pencarian Pintar AI (${nlSearchCost} cr)`
          : `${Math.floor(pkg.credits / nlSearchCost)}x Pencarian Pintar AI (${nlSearchCost} cr)`
        : "Pencarian Pintar AI (Gratis)",
      meta.paymentHint,
    ];
  }

  const cvCount = cvReviewCost > 0 ? Math.floor(pkg.credits / cvReviewCost) : 0;
  const deepCount = deepMatchCost > 0 ? Math.floor(pkg.credits / deepMatchCost) : 0;
  const searchCount = nlSearchCost > 0 ? Math.floor(pkg.credits / nlSearchCost) : 0;

  return [
    cvReviewCost > 0
      ? `${cvCount}x AI CV Review Lengkap (${cvCount * cvReviewCost} cr)`
      : "AI CV Review Lengkap (Gratis)",
    deepMatchCost > 0 && nlSearchCost > 0
      ? `Atau ${deepCount}x Saran Taktis / ${searchCount}x AI Search`
      : "Fleksibel untuk AI Search & Saran Taktis",
    meta.paymentHint,
  ];
}

const MIDTRANS_CHANNEL_LABELS = [
  "QRIS Instan",
  "GoPay",
  "ShopeePay",
  "BCA VA",
  "BNI VA",
  "BRI VA",
  "Mandiri",
] as const;

function formatRupiah(amount: number): string {
  return `Rp ${new Intl.NumberFormat("id-ID").format(Math.round(amount))}`;
}

function formatWibDateTime(value: Date | string | null): string {
  if (!value) {
    return "—";
  }
  const timestamp = value instanceof Date ? value.getTime() : Date.parse(String(value));
  if (!Number.isFinite(timestamp)) {
    return "—";
  }
  return `${new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date(timestamp))} WIB`;
}

function formatWibDateOnly(dateString: string | null): string | null {
  if (!dateString) {
    return null;
  }
  const timestamp = Date.parse(`${dateString}T00:00:00+07:00`);
  if (!Number.isFinite(timestamp)) {
    return null;
  }
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(timestamp));
}

async function copyText(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  return false;
}

function resolveDocumentScriptNonce(fallbackNonce?: string | null): string | null {
  if (typeof document !== "undefined") {
    const existingWithNonce = document.querySelector<HTMLScriptElement>("script[nonce]");
    const domNonce = existingWithNonce?.nonce || existingWithNonce?.getAttribute("nonce");
    if (domNonce && domNonce.trim().length > 0) {
      return domNonce.trim();
    }
  }
  const cleanFallback = fallbackNonce?.trim();
  return cleanFallback && cleanFallback.length > 0 ? cleanFallback : null;
}

function loadMidtransSnapScript(
  scriptUrl: string,
  clientKey: string,
  cspNonce?: string | null,
): Promise<boolean> {
  if (typeof window === "undefined") {
    return Promise.resolve(false);
  }
  const snapWin = window as MidtransWindow;
  if (snapWin.snap && typeof snapWin.snap.pay === "function") {
    return Promise.resolve(true);
  }

  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[data-lamarin-midtrans="1"]`);
    if (existing) {
      if (snapWin.snap && typeof snapWin.snap.pay === "function") {
        resolve(true);
        return;
      }
      existing.addEventListener("load", () => resolve(Boolean(snapWin.snap)), { once: true });
      existing.addEventListener("error", () => resolve(false), { once: true });
      return;
    }

    const script = document.createElement("script");
    const activeNonce = resolveDocumentScriptNonce(cspNonce);
    if (activeNonce) {
      script.nonce = activeNonce;
      script.setAttribute("nonce", activeNonce);
    }
    script.src = scriptUrl;
    script.async = true;
    script.dataset.clientKey = clientKey;
    script.dataset.lamarinMidtrans = "1";
    script.onload = () => resolve(Boolean((window as MidtransWindow).snap));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}

function getTxVisualMeta(txType: CreditTxType, amount: number) {
  if (txType === "topup_refund") {
    return {
      icon: RotateCcw,
      wrapClass: "bg-danger-soft text-danger border border-danger-border",
      badgeClass: "bg-danger-soft text-danger",
    };
  }
  if (txType === "ai_refund") {
    return {
      icon: RotateCcw,
      wrapClass: "bg-crimson-soft text-crimson border border-crimson-border",
      badgeClass: "bg-crimson-soft text-crimson",
    };
  }
  if (amount > 0) {
    return {
      icon: ArrowDownLeft,
      wrapClass: "bg-match-soft text-match border border-match-border",
      badgeClass: "bg-match-soft text-match",
    };
  }
  return {
    icon: ArrowUpRight,
    wrapClass: "bg-canvas text-ink-secondary border border-hairline",
    badgeClass: "bg-canvas text-ink-secondary",
  };
}

export function CreditsWorkspace({
  initialOverview,
  packages,
  costs = CREDIT_COSTS,
  youtubeIntroUrl,
  midtrans,
  cspNonce = null,
}: CreditsWorkspaceProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const syncedCallbackOrderRef = useRef<string | null>(null);

  const [overview, setOverview] = useState<CreditOverviewDto>(initialOverview);
  const [banner, setBanner] = useState<{
    tone: "match" | "amber" | "danger";
    message: string;
  } | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Daily check-in state
  const [isCheckingIn, setIsCheckingIn] = useState(false);

  // Auto-mission claim state
  const [claimingMissionKey, setClaimingMissionKey] = useState<string | null>(null);

  // YouTube proof upload state
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreviewUrl, setProofPreviewUrl] = useState<string | null>(null);
  const [proofNote, setProofNote] = useState("");
  const [isUploadingProof, setIsUploadingProof] = useState(false);
  const [isDraggingProof, setIsDraggingProof] = useState(false);

  // Referral state
  const [copiedKey, setCopiedKey] = useState<"code" | "link" | null>(null);
  const [referralInput, setReferralInput] = useState("");
  const [isApplyingReferral, setIsApplyingReferral] = useState(false);

  // Midtrans checkout state
  const [buyingPackageKey, setBuyingPackageKey] = useState<CreditPackageKey | null>(null);
  const [syncingOrderId, setSyncingOrderId] = useState<string | null>(null);
  const [fallbackCheckoutOrder, setFallbackCheckoutOrder] = useState<{
    orderId: string;
    redirectUrl: string;
  } | null>(null);

  // Segmented wallet tab & history sub-tab
  const [walletTab, setWalletTab] = useState<"packages" | "missions" | "referral" | "history">(
    "packages",
  );
  const [historyTab, setHistoryTab] = useState<"transactions" | "orders">("transactions");

  useEffect(() => {
    function syncHashTab() {
      const hash = window.location.hash.toLowerCase();
      if (hash === "#misi" || hash === "#missions") {
        setWalletTab("missions");
      } else if (hash === "#referral") {
        setWalletTab("referral");
      } else if (hash === "#riwayat" || hash === "#mutasi" || hash === "#history") {
        setWalletTab("history");
      } else if (hash === "#topup" || hash === "#packages") {
        setWalletTab("packages");
      }
    }
    syncHashTab();
    window.addEventListener("hashchange", syncHashTab);
    return () => window.removeEventListener("hashchange", syncHashTab);
  }, []);

  const appOrigin = useMemo(() => resolvePublicAppOrigin(), []);
  const inviteLink = useMemo(
    () => `${appOrigin}/register?ref=${encodeURIComponent(overview.referrals.referralCode)}`,
    [appOrigin, overview.referrals.referralCode],
  );
  const whatsappShareUrl = useMemo(() => {
    const shareText = `Yuk cek kecocokan CV & cari lowongan kerja di Latih Karir! Daftar pakai link ini biar dapat bonus +5 kredit gratis setelah AI CV Review pertama: ${inviteLink}`;
    return `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  }, [inviteLink]);

  useEffect(() => {
    dispatchCreditsUpdated(overview.wallet.balance);
  }, [overview.wallet.balance]);
  useEffect(() => {
    if (overview.referrals.canApplyReferralCode) {
      const pending = readPendingReferralCode();
      if (pending) {
        setReferralInput((prev) => prev || pending);
      }
    }
  }, [overview.referrals.canApplyReferralCode]);

  useEffect(() => {
    return () => {
      if (proofPreviewUrl) {
        URL.revokeObjectURL(proofPreviewUrl);
      }
    };
  }, [proofPreviewUrl]);

  const refreshOverview = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const res = await fetch("/api/credits", { method: "GET", cache: "no-store" });
      const json = (await res.json().catch(() => null)) as {
        data?: { overview?: CreditOverviewDto };
      } | null;
      if (res.ok && json?.data?.overview) {
        setOverview(json.data.overview);
        dispatchCreditsUpdated(json.data.overview.wallet.balance);
      }
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  const syncOrderStatus = useCallback(
    async (orderId: string, options: { silentPending?: boolean } = {}) => {
      setSyncingOrderId(orderId);
      try {
        const res = await fetch(`/api/credits/orders/${encodeURIComponent(orderId)}/sync`, {
          method: "POST",
        });
        const json = (await res.json().catch(() => null)) as {
          data?: {
            order?: CreditOrderDto;
            synced?: boolean;
            creditsGranted?: number;
            walletBalance?: number | null;
            statusMessage?: string;
          };
          error?: { message?: string };
        } | null;

        if (!res.ok || !json?.data) {
          setBanner({
            tone: "danger",
            message: json?.error?.message ?? "Gagal memeriksa status pembayaran.",
          });
          return;
        }

        const { order, creditsGranted, statusMessage } = json.data;
        if (order?.status === "paid") {
          setFallbackCheckoutOrder(null);
          setBanner({
            tone: "match",
            message:
              creditsGranted && creditsGranted > 0
                ? `Pembayaran berhasil! +${creditsGranted} kredit sudah masuk ke saldomu.`
                : (statusMessage ?? "Pembayaran terkonfirmasi dan kredit sudah aktif."),
          });
          await refreshOverview();
          router.refresh();
        } else if (!options.silentPending) {
          setBanner({
            tone: order?.status === "failed" || order?.status === "expired" ? "danger" : "amber",
            message: statusMessage ?? "Status pesanan diperbarui.",
          });
          await refreshOverview();
        }
      } catch {
        setBanner({
          tone: "danger",
          message: "Koneksi terputus saat memverifikasi status pembayaran.",
        });
      } finally {
        setSyncingOrderId(null);
      }
    },
    [refreshOverview, router],
  );

  // Sync automatically if returning from Midtrans redirect (?order_id=...)
  useEffect(() => {
    const callbackOrderId = searchParams.get("order_id")?.trim();
    if (!callbackOrderId || syncedCallbackOrderRef.current === callbackOrderId) {
      return;
    }
    syncedCallbackOrderRef.current = callbackOrderId;
    void syncOrderStatus(callbackOrderId);
  }, [searchParams, syncOrderStatus]);

  async function handleDailyCheckin() {
    if (isCheckingIn || overview.wallet.checkedInTodayWib) {
      return;
    }
    setIsCheckingIn(true);
    setBanner(null);
    try {
      const res = await fetch("/api/credits/checkin", { method: "POST" });
      const json = (await res.json().catch(() => null)) as {
        data?: {
          alreadyClaimed: boolean;
          creditsAwarded: number;
          balance: number;
          streak: number;
          isStreakBonus: boolean;
          streakResetFrom?: number | null;
        };
        error?: { message?: string };
      } | null;

      if (!res.ok || !json?.data) {
        setBanner({
          tone: "danger",
          message: json?.error?.message ?? "Gagal melakukan check-in harian.",
        });
        return;
      }

      if (json.data.alreadyClaimed) {
        setBanner({
          tone: "amber",
          message: "Kamu sudah check-in hari ini (WIB). Kembali lagi besok untuk lanjut streak!",
        });
      } else if (json.data.streakResetFrom && json.data.streakResetFrom > 0) {
        setBanner({
          tone: "match",
          message: `Check-in hari ke-${json.data.streak} berhasil (+${json.data.creditsAwarded} kredit)! Streak sebelumnya (${json.data.streakResetFrom} hari) terputus karena terlewat 1+ hari WIB.`,
        });
      } else {
        setBanner({
          tone: "match",
          message: json.data.isStreakBonus
            ? `Selamat! Streak hari ke-${json.data.streak} berhadiah +${json.data.creditsAwarded} kredit!`
            : `Check-in hari ke-${json.data.streak} berhasil! +${json.data.creditsAwarded} kredit ditambahkan.`,
        });
      }
      await refreshOverview();
    } catch {
      setBanner({
        tone: "danger",
        message: "Koneksi terputus saat memproses check-in harian.",
      });
    } finally {
      setIsCheckingIn(false);
    }
  }

  async function handleClaimAutoMission(missionKey: "complete_profile" | "share_cv_score") {
    if (claimingMissionKey) {
      return;
    }
    setClaimingMissionKey(missionKey);
    setBanner(null);
    try {
      const res = await fetch("/api/credits/missions/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ missionKey }),
      });
      const json = (await res.json().catch(() => null)) as {
        data?: { alreadyClaimed: boolean; creditsAwarded: number; balance: number };
        error?: { message?: string };
      } | null;

      if (!res.ok || !json?.data) {
        setBanner({
          tone: "danger",
          message: json?.error?.message ?? "Misi belum memenuhi syarat untuk diklaim.",
        });
        return;
      }

      setBanner({
        tone: json.data.alreadyClaimed ? "amber" : "match",
        message: json.data.alreadyClaimed
          ? "Bonus misi ini sudah pernah kamu klaim sebelumnya."
          : `Misi selesai! +${json.data.creditsAwarded} kredit masuk ke saldomu.`,
      });
      await refreshOverview();
    } catch {
      setBanner({
        tone: "danger",
        message: "Koneksi terputus saat mengklaim misi.",
      });
    } finally {
      setClaimingMissionKey(null);
    }
  }

  function handleProofFilePicked(file: File | null) {
    setBanner(null);
    if (proofPreviewUrl) {
      URL.revokeObjectURL(proofPreviewUrl);
      setProofPreviewUrl(null);
    }
    if (!file) {
      setProofFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      return;
    }

    const allowedMimes = ["image/png", "image/jpeg", "image/webp"];
    if (!allowedMimes.includes(file.type)) {
      setProofFile(null);
      setBanner({
        tone: "danger",
        message: "Format screenshot wajib PNG, JPG/JPEG, atau WEBP.",
      });
      return;
    }
    if (file.size <= 0 || file.size > MAX_MISSION_PROOF_BYTES) {
      setProofFile(null);
      setBanner({
        tone: "danger",
        message: "Ukuran file screenshot maksimal 3 MB.",
      });
      return;
    }

    setProofFile(file);
    setProofPreviewUrl(URL.createObjectURL(file));
  }

  function handleProofDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDraggingProof(false);
    const droppedFile = event.dataTransfer.files?.[0] ?? null;
    if (droppedFile) {
      handleProofFilePicked(droppedFile);
    }
  }

  async function handleSubmitYoutubeProof(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!proofFile || isUploadingProof) {
      return;
    }

    setIsUploadingProof(true);
    setBanner(null);
    try {
      const formData = new FormData();
      formData.append("file", proofFile);
      if (proofNote.trim().length > 0) {
        formData.append("note", proofNote.trim());
      }

      const res = await fetch("/api/credits/missions/youtube", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json().catch(() => null)) as {
        data?: { submission?: unknown };
        error?: { message?: string };
      } | null;

      if (!res.ok || !json?.data) {
        setBanner({
          tone: "danger",
          message: json?.error?.message ?? "Gagal mengirim screenshot bukti misi YouTube.",
        });
        return;
      }

      setProofFile(null);
      if (proofPreviewUrl) {
        URL.revokeObjectURL(proofPreviewUrl);
        setProofPreviewUrl(null);
      }
      setProofNote("");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      setBanner({
        tone: "match",
        message:
          "Screenshot berhasil dikirim! Admin akan memverifikasi dan mencairkan +15 kredit ke akunmu.",
      });
      await refreshOverview();
    } catch {
      setBanner({
        tone: "danger",
        message: "Koneksi terputus saat mengunggah screenshot.",
      });
    } finally {
      setIsUploadingProof(false);
    }
  }

  async function handleApplyReferral(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isApplyingReferral) {
      return;
    }
    const cleanCode = referralInput.trim().toUpperCase();
    if (!cleanCode) {
      setBanner({
        tone: "danger",
        message: "Masukkan kode referral teman terlebih dahulu.",
      });
      return;
    }

    setIsApplyingReferral(true);
    setBanner(null);
    try {
      const res = await fetch("/api/credits/referrals/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ referralCode: cleanCode }),
      });
      const json = (await res.json().catch(() => null)) as {
        data?: { inviterCode: string };
        error?: { message?: string };
      } | null;

      if (!res.ok || !json?.data) {
        setBanner({
          tone: "danger",
          message: json?.error?.message ?? "Kode referral gagal diterapkan.",
        });
        return;
      }

      clearPendingReferralCode();
      setReferralInput("");
      setBanner({
        tone: "match",
        message: `Kode referral ${json.data.inviterCode} berhasil ditautkan! Bonus +5 kredit akan cair otomatis setelah kamu menyelesaikan AI CV Review pertama.`,
      });
      await refreshOverview();
    } catch {
      setBanner({
        tone: "danger",
        message: "Koneksi terputus saat menerapkan kode referral.",
      });
    } finally {
      setIsApplyingReferral(false);
    }
  }

  async function openSnapPopup(params: {
    orderId: string;
    snapToken: string;
    redirectUrl: string | null;
    clientKey: string;
    snapScriptUrl: string;
  }) {
    const loaded = await loadMidtransSnapScript(params.snapScriptUrl, params.clientKey, cspNonce);
    const snapWin = window as MidtransWindow;

    if (loaded && snapWin.snap && typeof snapWin.snap.pay === "function") {
      snapWin.snap.pay(params.snapToken, {
        onSuccess: () => {
          void syncOrderStatus(params.orderId);
        },
        onPending: () => {
          setBanner({
            tone: "amber",
            message:
              "Pembayaran tercatat menunggu penyelesaian. Setelah transfer/QRIS selesai, saldo otomatis terisi atau tekan Cek Status.",
          });
          void syncOrderStatus(params.orderId, { silentPending: true });
          void refreshOverview();
        },
        onError: () => {
          setBanner({
            tone: "danger",
            message:
              "Pembayaran belum berhasil di Midtrans. Kamu bisa mencoba lagi atau pilih metode lain.",
          });
          void refreshOverview();
        },
        onClose: () => {
          void syncOrderStatus(params.orderId, { silentPending: true });
          void refreshOverview();
        },
      });
      return;
    }

    if (params.redirectUrl) {
      setFallbackCheckoutOrder({
        orderId: params.orderId,
        redirectUrl: params.redirectUrl,
      });
      setBanner({
        tone: "amber",
        message:
          "Jendela popup pembayaran diblokir browser/ekstensi. Klik tombol Lanjut Bayar di Halaman Midtrans.",
      });
    } else {
      setBanner({
        tone: "danger",
        message: "Gagal memuat modul pembayaran Midtrans Snap.",
      });
    }
  }

  async function handleBuyPackage(packageKey: CreditPackageKey) {
    if (buyingPackageKey || !midtrans.enabled) {
      return;
    }
    setBuyingPackageKey(packageKey);
    setBanner(null);
    setFallbackCheckoutOrder(null);

    try {
      const res = await fetch("/api/credits/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packageKey }),
      });

      const json = (await res.json().catch(() => null)) as {
        data?: {
          order?: CreditOrderDto;
          snapToken?: string;
          redirectUrl?: string | null;
          clientKey?: string;
          snapScriptUrl?: string;
        };
        error?: { message?: string };
      } | null;

      if (!res.ok || !json?.data?.snapToken || !json.data.order) {
        setBanner({
          tone: "danger",
          message: json?.error?.message ?? "Gagal membuat pesanan top-up Midtrans.",
        });
        return;
      }

      await refreshOverview();
      await openSnapPopup({
        orderId: json.data.order.orderId,
        snapToken: json.data.snapToken,
        redirectUrl: json.data.redirectUrl ?? null,
        clientKey: json.data.clientKey || midtrans.clientKey || "",
        snapScriptUrl: json.data.snapScriptUrl || midtrans.snapScriptUrl,
      });
    } catch {
      setBanner({
        tone: "danger",
        message: "Koneksi terputus saat memulai pembayaran Midtrans.",
      });
    } finally {
      setBuyingPackageKey(null);
    }
  }

  const missionSignup = overview.missions.find((m) => m.key === "signup_verified");
  const missionProfile = overview.missions.find((m) => m.key === "complete_profile");
  const missionShare = overview.missions.find((m) => m.key === "share_cv_score");
  const missionYoutube = overview.missions.find((m) => m.key === "youtube_engagement");

  const effectiveStreak = overview.wallet.effectiveCheckinStreak;
  const streakStepInCycle = effectiveStreak % CREDIT_MISSIONS.DAILY_CHECKIN_STREAK_CYCLE;
  const completedDaysInCycle =
    effectiveStreak === 0
      ? 0
      : streakStepInCycle === 0
        ? overview.wallet.checkedInTodayWib
          ? CREDIT_MISSIONS.DAILY_CHECKIN_STREAK_CYCLE
          : 0
        : streakStepInCycle;
  const nextClaimDayInCycle = overview.wallet.checkedInTodayWib
    ? null
    : streakStepInCycle === 0
      ? 1
      : streakStepInCycle + 1;
  const missedPreviousStreak =
    !overview.wallet.checkedInTodayWib &&
    effectiveStreak === 0 &&
    overview.wallet.lastCheckinDate !== null &&
    overview.wallet.currentCheckinStreak > 0
      ? overview.wallet.currentCheckinStreak
      : null;
  const lastCheckinDateLabel = formatWibDateOnly(overview.wallet.lastCheckinDate);

  // Balance capability breakdown
  const currentBalance = overview.wallet.balance;
  const cvReviewCost = Math.max(0, costs.CV_REVIEW);
  const cvBuilderCost = Math.max(0, costs.CV_BUILDER ?? CREDIT_COSTS.CV_BUILDER);
  const interviewCost = Math.max(0, costs.INTERVIEW ?? CREDIT_COSTS.INTERVIEW);
  const nlSearchCost = Math.max(0, costs.NL_SEARCH);
  const deepMatchCost = Math.max(0, costs.DEEP_MATCH);
  const cvReviewQuota = cvReviewCost > 0 ? Math.floor(currentBalance / cvReviewCost) : 99;
  const cvBuilderQuota = cvBuilderCost > 0 ? Math.floor(currentBalance / cvBuilderCost) : 99;
  const interviewQuota = interviewCost > 0 ? Math.floor(currentBalance / interviewCost) : 99;
  const nlSearchQuota = nlSearchCost > 0 ? Math.floor(currentBalance / nlSearchCost) : 99;
  const deepMatchQuota = deepMatchCost > 0 ? Math.floor(currentBalance / deepMatchCost) : 99;
  const creditsShortForCv = Math.max(0, cvReviewCost - currentBalance);
  const cvProgressPct =
    cvReviewCost > 0 ? Math.min(100, Math.round((currentBalance / cvReviewCost) * 100)) : 100;

  // Free onboarding mission progress (max 50 cr across 4 one-time missions)
  const totalMissionPool =
    CREDIT_MISSIONS.SIGNUP_VERIFIED +
    CREDIT_MISSIONS.COMPLETE_PROFILE +
    CREDIT_MISSIONS.SHARE_CV_SCORE +
    CREDIT_MISSIONS.YOUTUBE_ENGAGEMENT;
  const earnedMissionCredits =
    (missionSignup?.claimed ? CREDIT_MISSIONS.SIGNUP_VERIFIED : 0) +
    (missionProfile?.claimed ? CREDIT_MISSIONS.COMPLETE_PROFILE : 0) +
    (missionShare?.claimed ? CREDIT_MISSIONS.SHARE_CV_SCORE : 0) +
    (missionYoutube?.claimed ? CREDIT_MISSIONS.YOUTUBE_ENGAGEMENT : 0);
  const remainingMissionCredits = Math.max(0, totalMissionPool - earnedMissionCredits);
  const missionProgressPct = Math.min(
    100,
    Math.round((earnedMissionCredits / totalMissionPool) * 100),
  );

  // Baseline price per credit from lowest tier for transparent discount %
  const baselineUnitPrice = packages[0]?.pricePerCreditIdr ?? 556;

  // Referral quota progress
  const referralProgressPct =
    overview.referrals.maxReferrals > 0
      ? Math.min(
          100,
          Math.round((overview.referrals.rewardedCount / overview.referrals.maxReferrals) * 100),
        )
      : 0;

  const streakProgressPct = Math.min(
    100,
    Math.round((completedDaysInCycle / CREDIT_MISSIONS.DAILY_CHECKIN_STREAK_CYCLE) * 100),
  );
  const remainingDaysToBonus = Math.max(
    0,
    CREDIT_MISSIONS.DAILY_CHECKIN_STREAK_CYCLE - completedDaysInCycle,
  );
  const day7TotalReward =
    CREDIT_MISSIONS.DAILY_CHECKIN_BASE + CREDIT_MISSIONS.DAILY_CHECKIN_STREAK_BONUS;
  const weeklyMaxReward =
    CREDIT_MISSIONS.DAILY_CHECKIN_BASE * CREDIT_MISSIONS.DAILY_CHECKIN_STREAK_CYCLE +
    CREDIT_MISSIONS.DAILY_CHECKIN_STREAK_BONUS;

  return (
    <div className="min-h-[calc(100vh-144px)] bg-canvas-alt pb-16">
      <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 pt-5 tablet:px-6 desktop:px-10">
        {/* 2-Surface Bento Hero: Left Obsidian-Crimson Kredit Vault + Right Crisp White 7-Day Check-In Pass */}
        <section
          aria-label="Ringkasan Saldo Dompet Kredit dan Check-In Harian"
          className="grid grid-cols-1 gap-4 desktop:grid-cols-12 desktop:items-stretch"
        >
          {/* Left: Obsidian-Crimson Kredit Vault */}
          <div className="bg-obsidian-surface relative flex min-w-0 flex-col justify-between gap-5 overflow-clip rounded-[24px] border border-obsidian-700 p-5 text-white shadow-proof tablet:p-7 desktop:col-span-7">
            <svg
              className="pointer-events-none absolute inset-0 h-full w-full"
              viewBox="0 0 820 380"
              preserveAspectRatio="xMidYMid slice"
              aria-hidden="true"
            >
              <g stroke="rgba(255, 255, 255, 0.08)" strokeWidth="1" fill="none">
                <line x1="-40" y1="380" x2="220" y2="0" />
                <line x1="180" y1="380" x2="440" y2="0" />
                <line x1="420" y1="380" x2="680" y2="0" />
                <circle cx="720" cy="60" r="96" />
                <circle cx="720" cy="60" r="158" />
              </g>
              <path d="M520 0L820 0L820 260L620 380L380 380Z" fill="rgba(197, 0, 0, 0.14)" />
            </svg>

            <div className="relative space-y-5">
              {/* Top Pills + Refresh */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-bold text-white">
                    <span aria-hidden="true" className="h-2 w-2 rounded-full bg-crimson-bright" />
                    <span>Dompet Kredit AI</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/5 px-3 py-1 text-[11px] font-medium text-white/80">
                    <ShieldCheck className="h-3.5 w-3.5 text-match-light" aria-hidden="true" />
                    <span>Katalog, Tracker &amp; Cover Letter 100% Gratis</span>
                  </span>
                </div>

                <button
                  type="button"
                  disabled={isRefreshing}
                  onClick={() => void refreshOverview()}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <RefreshCw
                    className={cn("h-3.5 w-3.5", isRefreshing ? "animate-spin" : "")}
                    aria-hidden="true"
                  />
                  <span>{isRefreshing ? "Menyegarkan..." : "Segarkan"}</span>
                </button>
              </div>

              {/* Big Balance + Lifetime Totals */}
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="flex flex-wrap items-baseline gap-3">
                  <strong className="tnum-strict text-5xl font-extrabold leading-none tracking-tight text-white tablet:text-[58px]">
                    {currentBalance}
                  </strong>
                  <div>
                    <h1 className="text-base font-extrabold text-white">Kredit Tersedia</h1>
                    <span className="text-xs text-white/65">
                      Saldo aktif untuk seluruh fitur AI Latih Karir
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 rounded-full border border-white/12 bg-white/8 px-3.5 py-1.5 text-xs text-white/85">
                  <span>
                    Diperoleh{" "}
                    <strong className="tnum-strict font-extrabold text-match-light">
                      +{overview.wallet.lifetimeEarned}
                    </strong>
                  </span>
                  <span aria-hidden="true" className="text-white/30">
                    &middot;
                  </span>
                  <span>
                    Terpakai{" "}
                    <strong className="tnum-strict font-extrabold text-white">
                      {overview.wallet.lifetimeSpent}
                    </strong>
                  </span>
                </div>
              </div>

              {/* CV Review Readiness Progress + Feature Capacity Breakdown */}
              <div className="rounded-[18px] border border-white/14 bg-obsidian/65 p-4 backdrop-blur-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-white/90">
                    Kesiapan Saldo untuk AI CV Review ({cvReviewCost} Kredit)
                  </span>
                  {creditsShortForCv === 0 ? (
                    <span className="inline-flex items-center gap-1 font-bold text-match-light">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        Siap <span className="tnum-strict">{cvReviewQuota}</span>x AI CV Review
                      </span>
                    </span>
                  ) : (
                    <span className="font-bold text-accent-gap-light">
                      Kurang <span className="tnum-strict">{creditsShortForCv}</span> Kredit lagi
                    </span>
                  )}
                </div>

                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/12">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-500",
                      creditsShortForCv === 0 ? "bg-match-light" : "bg-crimson-bright",
                    )}
                    style={{ width: `${cvProgressPct}%` }}
                  />
                </div>

                <div className="mt-3.5 grid grid-cols-1 gap-2 border-t border-white/10 pt-3 tablet:grid-cols-2 xl:grid-cols-5">
                  <div className="flex items-center justify-between rounded-[12px] border border-white/8 bg-white/5 px-3 py-2 tablet:block">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-white/75">
                      <ScanText className="h-3.5 w-3.5 text-crimson-tint" aria-hidden="true" />
                      <span>AI CV Review</span>
                    </div>
                    <p className="mt-0.5 text-xs font-bold text-white">
                      <span className="tnum-strict text-sm text-match-light">{cvReviewQuota}</span>x{" "}
                      <span className="font-normal text-white/60">({cvReviewCost} cr)</span>
                    </p>
                  </div>

                  <div className="flex items-center justify-between rounded-[12px] border border-white/8 bg-white/5 px-3 py-2 tablet:block">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-white/75">
                      <FilePenLine className="h-3.5 w-3.5 text-crimson-tint" aria-hidden="true" />
                      <span>AI CV Builder</span>
                    </div>
                    <p className="mt-0.5 text-xs font-bold text-white">
                      <span className="tnum-strict text-sm text-match-light">{cvBuilderQuota}</span>
                      x <span className="font-normal text-white/60">({cvBuilderCost} cr)</span>
                    </p>
                  </div>

                  <div className="flex items-center justify-between rounded-[12px] border border-white/8 bg-white/5 px-3 py-2 tablet:block">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-white/75">
                      <Sparkles className="h-3.5 w-3.5 text-crimson-tint" aria-hidden="true" />
                      <span>Wawancara AI</span>
                    </div>
                    <p className="mt-0.5 text-xs font-bold text-white">
                      <span className="tnum-strict text-sm text-match-light">{interviewQuota}</span>
                      x <span className="font-normal text-white/60">({interviewCost} cr)</span>
                    </p>
                  </div>

                  <div className="flex items-center justify-between rounded-[12px] border border-white/8 bg-white/5 px-3 py-2 tablet:block">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-white/75">
                      <Search className="h-3.5 w-3.5 text-crimson-tint" aria-hidden="true" />
                      <span>AI Search (2 jam)</span>
                    </div>
                    <p className="mt-0.5 text-xs font-bold text-white">
                      <span className="tnum-strict text-sm text-white">{nlSearchQuota}</span>x{" "}
                      <span className="font-normal text-white/60">({nlSearchCost} cr)</span>
                    </p>
                  </div>

                  <div className="flex items-center justify-between rounded-[12px] border border-white/8 bg-white/5 px-3 py-2 tablet:block">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-white/75">
                      <Zap className="h-3.5 w-3.5 text-accent-gap-light" aria-hidden="true" />
                      <span>Saran Taktis</span>
                    </div>
                    <p className="mt-0.5 text-xs font-bold text-white">
                      <span className="tnum-strict text-sm text-accent-gap-light">
                        {deepMatchQuota}
                      </span>
                      x <span className="font-normal text-white/60">({deepMatchCost} cr)</span>
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Vault Footer */}
            <div className="relative flex flex-wrap items-center justify-between gap-3 border-t border-white/12 pt-4 text-xs">
              <div className="flex items-center gap-2 text-white/75">
                <ShieldCheck className="h-4 w-4 shrink-0 text-match-light" aria-hidden="true" />
                <span>Berlaku selamanya &middot; Refund otomatis jika proses AI gagal</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="glass"
                  size="sm"
                  onClick={() => setWalletTab("missions")}
                  className="min-h-[38px]"
                >
                  <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {remainingMissionCredits > 0
                      ? `Klaim +${remainingMissionCredits} Kredit`
                      : "Klaim Misi Gratis"}
                  </span>
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => setWalletTab("packages")}
                  className="min-h-[38px]"
                >
                  <span>Top Up Paket</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </div>

          {/* Right: Crisp White 7-Day WIB Check-In Streak Pass */}
          <aside
            aria-label="Check-In Harian WIB"
            className="flex flex-col justify-between overflow-hidden rounded-[26px] border border-hairline bg-surface shadow-[0_14px_34px_rgba(20,20,20,0.06)] desktop:col-span-5"
          >
            {/* Top Cap (.ki-checkin-cap) */}
            <div className="border-b border-[#F1F2F6] bg-[linear-gradient(135deg,#FFF5F5_0%,#FFFFFF_100%)] px-[22px] pt-[18px] pb-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-[0.06em] text-crimson uppercase">
                  <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>CHECK-IN HARIAN (WIB)</span>
                </span>
                <span className="tnum-strict inline-flex shrink-0 items-center rounded-full bg-obsidian px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                  {completedDaysInCycle} / 7 hari
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-extrabold tracking-tight text-ink">
                    {overview.wallet.checkedInTodayWib
                      ? "Check-in hari ini selesai"
                      : `Klaim +${overview.wallet.nextCheckinReward} Kredit Hari Ini`}
                  </h2>
                  <p className="mt-0.5 text-xs text-ink-secondary">
                    {remainingDaysToBonus === 0
                      ? `Siklus 7 hari tercapai! Bonus +${day7TotalReward} kredit cair.`
                      : `${remainingDaysToBonus} hari lagi menuju bonus +${day7TotalReward} kredit`}
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center rounded-full border border-crimson-border bg-crimson-soft px-2.5 py-1 text-[11px] font-extrabold text-crimson">
                  +<span className="tnum-strict">{weeklyMaxReward}</span> Kredit / Minggu
                </span>
              </div>

              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-mist">
                <div
                  className="h-full rounded-full bg-crimson transition-all duration-500"
                  style={{ width: `${streakProgressPct}%` }}
                />
              </div>

              {missedPreviousStreak !== null ? (
                <div
                  role="status"
                  className="mt-3 flex items-start gap-2 rounded-[12px] border border-accent-gap-border bg-accent-gap-soft px-3 py-2 text-[11px] leading-relaxed text-accent-gap"
                >
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Streak <strong>{missedPreviousStreak} hari</strong> terputus
                    {lastCheckinDateLabel ? ` (terakhir check-in ${lastCheckinDateLabel})` : ""}.
                    Klaim hari ini mulai ulang dari H1 (+{CREDIT_MISSIONS.DAILY_CHECKIN_BASE}{" "}
                    kredit) — saldomu tetap aman.
                  </span>
                </div>
              ) : null}
            </div>

            {/* Streak Body */}
            <div className="flex flex-1 flex-col justify-between gap-4 p-5">
              {/* Mobile horizontal snap SmartScrollRail; Tablet+ 7-col grid */}
              <div className="tablet:hidden">
                <SmartScrollRail
                  surface="surface"
                  ariaLabel="Kalender streak 7 hari"
                  trackClassName="snap-x snap-mandatory pb-1"
                >
                  {[1, 2, 3, 4, 5, 6, 7].map((dayNum) => {
                    const isCompletedDay = dayNum <= completedDaysInCycle;
                    const isClaimableToday = nextClaimDayInCycle === dayNum;
                    const isDay7 = dayNum === 7;
                    const rewardLabel = isDay7
                      ? `+${day7TotalReward}`
                      : `+${CREDIT_MISSIONS.DAILY_CHECKIN_BASE}`;

                    return (
                      <div
                        key={dayNum}
                        className={cn(
                          "flex w-[64px] shrink-0 snap-start flex-col items-center justify-center rounded-[14px] border py-2.5 text-center transition-all",
                          isCompletedDay
                            ? "border-match-border bg-match-soft text-match"
                            : isClaimableToday
                              ? "border-crimson bg-crimson-soft text-crimson ring-2 ring-crimson/25"
                              : isDay7
                                ? "border-accent-gap-border bg-accent-gap-soft text-accent-gap"
                                : "border-hairline bg-canvas text-ink-secondary",
                        )}
                      >
                        <span className="text-[10px] font-bold opacity-80">H{dayNum}</span>
                        <span className="tnum-strict mt-0.5 text-xs font-extrabold">
                          {rewardLabel}
                        </span>
                        {isCompletedDay ? (
                          <Check className="mt-1 h-3 w-3 text-match" aria-hidden="true" />
                        ) : isDay7 ? (
                          <Crown className="mt-1 h-3 w-3 text-accent-gap" aria-hidden="true" />
                        ) : isClaimableToday ? (
                          <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-crimson" />
                        ) : (
                          <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-border-strong" />
                        )}
                      </div>
                    );
                  })}
                </SmartScrollRail>
              </div>

              <div className="hidden grid-cols-7 gap-1.5 tablet:grid">
                {[1, 2, 3, 4, 5, 6, 7].map((dayNum) => {
                  const isCompletedDay = dayNum <= completedDaysInCycle;
                  const isClaimableToday = nextClaimDayInCycle === dayNum;
                  const isDay7 = dayNum === 7;
                  const rewardLabel = isDay7
                    ? `+${day7TotalReward}`
                    : `+${CREDIT_MISSIONS.DAILY_CHECKIN_BASE}`;

                  return (
                    <div
                      key={dayNum}
                      className={cn(
                        "flex flex-col items-center justify-center rounded-[14px] border py-2.5 text-center transition-all",
                        isCompletedDay
                          ? "border-match-border bg-match-soft text-match"
                          : isClaimableToday
                            ? "border-crimson bg-crimson-soft text-crimson ring-2 ring-crimson/25"
                            : isDay7
                              ? "border-accent-gap-border bg-accent-gap-soft text-accent-gap"
                              : "border-hairline bg-canvas text-ink-secondary",
                      )}
                    >
                      <span className="text-[10px] font-bold opacity-80">H{dayNum}</span>
                      <span className="tnum-strict mt-0.5 text-xs font-extrabold">
                        {rewardLabel}
                      </span>
                      {isCompletedDay ? (
                        <Check className="mt-1 h-3 w-3 text-match" aria-hidden="true" />
                      ) : isDay7 ? (
                        <Crown className="mt-1 h-3 w-3 text-accent-gap" aria-hidden="true" />
                      ) : isClaimableToday ? (
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-crimson" />
                      ) : (
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-border-strong" />
                      )}
                    </div>
                  );
                })}
              </div>

              <div>
                <Button
                  type="button"
                  variant={overview.wallet.checkedInTodayWib ? "secondary" : "primary"}
                  size="lg"
                  disabled={isCheckingIn || overview.wallet.checkedInTodayWib}
                  onClick={() => void handleDailyCheckin()}
                  className="min-h-[46px] w-full font-extrabold"
                >
                  {isCheckingIn ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Mencatat Check-In...</span>
                    </>
                  ) : overview.wallet.checkedInTodayWib ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-match" aria-hidden="true" />
                      <span>Check-In Hari Ini Selesai</span>
                    </>
                  ) : (
                    <>
                      <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                      <span>Check-In Sekarang (+{overview.wallet.nextCheckinReward} Kredit)</span>
                    </>
                  )}
                </Button>
                <p className="mt-2 text-center text-[11px] text-ink-muted">
                  Reset otomatis pukul 00:00 WIB &middot; Jangan putus agar bonus +{day7TotalReward}{" "}
                  kredit cair
                </p>
              </div>
            </div>
          </aside>
        </section>

        {/* 4 Segmented Wallet Tabs inside SmartScrollRail */}
        <div className="sticky top-[68px] z-30 -mx-4 bg-canvas-alt/95 px-4 py-2 backdrop-blur-sm tablet:-mx-6 tablet:px-6">
          <SmartScrollRail surface="canvas-alt" ariaLabel="Menu Dompet Kredit">
            <div
              role="tablist"
              aria-label="Menu Dompet Kredit"
              className="inline-flex items-center gap-2 rounded-full border border-hairline bg-surface p-1.5 shadow-card"
            >
              <button
                type="button"
                role="tab"
                aria-selected={walletTab === "packages"}
                onClick={() => setWalletTab("packages")}
                className={cn(
                  "inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-2 rounded-full px-4 text-xs font-bold whitespace-nowrap transition-all",
                  walletTab === "packages"
                    ? "bg-obsidian text-white shadow-xs"
                    : "text-ink-secondary hover:bg-canvas hover:text-ink",
                )}
              >
                <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Paket Kredit</span>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[10px] font-bold",
                    walletTab === "packages"
                      ? "bg-white/15 text-white"
                      : "bg-crimson-soft text-crimson",
                  )}
                >
                  Mulai 10rb
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={walletTab === "missions"}
                onClick={() => setWalletTab("missions")}
                className={cn(
                  "inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-2 rounded-full px-4 text-xs font-bold whitespace-nowrap transition-all",
                  walletTab === "missions"
                    ? "bg-obsidian text-white shadow-xs"
                    : "text-ink-secondary hover:bg-canvas hover:text-ink",
                )}
              >
                <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Misi Gratis</span>
                <span
                  className={cn(
                    "tnum-strict rounded-full px-2 py-0.5 text-[10px] font-bold",
                    walletTab === "missions"
                      ? "bg-white/15 text-white"
                      : "bg-canvas text-ink-secondary",
                  )}
                >
                  {earnedMissionCredits}/{totalMissionPool}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={walletTab === "referral"}
                onClick={() => setWalletTab("referral")}
                className={cn(
                  "inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-2 rounded-full px-4 text-xs font-bold whitespace-nowrap transition-all",
                  walletTab === "referral"
                    ? "bg-obsidian text-white shadow-xs"
                    : "text-ink-secondary hover:bg-canvas hover:text-ink",
                )}
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Referral</span>
                <span
                  className={cn(
                    "tnum-strict rounded-full px-2 py-0.5 text-[10px] font-bold",
                    walletTab === "referral"
                      ? "bg-white/15 text-white"
                      : "bg-canvas text-ink-secondary",
                  )}
                >
                  {overview.referrals.rewardedCount}/{overview.referrals.maxReferrals}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={walletTab === "history"}
                onClick={() => setWalletTab("history")}
                className={cn(
                  "inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-2 rounded-full px-4 text-xs font-bold whitespace-nowrap transition-all",
                  walletTab === "history"
                    ? "bg-obsidian text-white shadow-xs"
                    : "text-ink-secondary hover:bg-canvas hover:text-ink",
                )}
              >
                <History className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mutasi</span>
                <span
                  className={cn(
                    "tnum-strict rounded-full px-2 py-0.5 text-[10px] font-bold",
                    walletTab === "history"
                      ? "bg-white/15 text-white"
                      : "bg-canvas text-ink-secondary",
                  )}
                >
                  {overview.recentTransactions.length + overview.recentOrders.length}
                </span>
              </button>
            </div>
          </SmartScrollRail>
        </div>

        {/* TAB 1: PAKET KREDIT MIDTRANS */}
        {walletTab === "packages" ? (
          <section id="topup" aria-labelledby="topup-heading" className="scroll-mt-32 space-y-5">
            <div className="flex flex-col justify-between gap-4 desktop:flex-row desktop:items-end">
              <div>
                <span className="text-[11px] font-extrabold tracking-[0.08em] text-crimson uppercase">
                  PEMBAYARAN RESMI VIA MIDTRANS
                </span>
                <h2
                  id="topup-heading"
                  className="mt-1 text-2xl font-extrabold tracking-tight text-ink tablet:text-[28px]"
                >
                  Pilih Paket Kredit
                </h2>
                <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-secondary">
                  Kredit aktif selamanya tanpa masa kedaluwarsa. Saldo otomatis masuk setelah
                  pembayaran Midtrans terkonfirmasi.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 rounded-full border border-hairline bg-surface px-4 py-2 text-xs text-ink-secondary shadow-card">
                  <span>
                    CV Review{" "}
                    <strong className="tnum-strict font-bold text-ink">{cvReviewCost}</strong> cr
                  </span>
                  <span aria-hidden="true" className="text-border-strong">
                    &middot;
                  </span>
                  <span>
                    AI CV Builder{" "}
                    <strong className="tnum-strict font-bold text-ink">{cvBuilderCost}</strong> cr
                  </span>
                  <span aria-hidden="true" className="text-border-strong">
                    &middot;
                  </span>
                  <span>
                    AI Search{" "}
                    <strong className="tnum-strict font-bold text-ink">{nlSearchCost}</strong> cr
                  </span>
                  <span aria-hidden="true" className="text-border-strong">
                    &middot;
                  </span>
                  <span>
                    Saran Taktis{" "}
                    <strong className="tnum-strict font-bold text-ink">{deepMatchCost}</strong> cr
                  </span>
                </div>

                {midtrans.enabled && !midtrans.isProduction ? (
                  <Chip variant="amber">Mode Midtrans Sandbox</Chip>
                ) : null}
              </div>
            </div>

            {!midtrans.enabled ? (
              <div className="rounded-[16px] border border-accent-gap-border bg-accent-gap-soft p-4 text-xs text-accent-gap">
                Pembayaran online Midtrans sedang dalam konfigurasi server. Sementara kamu tetap
                dapat mengumpulkan kredit gratis lewat check-in harian dan misi.
              </div>
            ) : null}

            {fallbackCheckoutOrder ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-accent-gap-border bg-accent-gap-soft p-4 text-xs text-accent-gap">
                <span>
                  Popup pembayaran Midtrans diblokir oleh browser/ekstensi. Klik tombol di kanan
                  untuk melanjutkan pembayaran pesanan{" "}
                  <strong className="font-mono">{fallbackCheckoutOrder.orderId}</strong>.
                </span>
                <a
                  href={fallbackCheckoutOrder.redirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({
                    variant: "primary",
                    size: "sm",
                    className: "min-h-[40px] shrink-0",
                  })}
                >
                  <span>Lanjut Bayar di Midtrans</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-5 pt-1 tablet:grid-cols-2 desktop:grid-cols-4 desktop:items-stretch">
              {packages.map((pkg) => {
                const isPopular = pkg.key === "pejuang";
                const isMaxTier = pkg.key === "allout";
                const isBuying = buyingPackageKey === pkg.key;
                const copy = PACKAGE_META[pkg.key];
                const highlights = buildPackageHighlights(pkg, {
                  cvReviewCost,
                  nlSearchCost,
                  deepMatchCost,
                });
                const savingsPct =
                  baselineUnitPrice > pkg.pricePerCreditIdr
                    ? Math.round(
                        ((baselineUnitPrice - pkg.pricePerCreditIdr) / baselineUnitPrice) * 100,
                      )
                    : 0;

                if (isPopular) {
                  return (
                    <article
                      key={pkg.key}
                      className="bg-obsidian-surface relative flex flex-col justify-between overflow-clip rounded-[22px] border-2 border-crimson p-6 text-white shadow-proof transition-transform duration-200 hover:-translate-y-1 desktop:-translate-y-1.5 desktop:hover:-translate-y-2.5"
                    >
                      <div className="relative">
                        <div className="flex min-h-[26px] items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-white/75">
                            {copy.subtitle}
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-crimson px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                            <Sparkles className="h-3 w-3" aria-hidden="true" />
                            <span>{pkg.badge ?? "Paling Hemat"}</span>
                          </span>
                        </div>
                        <h3 className="mt-1.5 text-lg font-extrabold tracking-tight text-white">
                          {pkg.name}
                        </h3>

                        <div className="mt-5 flex flex-wrap items-baseline gap-2">
                          <span className="tnum-strict text-[44px] font-extrabold leading-none tracking-tight text-white">
                            {pkg.credits}
                          </span>
                          <span className="text-sm font-bold text-white/75">Kredit</span>
                          {savingsPct > 0 ? (
                            <span className="ml-auto inline-flex items-center rounded-full border border-match-light/40 bg-match/30 px-2.5 py-0.5 text-[11px] font-extrabold text-match-light">
                              Hemat <span className="tnum-strict ml-1">{savingsPct}%</span>
                            </span>
                          ) : null}
                        </div>

                        <div className="my-4 flex items-baseline justify-between gap-2 rounded-[14px] border border-white/14 bg-white/8 px-3.5 py-3">
                          <span className="text-2xl font-extrabold tracking-tight text-white">
                            {formatRupiah(pkg.priceIdr)}
                          </span>
                          <span className="text-xs font-bold text-crimson-tint">
                            {formatRupiah(pkg.pricePerCreditIdr)}/cr
                          </span>
                        </div>

                        <ul className="space-y-2.5 text-xs text-white/90">
                          {highlights.map((item) => (
                            <li key={item} className="flex items-start gap-2">
                              <CheckCircle2
                                className="mt-0.5 h-4 w-4 shrink-0 text-match-light"
                                aria-hidden="true"
                              />
                              <span className="leading-snug">{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <Button
                        type="button"
                        variant="primary"
                        size="lg"
                        disabled={!midtrans.enabled || buyingPackageKey !== null}
                        onClick={() => void handleBuyPackage(pkg.key)}
                        aria-label={`${copy.ctaLabel} (${pkg.credits} kredit, ${formatRupiah(pkg.priceIdr)})`}
                        className="relative mt-6 min-h-[46px] w-full font-extrabold"
                      >
                        {isBuying ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            <span>Membuka Pembayaran...</span>
                          </>
                        ) : (
                          <>
                            <span>{copy.ctaLabel}</span>
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                          </>
                        )}
                      </Button>
                    </article>
                  );
                }

                return (
                  <article
                    key={pkg.key}
                    className={cn(
                      "flex flex-col justify-between rounded-[22px] p-6 transition-all duration-200 hover:-translate-y-0.5",
                      isMaxTier
                        ? "border-2 border-crimson-border bg-gradient-to-b from-crimson-soft/60 via-surface to-surface shadow-card hover:border-crimson"
                        : "border border-hairline bg-surface shadow-card hover:border-crimson-border hover:shadow-elevated",
                    )}
                  >
                    <div>
                      <div className="flex min-h-[26px] items-center justify-between gap-2">
                        <span
                          className={cn(
                            "text-[11px] font-semibold",
                            isMaxTier ? "text-crimson" : "text-ink-muted",
                          )}
                        >
                          {copy.subtitle}
                        </span>

                        {pkg.badge ? (
                          <Chip variant={isMaxTier ? "match" : "crimson"}>{pkg.badge}</Chip>
                        ) : pkg.key === "starter" && savingsPct > 0 ? (
                          <Chip variant="crimson">Hemat {savingsPct}%</Chip>
                        ) : null}
                      </div>
                      <h3 className="mt-1.5 text-lg font-extrabold tracking-tight text-ink">
                        {pkg.name}
                      </h3>

                      <div className="mt-5 flex flex-wrap items-baseline gap-2">
                        <span
                          className={cn(
                            "tnum-strict text-[40px] font-extrabold leading-none tracking-tight",
                            pkg.key === "mini" ? "text-ink" : "text-crimson",
                          )}
                        >
                          {pkg.credits}
                        </span>
                        <span className="text-sm font-semibold text-ink-secondary">Kredit</span>
                        {isMaxTier && savingsPct > 0 ? (
                          <span className="ml-auto inline-flex items-center rounded-full border border-match-border bg-match-soft px-2.5 py-0.5 text-[11px] font-bold text-match">
                            Hemat <span className="tnum-strict ml-1">{savingsPct}%</span>
                          </span>
                        ) : null}
                      </div>

                      <div
                        className={cn(
                          "my-4 flex items-baseline justify-between gap-2 border-y py-3.5",
                          isMaxTier ? "border-crimson-border/70" : "border-hairline",
                        )}
                      >
                        <span className="text-2xl font-extrabold tracking-tight text-ink">
                          {formatRupiah(pkg.priceIdr)}
                        </span>
                        <span
                          className={cn(
                            "text-xs font-semibold",
                            isMaxTier ? "text-match" : "text-ink-muted",
                          )}
                        >
                          {formatRupiah(pkg.pricePerCreditIdr)}/cr
                        </span>
                      </div>

                      <ul className="space-y-2.5 text-xs text-ink-secondary">
                        {highlights.map((item) => (
                          <li key={item} className="flex items-start gap-2">
                            <Check
                              className={cn(
                                "mt-0.5 h-4 w-4 shrink-0",
                                isMaxTier ? "text-match" : "text-crimson",
                              )}
                              aria-hidden="true"
                            />
                            <span className="leading-snug">{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <Button
                      type="button"
                      variant={isMaxTier ? "dark" : pkg.key === "starter" ? "soft" : "secondary"}
                      size="lg"
                      disabled={!midtrans.enabled || buyingPackageKey !== null}
                      onClick={() => void handleBuyPackage(pkg.key)}
                      aria-label={`${copy.ctaLabel} (${pkg.credits} kredit, ${formatRupiah(pkg.priceIdr)})`}
                      className="mt-6 min-h-[46px] w-full"
                    >
                      {isBuying ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          <span>Membuka Pembayaran...</span>
                        </>
                      ) : (
                        <>
                          <span>{copy.ctaLabel}</span>
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </>
                      )}
                    </Button>
                  </article>
                );
              })}
            </div>

            {/* Midtrans Payment Trust & Channel Bar */}
            <div className="flex flex-col justify-between gap-3 rounded-[20px] border border-hairline bg-surface px-4 py-3.5 shadow-card tablet:px-5 desktop:flex-row desktop:items-center">
              <div className="flex items-center gap-2.5 text-xs text-ink-secondary">
                <ShieldCheck className="h-4 w-4 shrink-0 text-crimson" aria-hidden="true" />
                <span>
                  Pembayaran resmi via <strong className="text-ink">Midtrans</strong> &middot; Saldo
                  otomatis masuk &middot; Tanpa biaya berulang
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {MIDTRANS_CHANNEL_LABELS.map((channel) => (
                  <span
                    key={channel}
                    className="rounded-full border border-hairline bg-canvas px-2.5 py-1 text-[11px] font-semibold text-ink-secondary"
                  >
                    {channel}
                  </span>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {/* TAB 2: MISI GRATIS */}
        {walletTab === "missions" ? (
          <section id="misi" aria-labelledby="missions-heading" className="scroll-mt-32 space-y-5">
            <div className="flex flex-col justify-between gap-4 rounded-[22px] border border-hairline bg-surface p-5 shadow-card tablet:flex-row tablet:items-center tablet:p-6">
              <div>
                <span className="text-[11px] font-extrabold tracking-[0.08em] text-crimson uppercase">
                  TANTANGAN PENAMBAH SALDO
                </span>
                <h2
                  id="missions-heading"
                  className="mt-1 text-xl font-extrabold tracking-tight text-ink tablet:text-2xl"
                >
                  Klaim Misi Gratis Penambah Kredit
                </h2>
                <p className="mt-1 text-sm text-ink-secondary">
                  Kumpulkan hingga{" "}
                  <strong className="text-ink">
                    <span className="tnum-strict">{totalMissionPool}</span> kredit
                  </strong>{" "}
                  bonus satu kali dari misi perkenalan akun.
                </p>
              </div>

              <div className="w-full shrink-0 rounded-[16px] border border-hairline bg-cream/70 p-4 tablet:w-72">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-ink-secondary">Progres Bonus Misi</span>
                  <span
                    className={cn(
                      "tnum-strict",
                      remainingMissionCredits === 0 ? "text-match" : "text-crimson",
                    )}
                  >
                    {earnedMissionCredits} / {totalMissionPool} cr
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-mist">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-500",
                      remainingMissionCredits === 0 ? "bg-match-bright" : "bg-crimson",
                    )}
                    style={{ width: `${missionProgressPct}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] font-medium text-ink-secondary">
                  {remainingMissionCredits === 0
                    ? "Semua bonus misi satu kali sudah cair!"
                    : `Sisa +${remainingMissionCredits} kredit siap diklaim`}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 desktop:grid-cols-12">
              {/* Left: Unified Automated Missions Checklist */}
              <div className="flex flex-col justify-between rounded-[22px] border border-hairline bg-surface p-5 shadow-card tablet:p-6 desktop:col-span-5">
                <div>
                  <div className="flex items-center justify-between gap-2 border-b border-hairline pb-3.5">
                    <h3 className="text-base font-extrabold text-ink">Misi Otomatis &amp; Akun</h3>
                    <Chip variant="crimson">Langsung Cair</Chip>
                  </div>

                  <ul className="divide-y divide-hairline">
                    {/* 1. Signup Verified */}
                    <li className="py-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-ink">
                              {missionSignup?.title ?? "Buat Akun & Verifikasi Email"}
                            </span>
                            <Chip variant="match">+{CREDIT_MISSIONS.SIGNUP_VERIFIED} cr</Chip>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                            {missionSignup?.description}
                          </p>
                        </div>
                      </div>
                      <div className="mt-2.5 flex items-center gap-1.5 text-xs font-bold text-match">
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Sudah Cair (+20 Kredit)</span>
                      </div>
                    </li>

                    {/* 2. Complete Profile */}
                    <li className="py-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-ink">
                              {missionProfile?.title ?? "Lengkapi Profil & Preferensi Kerja"}
                            </span>
                            <Chip variant={missionProfile?.claimed ? "match" : "crimson"}>
                              +{CREDIT_MISSIONS.COMPLETE_PROFILE} cr
                            </Chip>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                            {missionProfile?.description}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3">
                        {missionProfile?.claimed ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-match">
                            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>Sudah Diklaim (+10 Kredit)</span>
                          </span>
                        ) : missionProfile?.eligible ? (
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            disabled={claimingMissionKey === "complete_profile"}
                            onClick={() => void handleClaimAutoMission("complete_profile")}
                            className="min-h-[42px] w-full tablet:min-h-[38px]"
                          >
                            <span>
                              {claimingMissionKey === "complete_profile"
                                ? "Mengklaim..."
                                : "Klaim +10 Kredit Sekarang"}
                            </span>
                          </Button>
                        ) : (
                          <Link
                            href="/profile?tab=preferensi"
                            className={buttonVariants({
                              variant: "soft",
                              size: "sm",
                              className: "min-h-[42px] w-full tablet:min-h-[38px]",
                            })}
                          >
                            <span>Isi Profil &amp; Preferensi</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        )}
                      </div>
                    </li>

                    {/* 3. Share CV Score */}
                    <li className="pt-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-ink">
                              {missionShare?.title ?? "Bagikan Kartu Skor AI CV Review"}
                            </span>
                            <Chip variant={missionShare?.claimed ? "match" : "crimson"}>
                              +{CREDIT_MISSIONS.SHARE_CV_SCORE} cr
                            </Chip>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                            {missionShare?.description}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3">
                        {missionShare?.claimed ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-match">
                            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>Sudah Diklaim (+5 Kredit)</span>
                          </span>
                        ) : missionShare?.eligible ? (
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            disabled={claimingMissionKey === "share_cv_score"}
                            onClick={() => void handleClaimAutoMission("share_cv_score")}
                            className="min-h-[42px] w-full tablet:min-h-[38px]"
                          >
                            <span>
                              {claimingMissionKey === "share_cv_score"
                                ? "Mengklaim..."
                                : "Klaim +5 Kredit Sekarang"}
                            </span>
                          </Button>
                        ) : (
                          <Link
                            href="/cv"
                            className={buttonVariants({
                              variant: "soft",
                              size: "sm",
                              className: "min-h-[42px] w-full tablet:min-h-[38px]",
                            })}
                          >
                            <span>Buka Studio CV</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        )}
                      </div>
                    </li>
                  </ul>
                </div>

                <div className="mt-5 flex items-start gap-2 rounded-[14px] border border-crimson-border bg-crimson-soft p-3 text-xs leading-relaxed text-crimson-dark">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-crimson" aria-hidden="true" />
                  <span>
                    Butuh tambahan rutin? Check-in harian di atas memberi{" "}
                    <strong>+2 cr/hari</strong> (total <strong>+20 cr/minggu</strong> dengan
                    streak).
                  </span>
                </div>
              </div>

              {/* Right: Spotlight YouTube Mission */}
              <article className="flex flex-col gap-5 rounded-[22px] border border-hairline bg-surface p-5 shadow-card tablet:p-6 desktop:col-span-7">
                <div>
                  <div className="flex flex-col justify-between gap-4 border-b border-hairline pb-4 tablet:flex-row tablet:items-center">
                    <div className="flex items-start gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] border border-crimson-border bg-crimson-soft text-crimson">
                        <Video className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-extrabold text-ink">
                            Misi Video YouTube Latih Karir
                          </h3>
                          <Chip variant={missionYoutube?.claimed ? "match" : "amber"}>
                            +{CREDIT_MISSIONS.YOUTUBE_ENGAGEMENT} Kredit
                          </Chip>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                          Tonton video perkenalan, tekan Like + tulis komentar nyata, lalu unggah
                          tangkapan layarnya untuk verifikasi admin.
                        </p>
                      </div>
                    </div>

                    {youtubeIntroUrl ? (
                      <a
                        href={youtubeIntroUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonVariants({
                          variant: "secondary",
                          size: "sm",
                          className: "min-h-[40px] shrink-0",
                        })}
                      >
                        <span>Tonton Video</span>
                        <ExternalLink className="h-3.5 w-3.5 text-crimson" aria-hidden="true" />
                      </a>
                    ) : null}
                  </div>

                  {/* 3-step micro-guide */}
                  <div className="mt-4 grid grid-cols-1 gap-2 tablet:grid-cols-3">
                    <div className="rounded-[14px] border border-hairline bg-canvas px-3 py-2.5 text-xs">
                      <span className="font-bold text-crimson">Langkah 1</span>
                      <p className="mt-0.5 font-medium text-ink-secondary">
                        Tonton video &amp; tekan tombol Like
                      </p>
                    </div>
                    <div className="rounded-[14px] border border-hairline bg-canvas px-3 py-2.5 text-xs">
                      <span className="font-bold text-crimson">Langkah 2</span>
                      <p className="mt-0.5 font-medium text-ink-secondary">
                        Tulis komentar tentang fitur Latih Karir
                      </p>
                    </div>
                    <div className="rounded-[14px] border border-hairline bg-canvas px-3 py-2.5 text-xs">
                      <span className="font-bold text-crimson">Langkah 3</span>
                      <p className="mt-0.5 font-medium text-ink-secondary">
                        Screenshot &amp; unggah di form ini
                      </p>
                    </div>
                  </div>
                </div>

                {missionYoutube?.claimed ? (
                  <div className="flex items-center gap-2.5 rounded-[14px] border border-match-border bg-match-soft p-4 text-sm font-semibold text-match">
                    <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>
                      Selamat! Bukti misi YouTube kamu telah disetujui dan +15 kredit sudah masuk ke
                      dompetmu.
                    </span>
                  </div>
                ) : missionYoutube?.submission?.status === "pending" ? (
                  <div className="flex flex-col justify-between gap-3 rounded-[14px] border border-accent-gap-border bg-accent-gap-soft p-4 tablet:flex-row tablet:items-center">
                    <div className="flex items-start gap-2.5 text-sm text-accent-gap">
                      <Clock className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="font-bold">Screenshot sedang dalam antrean review admin</p>
                        <p className="mt-0.5 text-xs">
                          Dikirim pada {formatWibDateTime(missionYoutube.submission.createdAt)}.
                          Bonus +15 kredit otomatis cair setelah disetujui.
                        </p>
                      </div>
                    </div>
                    <Chip variant="amber">Menunggu Verifikasi</Chip>
                  </div>
                ) : (
                  <form
                    onSubmit={handleSubmitYoutubeProof}
                    className="flex flex-1 flex-col justify-between gap-4"
                  >
                    {missionYoutube?.submission?.status === "rejected" ? (
                      <div
                        role="alert"
                        className="rounded-[14px] border border-danger-border bg-danger-soft p-3.5 text-xs text-danger"
                      >
                        <p className="font-bold">Pengajuan sebelumnya ditolak:</p>
                        <p className="mt-0.5">
                          {missionYoutube.submission.rejectionReason ??
                            "Screenshot belum memperlihatkan komentar dan tombol Like dengan jelas."}
                        </p>
                        <p className="mt-1 font-medium">
                          Silakan ambil ulang tangkapan layar yang jelas lalu kirim kembali di bawah
                          ini.
                        </p>
                      </div>
                    ) : null}

                    <div className="grid flex-1 grid-cols-1 gap-4 tablet:grid-cols-12">
                      <div className="flex flex-col tablet:col-span-6">
                        <input
                          ref={fileInputRef}
                          id="youtube-proof-input"
                          type="file"
                          accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
                          className="sr-only"
                          onChange={(e) => handleProofFilePicked(e.target.files?.[0] ?? null)}
                        />
                        <label
                          htmlFor="youtube-proof-input"
                          onDragOver={(e) => {
                            e.preventDefault();
                            setIsDraggingProof(true);
                          }}
                          onDragLeave={() => setIsDraggingProof(false)}
                          onDrop={handleProofDrop}
                          className={cn(
                            "flex min-h-[168px] flex-1 cursor-pointer flex-col items-center justify-center rounded-[16px] border-2 border-dashed p-5 text-center transition-colors",
                            isDraggingProof
                              ? "border-crimson bg-crimson-soft"
                              : proofFile
                                ? "border-match-border bg-match-soft/40"
                                : "border-input-border bg-surface-input hover:border-crimson/60",
                          )}
                        >
                          <UploadCloud className="h-7 w-7 text-crimson" aria-hidden="true" />
                          <p className="mt-2.5 line-clamp-2 text-xs font-bold text-ink">
                            {proofFile
                              ? proofFile.name
                              : "Tarik & letakkan screenshot di sini, atau klik pilih"}
                          </p>
                          <p className="mt-1 text-[11px] text-ink-muted">
                            PNG / JPG / WEBP &middot; Maksimal 3 MB
                          </p>
                        </label>

                        {proofPreviewUrl ? (
                          <div className="mt-2.5 overflow-hidden rounded-[14px] border border-hairline bg-canvas p-2">
                            {/* biome-ignore lint/performance/noImgElement: local File object URL preview */}
                            <img
                              src={proofPreviewUrl}
                              alt="Pratinjau screenshot misi YouTube"
                              className="max-h-40 w-full rounded-[10px] object-contain"
                            />
                            <div className="mt-2 flex items-center justify-between gap-2 px-1">
                              <span className="truncate text-[11px] font-medium text-ink-muted">
                                {proofFile?.name}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleProofFilePicked(null)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-danger hover:bg-danger-soft"
                              >
                                <Trash2 className="h-3 w-3" aria-hidden="true" />
                                <span>Hapus</span>
                              </button>
                            </div>
                          </div>
                        ) : null}
                      </div>

                      <div className="flex flex-col justify-between space-y-3 tablet:col-span-6">
                        <div>
                          <label
                            htmlFor="youtube-proof-note"
                            className="block text-xs font-bold text-ink"
                          >
                            Nama Channel / Catatan Singkat{" "}
                            <span className="font-normal text-ink-muted">(opsional)</span>
                          </label>
                          <input
                            id="youtube-proof-note"
                            type="text"
                            maxLength={300}
                            value={proofNote}
                            onChange={(e) => setProofNote(e.target.value)}
                            placeholder="Contoh: @nadia_dev — sudah komentar & like"
                            className="mt-1.5 h-11 w-full rounded-[12px] border border-input-border bg-surface px-3 text-sm text-ink placeholder:text-ink-muted focus:border-crimson focus:outline-none focus:ring-2 focus:ring-crimson/20"
                          />
                          <p className="mt-1.5 text-[11px] leading-relaxed text-ink-muted">
                            Pastikan komentar dan tombol Like aktif terlihat jelas agar cepat
                            disetujui. Satu gambar hanya berlaku untuk satu akun.
                          </p>
                        </div>

                        <Button
                          type="submit"
                          variant="primary"
                          size="lg"
                          disabled={!proofFile || isUploadingProof}
                          className="min-h-[44px] w-full"
                        >
                          {isUploadingProof ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                              <span>Mengirim Screenshot...</span>
                            </>
                          ) : (
                            <>
                              <UploadCloud className="h-4 w-4" aria-hidden="true" />
                              <span>Kirim Bukti Screenshot (+15 Kredit)</span>
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  </form>
                )}
              </article>
            </div>
          </section>
        ) : null}

        {/* TAB 3: REFERRAL */}
        {walletTab === "referral" ? (
          <section
            id="referral"
            aria-labelledby="referral-heading"
            className="scroll-mt-32 space-y-5"
          >
            <div className="grid grid-cols-1 gap-5 desktop:grid-cols-12">
              {/* Left: Obsidian-Crimson Referral Pass + Apply Referral Form */}
              <div className="space-y-4 desktop:col-span-6">
                <div className="bg-obsidian-surface relative overflow-clip rounded-[24px] border border-obsidian-700 p-6 text-white shadow-proof">
                  <svg
                    className="pointer-events-none absolute inset-0 h-full w-full"
                    viewBox="0 0 520 260"
                    preserveAspectRatio="xMidYMid slice"
                    aria-hidden="true"
                  >
                    <g stroke="rgba(255, 255, 255, 0.08)" strokeWidth="1" fill="none">
                      <line x1="-20" y1="260" x2="180" y2="0" />
                      <line x1="160" y1="260" x2="360" y2="0" />
                      <circle cx="460" cy="48" r="82" />
                      <circle cx="460" cy="48" r="134" />
                    </g>
                  </svg>

                  <div className="relative space-y-4">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-bold tracking-wider uppercase">
                      PROGRAM UNDANG TEMAN
                    </span>
                    <div>
                      <h2 id="referral-heading" className="text-xl font-extrabold tracking-tight">
                        Bagikan Kode, Dapat +{CREDIT_MISSIONS.REFERRAL_INVITER} Kredit per Teman
                      </h2>
                      <p className="mt-1.5 text-xs leading-relaxed text-white/75">
                        Teman yang mendaftar memakai kodemu mendapat +
                        {CREDIT_MISSIONS.REFERRAL_INVITEE} kredit, dan kamu menerima +
                        {CREDIT_MISSIONS.REFERRAL_INVITER} kredit otomatis setelah review CV
                        pertamanya.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-white/16 bg-obsidian/70 px-4 py-3.5">
                      <div>
                        <span className="block text-[10px] font-bold tracking-[0.08em] text-white/60 uppercase">
                          KODE REFERRAL PRIBADI
                        </span>
                        <code className="tnum-strict mt-0.5 block font-mono text-lg font-extrabold tracking-wider text-white">
                          {overview.referrals.referralCode}
                        </code>
                      </div>
                      <span className="inline-flex items-center rounded-full bg-crimson px-3 py-1 text-xs font-extrabold text-white">
                        +{CREDIT_MISSIONS.REFERRAL_INVITER} Kredit
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={async () => {
                          const ok = await copyText(overview.referrals.referralCode);
                          if (ok) {
                            setCopiedKey("code");
                            window.setTimeout(() => setCopiedKey(null), 2000);
                          }
                        }}
                        className="min-h-[40px]"
                      >
                        {copiedKey === "code" ? (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{copiedKey === "code" ? "Kode Disalin!" : "Salin Kode"}</span>
                      </Button>

                      <Button
                        type="button"
                        variant="glass"
                        size="sm"
                        onClick={async () => {
                          const ok = await copyText(inviteLink);
                          if (ok) {
                            setCopiedKey("link");
                            window.setTimeout(() => setCopiedKey(null), 2000);
                          }
                        }}
                        className="min-h-[40px]"
                      >
                        {copiedKey === "link" ? (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {copiedKey === "link" ? "Link Disalin!" : "Salin Tautan Daftar"}
                        </span>
                      </Button>

                      <a
                        href={whatsappShareUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonVariants({
                          variant: "glass",
                          size: "sm",
                          className: "min-h-[40px]",
                        })}
                      >
                        <MessageCircle
                          className="h-3.5 w-3.5 text-match-light"
                          aria-hidden="true"
                        />
                        <span>WhatsApp</span>
                      </a>
                    </div>
                  </div>
                </div>

                {overview.referrals.canApplyReferralCode ? (
                  <form
                    onSubmit={handleApplyReferral}
                    className="rounded-[20px] border border-hairline bg-surface p-5 shadow-card"
                  >
                    <label
                      htmlFor="apply-referral-input"
                      className="block text-xs font-extrabold text-ink"
                    >
                      Punya Kode Referral dari Teman?
                    </label>
                    <p className="mt-0.5 text-[11px] text-ink-secondary">
                      Masukkan sebelum kamu melakukan AI CV Review pertama untuk mendapat bonus +
                      {CREDIT_MISSIONS.REFERRAL_INVITEE} kredit.
                    </p>
                    <div className="mt-3 flex flex-col gap-2 tablet:flex-row">
                      <input
                        id="apply-referral-input"
                        type="text"
                        maxLength={20}
                        value={referralInput}
                        onChange={(e) => setReferralInput(e.target.value.toUpperCase())}
                        placeholder="Contoh: LKR-AB12CD"
                        className="h-11 flex-1 rounded-full border border-input-border bg-surface-input px-4 font-mono text-sm text-ink uppercase placeholder:normal-case focus:border-crimson focus:bg-surface focus:outline-none focus:ring-2 focus:ring-crimson/20"
                      />
                      <Button
                        type="submit"
                        variant="primary"
                        size="md"
                        disabled={isApplyingReferral}
                        className="min-h-[44px] shrink-0"
                      >
                        <span>{isApplyingReferral ? "Menerapkan..." : "Terapkan Kode"}</span>
                      </Button>
                    </div>
                  </form>
                ) : overview.referrals.wasReferred ? (
                  <div className="rounded-[20px] border border-hairline bg-surface p-4 text-xs text-ink-secondary shadow-card">
                    Kamu terdaftar dengan kode referral{" "}
                    <strong className="font-mono text-ink">
                      {overview.referrals.referredCodeUsed}
                    </strong>{" "}
                    &middot; Status:{" "}
                    <strong className="text-crimson">
                      {overview.referrals.referredStatus === "rewarded"
                        ? `Bonus +${CREDIT_MISSIONS.REFERRAL_INVITEE} Kredit Sudah Cair`
                        : "Menunggu AI CV Review Pertama"}
                    </strong>
                  </div>
                ) : null}
              </div>

              {/* Right: Quota + 3-Step Guide + Invited List */}
              <aside className="space-y-4 rounded-[24px] border border-hairline bg-surface p-6 shadow-card desktop:col-span-6">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="text-[10.5px] font-extrabold tracking-[0.08em] text-crimson uppercase">
                      KUOTA REFERRAL
                    </span>
                    <p className="mt-1 text-base font-extrabold text-ink">
                      <span className="tnum-strict">{overview.referrals.rewardedCount}</span> /{" "}
                      <span className="tnum-strict">{overview.referrals.maxReferrals}</span> Teman
                      Terverifikasi
                    </p>
                  </div>
                  <Chip variant="crimson">
                    Maks. +{overview.referrals.maxReferrals * CREDIT_MISSIONS.REFERRAL_INVITER}{" "}
                    Kredit
                  </Chip>
                </div>

                <div className="h-2 w-full overflow-hidden rounded-full bg-canvas">
                  <div
                    className="h-full rounded-full bg-crimson transition-all duration-500"
                    style={{
                      width: `${overview.referrals.rewardedCount > 0 ? Math.max(4, referralProgressPct) : 0}%`,
                    }}
                  />
                </div>

                <div className="grid grid-cols-1 gap-2.5 tablet:grid-cols-3">
                  <div className="rounded-[14px] border border-hairline bg-canvas p-3 text-xs">
                    <span className="tnum-strict font-extrabold text-crimson">01</span>
                    <p className="mt-1 font-bold text-ink">Bagikan kode atau tautan</p>
                    <p className="mt-0.5 text-[11px] text-ink-muted">
                      Kirim ke teman yang sedang mencari kerja.
                    </p>
                  </div>
                  <div className="rounded-[14px] border border-hairline bg-canvas p-3 text-xs">
                    <span className="tnum-strict font-extrabold text-crimson">02</span>
                    <p className="mt-1 font-bold text-ink">Teman daftar &amp; CV Review</p>
                    <p className="mt-0.5 text-[11px] text-ink-muted">
                      Verifikasi email &amp; 1x AI CV Review.
                    </p>
                  </div>
                  <div className="rounded-[14px] border border-hairline bg-canvas p-3 text-xs">
                    <span className="tnum-strict font-extrabold text-match">03</span>
                    <p className="mt-1 font-bold text-ink">Kedua akun dapat bonus</p>
                    <p className="mt-0.5 text-[11px] text-ink-muted">
                      Kamu +{CREDIT_MISSIONS.REFERRAL_INVITER} cr &middot; Teman +
                      {CREDIT_MISSIONS.REFERRAL_INVITEE} cr.
                    </p>
                  </div>
                </div>

                <div className="border-t border-hairline pt-4">
                  <h3 className="text-xs font-extrabold tracking-wide text-ink-muted uppercase">
                    Daftar Teman yang Kamu Undang ({overview.referrals.items.length})
                  </h3>
                  {overview.referrals.items.length === 0 ? (
                    <div className="mt-2.5 flex min-h-[140px] flex-col items-center justify-center rounded-[16px] border border-dashed border-border bg-canvas/60 p-5 text-center">
                      <Users className="h-6 w-6 text-ink-muted" aria-hidden="true" />
                      <p className="mt-2 text-xs font-bold text-ink">
                        Belum ada teman yang memakai kodemu
                      </p>
                      <p className="mt-1 max-w-xs text-[11px] leading-relaxed text-ink-secondary">
                        Bagikan tautan referral ke teman atau komunitas pencari kerja untuk
                        mengumpulkan bonus kredit gratis.
                      </p>
                    </div>
                  ) : (
                    <ul className="mt-2.5 divide-y divide-hairline rounded-[16px] border border-hairline bg-canvas/60">
                      {overview.referrals.items.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-bold text-ink">{item.inviteeDisplay}</p>
                            <p className="text-[11px] text-ink-muted">
                              {formatWibDateTime(item.rewardedAt ?? item.createdAt)}
                            </p>
                          </div>
                          {item.status === "rewarded" ? (
                            <Chip variant="match">+{item.inviterCredits} Kredit</Chip>
                          ) : item.status === "pending" ? (
                            <Chip variant="amber">Menunggu CV Review</Chip>
                          ) : (
                            <Chip variant="rose">Tidak Valid</Chip>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </aside>
            </div>
          </section>
        ) : null}

        {/* TAB 4: MUTASI KREDIT & PESANAN TOP-UP */}
        {walletTab === "history" ? (
          <section
            id="riwayat"
            aria-labelledby="riwayat-heading"
            className="scroll-mt-32 rounded-[24px] border border-hairline bg-surface p-5 shadow-card tablet:p-6"
          >
            <div className="flex flex-col justify-between gap-3 border-b border-hairline pb-4 tablet:flex-row tablet:items-center">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-[12px] border border-crimson-border bg-crimson-soft text-crimson">
                  <History className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <span className="text-[10.5px] font-extrabold tracking-[0.08em] text-crimson uppercase">
                    BUKU KAS KREDIT
                  </span>
                  <h2 id="riwayat-heading" className="text-base font-extrabold text-ink">
                    Mutasi Kredit &amp; Riwayat Top-Up
                  </h2>
                </div>
              </div>

              <div className="inline-flex rounded-full border border-hairline bg-canvas p-1">
                <button
                  type="button"
                  onClick={() => setHistoryTab("transactions")}
                  className={cn(
                    "inline-flex min-h-[38px] cursor-pointer items-center rounded-full px-4 text-xs font-bold transition-all",
                    historyTab === "transactions"
                      ? "bg-obsidian text-white shadow-xs"
                      : "text-ink-secondary hover:text-ink",
                  )}
                >
                  Mutasi Kredit (
                  <span className="tnum-strict">{overview.recentTransactions.length}</span>)
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryTab("orders")}
                  className={cn(
                    "inline-flex min-h-[38px] cursor-pointer items-center rounded-full px-4 text-xs font-bold transition-all",
                    historyTab === "orders"
                      ? "bg-obsidian text-white shadow-xs"
                      : "text-ink-secondary hover:text-ink",
                  )}
                >
                  Pesanan Top-Up (
                  <span className="tnum-strict">{overview.recentOrders.length}</span>)
                </button>
              </div>
            </div>

            {historyTab === "transactions" ? (
              overview.recentTransactions.length === 0 ? (
                <p className="mt-4 rounded-[16px] border border-hairline bg-canvas p-6 text-center text-xs text-ink-secondary">
                  Belum ada riwayat transaksi kredit.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-hairline">
                  {overview.recentTransactions.map((tx) => {
                    const isCredit = tx.amount > 0;
                    const txMeta = getTxVisualMeta(tx.txType, tx.amount);
                    const TxIcon = txMeta.icon;
                    return (
                      <li
                        key={tx.id}
                        className="flex flex-col justify-between gap-2 py-3.5 tablet:flex-row tablet:items-center"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={cn(
                              "flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                              txMeta.wrapClass,
                            )}
                          >
                            <TxIcon className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-ink">{tx.description}</p>
                            <p className="text-xs text-ink-muted">
                              {formatWibDateTime(tx.createdAt)}
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-3 pl-12 text-xs tablet:pl-0">
                          <span
                            className={cn(
                              "tnum-strict rounded-full px-2.5 py-1 font-extrabold",
                              txMeta.badgeClass,
                            )}
                          >
                            {isCredit ? `+${tx.amount}` : tx.amount} cr
                          </span>
                          <span className="text-ink-muted">
                            Saldo:{" "}
                            <strong className="tnum-strict text-ink">{tx.balanceAfter}</strong>
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )
            ) : overview.recentOrders.length === 0 ? (
              <div className="mt-4 flex flex-col items-center justify-center rounded-[16px] border border-dashed border-border bg-canvas p-6 text-center">
                <Coins className="h-6 w-6 text-ink-muted" aria-hidden="true" />
                <p className="mt-2 text-xs font-bold text-ink">Belum ada pesanan top-up</p>
                <p className="mt-0.5 text-[11px] text-ink-secondary">
                  Pilih salah satu paket kredit jika membutuhkan saldo tambahan.
                </p>
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-hairline">
                {overview.recentOrders.map((order) => {
                  const meta = ORDER_STATUS_META[order.status] ?? {
                    label: order.status,
                    variant: "neutral" as const,
                  };
                  const canResume =
                    (order.status === "pending" || order.status === "created") &&
                    Boolean(order.midtransSnapToken) &&
                    (!order.expiresAt || new Date(order.expiresAt).getTime() > Date.now());
                  const canSync = order.status === "pending" || order.status === "created";
                  const isSyncing = syncingOrderId === order.orderId;

                  return (
                    <li
                      key={order.id}
                      className="flex flex-col justify-between gap-3 py-3.5 tablet:flex-row tablet:items-center"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-ink">
                            {order.packageName} (+
                            <span className="tnum-strict">{order.creditsAmount}</span> kredit)
                          </span>
                          <Chip variant={meta.variant}>{meta.label}</Chip>
                        </div>
                        <p className="text-xs text-ink-muted">
                          {formatRupiah(order.grossAmountIdr)} &middot; Order{" "}
                          <code className="font-mono text-[11px]">{order.orderId}</code> &middot;{" "}
                          {formatWibDateTime(order.paidAt ?? order.createdAt)}
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {canResume && order.midtransSnapToken && midtrans.clientKey ? (
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            onClick={() =>
                              void openSnapPopup({
                                orderId: order.orderId,
                                snapToken: order.midtransSnapToken ?? "",
                                redirectUrl: order.midtransRedirectUrl,
                                clientKey: midtrans.clientKey ?? "",
                                snapScriptUrl: midtrans.snapScriptUrl,
                              })
                            }
                            className="min-h-[38px]"
                          >
                            Bayar Sekarang
                          </Button>
                        ) : null}

                        {canSync ? (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={isSyncing}
                            onClick={() => void syncOrderStatus(order.orderId)}
                            className="min-h-[38px]"
                          >
                            <RefreshCw
                              className={cn("h-3.5 w-3.5", isSyncing ? "animate-spin" : "")}
                              aria-hidden="true"
                            />
                            <span>{isSyncing ? "Mengecek..." : "Cek Status"}</span>
                          </Button>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="mt-5 flex items-center gap-2 rounded-[14px] border border-crimson-border bg-crimson-soft p-3 text-xs text-crimson-dark">
              <ShieldCheck className="h-4 w-4 shrink-0 text-crimson" aria-hidden="true" />
              <span>
                Pembayaran diproses aman lewat Midtrans. Jika saldo belum bertambah setelah
                membayar, buka tab <strong>Pesanan Top-Up</strong> lalu klik{" "}
                <strong>Cek Status</strong>.
              </span>
            </div>
          </section>
        ) : null}
      </div>

      {/* Floating Scroll-Independent Action Banner */}
      {banner ? (
        <div
          role={banner.tone === "danger" ? "alert" : "status"}
          className={cn(
            "fixed inset-x-4 bottom-4 z-50 flex items-start justify-between gap-3 rounded-[18px] border p-4 text-xs font-medium shadow-proof tablet:inset-x-auto tablet:right-5 tablet:bottom-5 tablet:max-w-md tablet:text-sm",
            banner.tone === "match"
              ? "border-match-border bg-match-soft text-match"
              : banner.tone === "amber"
                ? "border-accent-gap-border bg-accent-gap-soft text-accent-gap"
                : "border-danger-border bg-danger-soft text-danger",
          )}
        >
          <div className="flex items-start gap-2.5">
            {banner.tone === "match" ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <div className="space-y-2">
              <p className="leading-snug">{banner.message}</p>
              {fallbackCheckoutOrder ? (
                <a
                  href={fallbackCheckoutOrder.redirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({
                    variant: "primary",
                    size: "sm",
                    className: "min-h-[36px]",
                  })}
                >
                  <span>Lanjut Bayar di Midtrans</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ) : null}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Tutup notifikasi"
            className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full opacity-75 transition-opacity hover:bg-black/5 hover:opacity-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
