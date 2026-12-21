"use client";

import type { CvProfileClientDto, CvReviewSectionDto, SavedJobMatchDto } from "@lamarin/db";
import { CREDIT_COSTS } from "@lamarin/db/credits";
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Download,
  Edit3,
  Eye,
  FilePenLine,
  FileText,
  FileUp,
  Gift,
  GraduationCap,
  Layers,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  Wrench,
  X,
} from "lucide-react";
import Link from "next/link";
import {
  type DragEvent,
  type SyntheticEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { SavedBookmarkRef } from "@/components/catalog/JobBookmarkButton";
import { MonogramJobCard } from "@/components/catalog/MonogramJobCard";
import { CreditConfirmDialog } from "@/components/credits/CreditConfirmDialog";
import { CvStudioHeroBar, type CvStudioStepItem } from "@/components/cv/CvStudioHeroBar";
import {
  PdfDocumentPreview,
  type PdfPreviewSource,
  PdfReaderModal,
} from "@/components/cv/PdfDocumentPreview";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { cn } from "@/components/ui/cn";
import { JobCardSkeleton, SkeletonBox } from "@/components/ui/Skeleton";
import { SmartScrollRail } from "@/components/ui/SmartScrollRail";
import {
  CREDITS_UPDATED_EVENT,
  computeFileSha256Hex,
  dispatchCreditsUpdated,
} from "@/lib/credits/client";
import { type PdfInspectionResult, validatePdfFileHeader } from "@/lib/cv/pdf-preview";

export interface CvReviewStudioProps {
  initialCv: CvProfileClientDto | null;
  initialMatches?: SavedJobMatchDto[];
  userEmail: string;
  initialSavedJobMap?: Record<string, SavedBookmarkRef>;
  preferredRoles?: readonly string[];
  preferredSalaryMin?: number | null;
  initialCreditBalance?: number | null;
  cvReviewCost?: number;
  cvBuilderCost?: number;
  aiDisabledMessage?: string | null;
}

const MAX_PDF_BYTES = 3 * 1024 * 1024;
const QUICK_TARGET_ROLES = [
  "Backend Engineer",
  "UI/UX Designer",
  "Data Analyst",
  "Otomatis",
] as const;

interface AnalyzeApiResponse {
  data?: {
    cv?: CvProfileClientDto;
    cached?: boolean;
    usedOcrFallback?: boolean;
    usedFallbackAnalysis?: boolean;
    creditsCharged?: number;
    creditBalance?: number;
    referralRewarded?: boolean;
    referralBonusCredits?: number;
  };
  error?: {
    code?: string;
    message?: string;
    details?: {
      balance?: number;
      refunded?: boolean;
      creditBalance?: number;
    };
  };
}

interface PatchCvApiResponse {
  data?: CvProfileClientDto;
  meta?: {
    reembedAttempted?: boolean;
    embeddingUpdated?: boolean;
    embeddingWarning?: string;
  };
  error?: {
    message?: string;
  };
}

interface MatchesApiResponse {
  data?: {
    locked?: boolean;
    total?: number;
    items?: SavedJobMatchDto[];
  };
  error?: {
    code?: string;
    message?: string;
  };
}

function formatBytesParts(
  bytes: number | null | undefined,
): { value: string; unit: string } | null {
  if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes <= 0) {
    return null;
  }
  if (bytes >= 1024 * 1024) {
    return {
      value: (bytes / (1024 * 1024)).toFixed(1),
      unit: "MB",
    };
  }
  return {
    value: String(Math.max(1, Math.round(bytes / 1024))),
    unit: "KB",
  };
}

function getScoreBarFillClass(score: number): string {
  if (score >= 75) {
    return "bg-match-bright";
  }
  if (score >= 55) {
    return "bg-accent-gap-bar";
  }
  return "bg-crimson-bright";
}

function getReadinessChipVariant(
  label: CvProfileClientDto["readinessLabel"],
): "match" | "crimson" | "amber" {
  if (label === "Siap Melamar") {
    return "match";
  }
  if (label === "Perlu Poles") {
    return "crimson";
  }
  return "amber";
}

function validateSelectedPdf(file: File): string | null {
  const isPdfMime = file.type === "application/pdf";
  const isPdfName = file.name.toLowerCase().endsWith(".pdf");
  if (!isPdfMime && !isPdfName) {
    return "Format file harus berupa PDF (.pdf). Format lain tidak didukung.";
  }
  if (file.size <= 0) {
    return "File PDF kosong dan tidak dapat diproses.";
  }
  if (file.size > MAX_PDF_BYTES) {
    return "Ukuran PDF melebihi batas maksimal 3 MB. Kompres file terlebih dahulu.";
  }
  return null;
}

function SectionReviewCard({
  title,
  icon,
  section,
}: {
  title: string;
  icon: React.ReactNode;
  section: CvReviewSectionDto;
}) {
  const positives = section.positives.length > 0 ? section.positives : section.strengths;
  const roundedScore = Math.max(0, Math.min(100, Math.round(section.score)));

  return (
    <article className="rounded-2xl border border-hairline bg-canvas/55 p-4 tablet:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-crimson-soft text-crimson">
            {icon}
          </div>
          <h3 className="text-sm font-extrabold text-ink tablet:text-[15px]">{title}</h3>
        </div>

        <span
          className={cn(
            "shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-bold",
            roundedScore >= 75
              ? "border-match-border bg-match-soft text-match"
              : roundedScore >= 55
                ? "border-accent-gap-border bg-accent-gap-soft text-accent-gap"
                : "border-crimson-border bg-crimson-soft text-crimson",
          )}
        >
          <span className="tnum-strict">{roundedScore}</span>
          <span>%</span>
        </span>
      </div>

      {positives.length > 0 ? (
        <div className="mt-4">
          <p className="text-[11px] font-bold uppercase tracking-wide text-match">Kekuatan Utama</p>
          <ul className="mt-1.5 space-y-1.5 text-xs leading-relaxed text-ink-secondary sm:text-[13px]">
            {positives.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <CheckCircle2
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-match"
                  aria-hidden="true"
                />
                <span className="min-w-0 break-words">{item}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {section.improvements.length > 0 ? (
        <div className="mt-4 border-t border-hairline pt-3.5">
          <p className="text-[11px] font-bold uppercase tracking-wide text-accent-gap">
            Saran Perbaikan
          </p>
          <ul className="mt-1.5 space-y-1.5 text-xs leading-relaxed text-ink-secondary sm:text-[13px]">
            {section.improvements.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span
                  aria-hidden="true"
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent-gap-bar"
                />
                <span className="min-w-0 break-words">{item}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </article>
  );
}

export function CvReviewStudio({
  initialCv,
  initialMatches,
  userEmail,
  initialSavedJobMap = {},
  preferredRoles = [],
  preferredSalaryMin = null,
  initialCreditBalance = null,
  cvReviewCost = CREDIT_COSTS.CV_REVIEW,
  cvBuilderCost = CREDIT_COSTS.CV_BUILDER,
  aiDisabledMessage = null,
}: CvReviewStudioProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const fileSelectionSeqRef = useRef(0);
  const pdfBytesCacheRef = useRef<Map<string, Uint8Array>>(new Map());
  const pdfInFlightRef = useRef<Map<string, Promise<Uint8Array>>>(new Map());
  const pdfCacheEpochRef = useRef(0);

  const [cv, setCv] = useState<CvProfileClientDto | null>(initialCv);
  const [creditBalance, setCreditBalance] = useState<number | null>(initialCreditBalance);
  const [liveCvReviewCost, setLiveCvReviewCost] = useState<number>(cvReviewCost);
  const [liveAiDisabledMessage, setLiveAiDisabledMessage] = useState<string | null>(
    aiDisabledMessage,
  );
  const [savedJobMap, setSavedJobMap] =
    useState<Record<string, SavedBookmarkRef>>(initialSavedJobMap);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preFlightPdfError, setPreFlightPdfError] = useState<string | null>(null);
  const [pdfModalMode, setPdfModalMode] = useState<"selected" | "active" | null>(null);
  const [targetRoleInput, setTargetRoleInput] = useState<string>(
    initialCv?.targetRole ?? preferredRoles[0] ?? "",
  );
  const [isDragActive, setIsDragActive] = useState(false);

  const quickTargetRoles = useMemo(() => {
    const merged: string[] = [];
    const seen = new Set<string>();
    for (const role of preferredRoles) {
      const clean = role.trim();
      const lower = clean.toLowerCase();
      if (clean.length > 0 && !seen.has(lower)) {
        seen.add(lower);
        merged.push(clean);
      }
    }
    for (const fallbackRole of QUICK_TARGET_ROLES) {
      if (fallbackRole === "Otomatis") {
        continue;
      }
      const lower = fallbackRole.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        merged.push(fallbackRole);
      }
    }
    merged.push("Otomatis");
    return merged;
  }, [preferredRoles]);

  const [isCheckingDuplicate, setIsCheckingDuplicate] = useState(false);
  const [confirmNewOpen, setConfirmNewOpen] = useState(false);
  const [duplicateDialogState, setDuplicateDialogState] = useState<{
    existingCv: CvProfileClientDto;
    sameTargetRole: boolean;
    file: File;
    targetRole: string;
  } | null>(null);
  const [isActivatingExisting, setIsActivatingExisting] = useState(false);
  const [insufficientCreditsError, setInsufficientCreditsError] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeStep, setAnalyzeStep] = useState<1 | 2 | 3>(1);
  const [resultTab, setResultTab] = useState<"pillars" | "rewrite" | "profile" | "jobs">("pillars");
  const [copiedRewriteIdx, setCopiedRewriteIdx] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  useEffect(() => {
    setCreditBalance(initialCreditBalance);
  }, [initialCreditBalance]);

  useEffect(() => {
    setLiveCvReviewCost(cvReviewCost);
  }, [cvReviewCost]);

  useEffect(() => {
    setLiveAiDisabledMessage(aiDisabledMessage);
  }, [aiDisabledMessage]);

  useEffect(() => {
    function handleCreditsUpdated(event: Event) {
      const custom = event as CustomEvent<{ balance?: number }>;
      if (typeof custom.detail?.balance === "number" && Number.isFinite(custom.detail.balance)) {
        setCreditBalance(custom.detail.balance);
      }
    }

    window.addEventListener(CREDITS_UPDATED_EVENT, handleCreditsUpdated);
    return () => window.removeEventListener(CREDITS_UPDATED_EVENT, handleCreditsUpdated);
  }, []);

  const [extractTab, setExtractTab] = useState<"structured" | "pdf" | "raw">("structured");

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Inline profile editor state
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editFullName, setEditFullName] = useState("");
  const [editLocation, setEditLocation] = useState("");
  const [editYearsExp, setEditYearsExp] = useState("");
  const [editSkillsText, setEditSkillsText] = useState("");
  const [editTargetRole, setEditTargetRole] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSaveError, setProfileSaveError] = useState<string | null>(null);
  const [profileSaveSuccess, setProfileSaveSuccess] = useState<string | null>(null);
  const [profileSaveWarning, setProfileSaveWarning] = useState<string | null>(null);

  // Job matches state (when unlocked)
  const [matches, setMatches] = useState<SavedJobMatchDto[]>(() => initialMatches ?? []);
  const [isLoadingMatches, setIsLoadingMatches] = useState(false);
  const [isRefreshingMatches, setIsRefreshingMatches] = useState(false);
  const [matchesError, setMatchesError] = useState<string | null>(null);
  const [hasLoadedMatchesForCvId, setHasLoadedMatchesForCvId] = useState<string | null>(() =>
    initialCv?.id && initialMatches && initialMatches.length > 0 ? initialCv.id : null,
  );

  // Timed step indicator during PDF upload & AI review
  useEffect(() => {
    if (!isAnalyzing) {
      return;
    }
    setAnalyzeStep(1);
    const t2 = window.setTimeout(() => setAnalyzeStep(2), 1600);
    const t3 = window.setTimeout(() => setAnalyzeStep(3), 4200);
    return () => {
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [isAnalyzing]);

  // Sync edit form defaults when CV changes
  useEffect(() => {
    if (!cv) {
      return;
    }
    setEditFullName(cv.parsedProfile.identity?.full_name ?? "");
    setEditLocation(cv.parsedProfile.identity?.location ?? "");
    setEditYearsExp(
      typeof cv.parsedProfile.years_of_experience === "number"
        ? String(cv.parsedProfile.years_of_experience)
        : "",
    );
    setEditSkillsText(cv.parsedProfile.skills.join(", "));
    setEditTargetRole(cv.targetRole ?? "");
  }, [cv]);

  const fetchMatches = useCallback(
    async (refresh = false) => {
      if (!cv?.id) {
        return;
      }

      if (refresh) {
        setIsRefreshingMatches(true);
      } else {
        setIsLoadingMatches(true);
      }
      setMatchesError(null);

      try {
        const endpoint = refresh ? "/api/matches?refresh=1&limit=30" : "/api/matches?limit=30";
        const res = await fetch(endpoint, { method: "GET", cache: "no-store" });
        const json = (await res.json().catch(() => null)) as MatchesApiResponse | null;

        if (!res.ok || !json?.data) {
          setMatchesError(
            json?.error?.message ??
              "Gagal memuat rekomendasi lowongan yang cocok. Coba segarkan kembali.",
          );
          return;
        }

        setMatches(Array.isArray(json.data.items) ? json.data.items : []);
        setHasLoadedMatchesForCvId(cv.id);
      } catch {
        setMatchesError("Koneksi terputus saat mengambil rekomendasi lowongan.");
      } finally {
        setIsLoadingMatches(false);
        setIsRefreshingMatches(false);
      }
    },
    [cv?.id],
  );

  useEffect(() => {
    if (cv?.id && hasLoadedMatchesForCvId !== cv.id) {
      void fetchMatches(false);
    }
  }, [cv?.id, fetchMatches, hasLoadedMatchesForCvId]);

  const loadRemotePdfBytes = useCallback((cvId: string): Promise<Uint8Array> => {
    const cached = pdfBytesCacheRef.current.get(cvId);
    if (cached && cached.byteLength > 0) {
      return Promise.resolve(cached);
    }

    const existing = pdfInFlightRef.current.get(cvId);
    if (existing) {
      return existing;
    }

    const epoch = pdfCacheEpochRef.current;

    const fetchPromise = (async () => {
      const res = await fetch(`/api/cv/${encodeURIComponent(cvId)}/file`, {
        method: "GET",
        cache: "no-store",
      });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        throw new Error(
          errJson?.error?.message ??
            (res.status === 404
              ? "Berkas PDF asli tidak ditemukan di penyimpanan."
              : "Gagal memuat pratinjau file PDF."),
        );
      }
      const buf = await res.arrayBuffer();
      const bytes = new Uint8Array(buf);
      if (epoch === pdfCacheEpochRef.current && bytes.byteLength > 0) {
        pdfBytesCacheRef.current.set(cvId, bytes);
      }
      return bytes;
    })();

    pdfInFlightRef.current.set(cvId, fetchPromise);
    void fetchPromise
      .finally(() => {
        if (pdfInFlightRef.current.get(cvId) === fetchPromise) {
          pdfInFlightRef.current.delete(cvId);
        }
      })
      .catch(() => {});

    return fetchPromise;
  }, []);

  const activeRemotePdfSource = useMemo<PdfPreviewSource | null>(() => {
    if (!cv) {
      return null;
    }
    return {
      kind: "remote",
      cvId: cv.id,
      fileName: cv.fileName,
      hasStoredFile: cv.hasStoredFile,
      cachedBytes: pdfBytesCacheRef.current.get(cv.id) ?? null,
      loadBytes: () => loadRemotePdfBytes(cv.id),
    };
  }, [cv, loadRemotePdfBytes]);

  const modalSource = useMemo<PdfPreviewSource | null>(() => {
    if (pdfModalMode === "selected" && selectedFile) {
      return { kind: "file", file: selectedFile };
    }
    if (pdfModalMode === "active" && cv) {
      return {
        kind: "remote",
        cvId: cv.id,
        fileName: cv.fileName,
        hasStoredFile: cv.hasStoredFile,
        cachedBytes: pdfBytesCacheRef.current.get(cv.id) ?? null,
        loadBytes: () => loadRemotePdfBytes(cv.id),
      };
    }
    return null;
  }, [pdfModalMode, selectedFile, cv, loadRemotePdfBytes]);

  const handlePdfInspectionResult = useCallback((result: PdfInspectionResult) => {
    if (result.ok) {
      setPreFlightPdfError(null);
    } else {
      setPreFlightPdfError(result.message);
    }
  }, []);

  const handleFilePicked = useCallback(async (file: File | null) => {
    if (!file) {
      return;
    }

    fileSelectionSeqRef.current += 1;
    const seq = fileSelectionSeqRef.current;

    setUploadError(null);
    setInsufficientCreditsError(false);
    setUploadNotice(null);
    setPreFlightPdfError(null);

    const validationError = validateSelectedPdf(file);
    if (validationError) {
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setUploadError(validationError);
      return;
    }

    const hasValidHeader = await validatePdfFileHeader(file).catch(() => false);
    if (fileSelectionSeqRef.current !== seq) {
      return;
    }
    if (!hasValidHeader) {
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setUploadError(
        "File yang dipilih bukan dokumen PDF asli (%PDF- tidak ditemukan). Ekspor ulang sebagai PDF yang valid.",
      );
      return;
    }

    setSelectedFile(file);
  }, []);

  useEffect(() => {
    function handleWindowPaste(event: ClipboardEvent) {
      if (
        isAnalyzing ||
        isCheckingDuplicate ||
        confirmNewOpen ||
        duplicateDialogState ||
        pdfModalMode
      ) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
      ) {
        return;
      }

      const files = event.clipboardData?.files;
      if (!files || files.length === 0) {
        return;
      }
      const pastedFile = files[0];
      if (!pastedFile) {
        return;
      }
      if (pastedFile.type === "application/pdf" || pastedFile.name.toLowerCase().endsWith(".pdf")) {
        event.preventDefault();
        void handleFilePicked(pastedFile);
      }
    }

    window.addEventListener("paste", handleWindowPaste);
    return () => window.removeEventListener("paste", handleWindowPaste);
  }, [
    confirmNewOpen,
    duplicateDialogState,
    handleFilePicked,
    isAnalyzing,
    isCheckingDuplicate,
    pdfModalMode,
  ]);

  const handleDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    setIsDragActive(false);
    const droppedFile = event.dataTransfer.files?.[0] ?? null;
    void handleFilePicked(droppedFile);
  };

  const executeActivateExisting = async (cvId: string) => {
    if (isActivatingExisting) {
      return;
    }
    setIsActivatingExisting(true);
    setUploadError(null);
    setInsufficientCreditsError(false);

    try {
      const res = await fetch("/api/cv/activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cvId }),
      });

      const json = (await res.json().catch(() => null)) as {
        data?: {
          cv?: CvProfileClientDto;
          creditBalance?: number;
        };
        error?: {
          message?: string;
        };
      } | null;

      if (!res.ok || !json?.data?.cv) {
        setUploadError(json?.error?.message ?? "Gagal memuat hasil analisis CV sebelumnya.");
        setDuplicateDialogState(null);
        return;
      }

      if (typeof json.data.creditBalance === "number") {
        setCreditBalance(json.data.creditBalance);
        dispatchCreditsUpdated(json.data.creditBalance);
      }

      fileSelectionSeqRef.current += 1;
      setCv(json.data.cv);
      setDuplicateDialogState(null);
      setSelectedFile(null);
      setPreFlightPdfError(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setHasLoadedMatchesForCvId(null);
      setMatches([]);
      setIsEditingProfile(false);
      setConfirmDeleteOpen(false);
      setUploadNotice("Hasil AI CV Review sebelumnya dimuat instan secara gratis (0 kredit).");
    } catch {
      setUploadError("Koneksi terputus saat memuat hasil CV lama. Coba lagi sebentar.");
      setDuplicateDialogState(null);
    } finally {
      setIsActivatingExisting(false);
    }
  };

  const executeAnalyzeCv = async (
    fileToUpload: File,
    cleanedTarget: string,
    forceReanalyze = false,
  ) => {
    setConfirmNewOpen(false);
    setDuplicateDialogState(null);
    setUploadError(null);
    setInsufficientCreditsError(false);
    setUploadNotice(null);
    setIsAnalyzing(true);

    const cacheEpoch = pdfCacheEpochRef.current;

    try {
      const uploadedBytesPromise = fileToUpload
        .arrayBuffer()
        .then((buf) => new Uint8Array(buf))
        .catch(() => null);

      const formData = new FormData();
      formData.append("file", fileToUpload);
      if (cleanedTarget.length > 0) {
        formData.append("targetRole", cleanedTarget);
      }
      if (forceReanalyze) {
        formData.append("forceReanalyze", "1");
      }

      const res = await fetch("/api/cv/analyze", {
        method: "POST",
        body: formData,
      });

      const json = (await res.json().catch(() => null)) as AnalyzeApiResponse | null;

      const updatedErrBalance =
        json?.error?.details?.creditBalance ?? json?.error?.details?.balance;
      if (typeof updatedErrBalance === "number" && Number.isFinite(updatedErrBalance)) {
        setCreditBalance(updatedErrBalance);
        dispatchCreditsUpdated(updatedErrBalance);
      }

      if (!res.ok || !json?.data?.cv) {
        const refundNote = json?.error?.details?.refunded
          ? ` (${liveCvReviewCost} kredit telah dikembalikan ke saldomu.)`
          : "";

        if (res.status === 402 || json?.error?.code === "INSUFFICIENT_CREDITS") {
          setInsufficientCreditsError(true);
          setUploadError(
            json?.error?.message ??
              `Saldo kredit tidak mencukupi untuk AI CV Review (${liveCvReviewCost} kredit). Klaim misi harian atau lakukan top up.`,
          );
          return;
        }
        if (res.status === 409) {
          setUploadError(
            (json?.error?.message ??
              "Analisis CV sebelumnya masih berjalan. Tunggu beberapa detik lalu coba lagi.") +
              refundNote,
          );
          return;
        }
        if (res.status === 429) {
          setUploadError(
            (json?.error?.message ?? "Terlalu banyak permintaan dalam waktu singkat. Coba lagi.") +
              refundNote,
          );
          return;
        }
        if (res.status === 400 || res.status === 422) {
          setUploadError(
            (json?.error?.message ??
              "PDF tidak dapat dibaca. Pastikan PDF berisi teks (atau hasil ekspor Canva yang terbaca) dan maksimal 3 MB.") +
              refundNote,
          );
          return;
        }
        if (res.status === 503) {
          setUploadError(
            (json?.error?.message ??
              "Layanan AI CV Review sedang padat sementara. Silakan coba lagi sebentar.") +
              refundNote,
          );
          return;
        }
        setUploadError(
          (json?.error?.message ?? "Gagal menganalisis CV. Silakan coba lagi.") + refundNote,
        );
        return;
      }

      if (typeof json.data.creditBalance === "number") {
        setCreditBalance(json.data.creditBalance);
        dispatchCreditsUpdated(json.data.creditBalance);
      }

      const nextCv = json.data.cv;
      const uploadedBytes = await uploadedBytesPromise;
      if (
        cacheEpoch === pdfCacheEpochRef.current &&
        uploadedBytes &&
        uploadedBytes.byteLength > 0
      ) {
        pdfBytesCacheRef.current.set(nextCv.id, uploadedBytes);
      }

      fileSelectionSeqRef.current += 1;
      setCv(nextCv);
      setSelectedFile(null);
      setPreFlightPdfError(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setHasLoadedMatchesForCvId(null);
      setMatches([]);
      setIsEditingProfile(false);
      setConfirmDeleteOpen(false);

      const referralNote =
        typeof json.data.referralBonusCredits === "number" && json.data.referralBonusCredits > 0
          ? ` Selamat! Bonus referral +${json.data.referralBonusCredits} kredit ikut masuk ke dompetmu.`
          : "";

      if (json.data.cached) {
        setUploadNotice(
          `CV yang sama ditemukan — hasil review dimuat instan tanpa biaya kredit.${referralNote}`,
        );
      } else if (json.data.usedFallbackAnalysis) {
        setUploadNotice(
          `Review dasar berhasil disusun. Kamu tetap dapat meninjau skor dan mengedit profil.${referralNote}`,
        );
      } else if (json.data.usedOcrFallback) {
        setUploadNotice(
          `Teks PDF berhasil diekstrak dengan mode pemulihan lanjutan.${referralNote}`,
        );
      } else {
        const charged = json.data.creditsCharged ?? liveCvReviewCost;
        const costTag = charged > 0 ? ` (-${charged} kredit)` : " (Gratis)";
        setUploadNotice(
          `AI CV Review selesai${costTag}! Skor lengkap & 30 lowongan paling cocok langsung terbuka.${referralNote}`,
        );
      }
    } catch {
      setUploadError("Koneksi terputus saat memproses CV. Periksa internetmu lalu coba lagi.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleAnalyzeSubmit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    setUploadError(null);
    setInsufficientCreditsError(false);
    setUploadNotice(null);

    const cleanedTarget = targetRoleInput.trim();

    if (!selectedFile) {
      setUploadError("Pilih file PDF CV terlebih dahulu sebelum memulai AI CV Review.");
      return;
    }

    const validationError = validateSelectedPdf(selectedFile);
    if (validationError) {
      setUploadError(validationError);
      return;
    }

    if (preFlightPdfError) {
      setUploadError(preFlightPdfError);
      return;
    }

    setIsCheckingDuplicate(true);
    let featureEnabledAfterCheck = !liveAiDisabledMessage;
    let maintenanceMessageAfterCheck = liveAiDisabledMessage;

    try {
      const sha256 = await computeFileSha256Hex(selectedFile);
      if (sha256) {
        const dupRes = await fetch("/api/cv/check-duplicate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileSha256: sha256,
            targetRole: cleanedTarget.length > 0 ? cleanedTarget : undefined,
          }),
        });

        const dupJson = (await dupRes.json().catch(() => null)) as {
          data?: {
            exactMatch?: CvProfileClientDto | null;
            anySameFileMatch?: CvProfileClientDto | null;
            creditBalance?: number;
            requiredCredits?: number;
            isEnabled?: boolean;
            maintenanceMessage?: string | null;
          };
        } | null;

        if (typeof dupJson?.data?.creditBalance === "number") {
          setCreditBalance(dupJson.data.creditBalance);
          dispatchCreditsUpdated(dupJson.data.creditBalance);
        }

        if (typeof dupJson?.data?.requiredCredits === "number") {
          setLiveCvReviewCost(Math.max(0, dupJson.data.requiredCredits));
        }

        if (typeof dupJson?.data?.isEnabled === "boolean") {
          featureEnabledAfterCheck = dupJson.data.isEnabled;
          if (!dupJson.data.isEnabled) {
            maintenanceMessageAfterCheck =
              dupJson.data.maintenanceMessage ??
              "Layanan AI CV Review sedang dalam pemeliharaan sementara. Silakan coba lagi sebentar lagi.";
            setLiveAiDisabledMessage(maintenanceMessageAfterCheck);
          } else {
            maintenanceMessageAfterCheck = null;
            setLiveAiDisabledMessage(null);
          }
        }

        const matchedCv = dupJson?.data?.exactMatch ?? dupJson?.data?.anySameFileMatch ?? null;
        if (dupRes.ok && matchedCv) {
          setDuplicateDialogState({
            existingCv: matchedCv,
            sameTargetRole: Boolean(dupJson?.data?.exactMatch),
            file: selectedFile,
            targetRole: cleanedTarget,
          });
          return;
        }
      }
    } catch {
      // Fall through to normal credit confirmation modal
    } finally {
      setIsCheckingDuplicate(false);
    }

    if (!featureEnabledAfterCheck) {
      setUploadError(
        maintenanceMessageAfterCheck ??
          "Layanan AI CV Review sedang dalam pemeliharaan sementara. Silakan coba lagi sebentar lagi.",
      );
      return;
    }

    setConfirmNewOpen(true);
  };

  const handleDeleteAllCvData = async () => {
    if (isDeleting) {
      return;
    }
    setIsDeleting(true);
    setDeleteError(null);

    try {
      const res = await fetch("/api/account/cv-data", {
        method: "DELETE",
      });
      const json = (await res.json().catch(() => null)) as {
        data?: {
          deletedCvCount?: number;
          deletedStorageFilesCount?: number;
        };
        error?: { message?: string };
      } | null;

      if (!res.ok || !json?.data) {
        setDeleteError(json?.error?.message ?? "Gagal menghapus data CV. Silakan coba lagi.");
        return;
      }

      pdfCacheEpochRef.current += 1;
      pdfBytesCacheRef.current.clear();
      pdfInFlightRef.current.clear();
      fileSelectionSeqRef.current += 1;
      setCv(null);
      setMatches([]);
      setHasLoadedMatchesForCvId(null);
      setSelectedFile(null);
      setPreFlightPdfError(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setPdfModalMode(null);
      setTargetRoleInput("");
      setConfirmDeleteOpen(false);
      setUploadNotice("Semua data CV dan riwayat kecocokan lowongan telah dihapus permanen.");
    } catch {
      setDeleteError("Koneksi terputus saat menghapus data CV. Coba lagi.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSaveProfileEdit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!cv || isSavingProfile) {
      return;
    }

    setIsSavingProfile(true);
    setProfileSaveError(null);
    setProfileSaveSuccess(null);
    setProfileSaveWarning(null);

    const parsedYearsTrimmed = editYearsExp.trim();
    let parsedYearsValue: number | null = null;
    if (parsedYearsTrimmed.length > 0) {
      const num = Number(parsedYearsTrimmed.replace(",", "."));
      if (!Number.isFinite(num) || num < 0 || num > 60) {
        setProfileSaveError("Pengalaman kerja (tahun) harus berupa angka antara 0 hingga 60.");
        setIsSavingProfile(false);
        return;
      }
      parsedYearsValue = Math.round(num * 10) / 10;
    }

    const parsedSkills = editSkillsText
      .split(",")
      .map((item) => item.trim())
      .filter((item) => item.length > 0)
      .slice(0, 80);

    const cleanedTargetRole = editTargetRole.trim();

    try {
      const res = await fetch(`/api/cv/${cv.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetRole: cleanedTargetRole.length > 0 ? cleanedTargetRole : null,
          parsedProfile: {
            identity: {
              full_name: editFullName.trim() || null,
              email: cv.parsedProfile.identity?.email ?? null,
              phone: cv.parsedProfile.identity?.phone ?? null,
              location: editLocation.trim() || null,
            },
            years_of_experience: parsedYearsValue,
            skills: parsedSkills,
          },
        }),
      });

      const json = (await res.json().catch(() => null)) as PatchCvApiResponse | null;

      if (!res.ok || !json?.data) {
        setProfileSaveError(
          json?.error?.message ?? "Gagal menyimpan perubahan profil. Periksa isian dan coba lagi.",
        );
        return;
      }

      setCv(json.data);
      setTargetRoleInput(json.data.targetRole ?? "");
      setIsEditingProfile(false);
      if (
        json.meta?.reembedAttempted &&
        !json.meta?.embeddingUpdated &&
        json.meta?.embeddingWarning
      ) {
        setProfileSaveSuccess(null);
        setProfileSaveWarning(json.meta.embeddingWarning);
      } else {
        setProfileSaveWarning(null);
        setProfileSaveSuccess("Perubahan profil tersimpan dan skor kecocokan siap diperbarui.");
      }
      setHasLoadedMatchesForCvId(null);
    } catch {
      setProfileSaveError("Koneksi terputus saat menyimpan perubahan profil.");
    } finally {
      setIsSavingProfile(false);
    }
  };

  const activeFileSize = useMemo(() => formatBytesParts(cv?.fileSizeBytes), [cv?.fileSizeBytes]);
  const selectedFileSize = useMemo(
    () => formatBytesParts(selectedFile?.size),
    [selectedFile?.size],
  );

  const heroSteps: CvStudioStepItem[] = useMemo(() => {
    const makeState = (step: 1 | 2 | 3): CvStudioStepItem["state"] => {
      if (!isAnalyzing && cv) return "done";
      if (isAnalyzing && analyzeStep > step) return "done";
      if (isAnalyzing && analyzeStep === step) return "active";
      if (!isAnalyzing && !cv && step === 1) return "active";
      return "idle";
    };
    return [
      { num: "01", label: "PDF → Teks Mentah", state: makeState(1) },
      { num: "02", label: "Profil Terstruktur", state: makeState(2) },
      { num: "03", label: "Skor & Loker Cocok", state: makeState(3) },
    ];
  }, [analyzeStep, cv, isAnalyzing]);

  const overallScoreRounded = cv ? Math.max(0, Math.min(100, Math.round(cv.overallScore))) : 0;
  const ringCircumference = 2 * Math.PI * 44;
  const ringStrokeOffset = ringCircumference * (1 - overallScoreRounded / 100);

  const sectionProgressItems = cv
    ? [
        { label: "Profil & Kontak", score: Math.round(cv.sectionScores.profile_contact) },
        {
          label: "Pengalaman Kerja & Proyek",
          score: Math.round(cv.sectionScores.work_experience),
        },
        {
          label: "Pendidikan & Prestasi",
          score: Math.round(cv.sectionScores.education_achievements),
        },
        {
          label: "Skill & Kesesuaian Target",
          score: Math.round(cv.sectionScores.skills_target_fit),
        },
      ]
    : [];

  const handleCopyRewrite = async (text: string, idx: number) => {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedRewriteIdx(idx);
        window.setTimeout(() => {
          setCopiedRewriteIdx((curr) => (curr === idx ? null : curr));
        }, 2000);
      } catch {
        // Ignore clipboard errors
      }
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1640px] overflow-x-clip px-4 py-5 tablet:px-6 desktop:py-6">
      {/* Shared Crimson/Obsidian Studio Hero Bar */}
      <CvStudioHeroBar
        mode="review"
        title="AI CV Review"
        description="Evaluasi kesiapan CV PDF dalam 4 pilar HRD, saran perbaikan kalimat nyata & 30 loker paling cocok."
        creditCost={liveCvReviewCost}
        creditCostLabel="ANALISIS"
        creditBalance={creditBalance}
        showShareButton={Boolean(cv)}
        steps={heroSteps}
      />

      {/* Main 2-Column Workspace */}
      <div className="mt-6 grid grid-cols-1 items-start gap-[18px] desktop:grid-cols-[minmax(0,410px)_minmax(0,1fr)]">
        {/* Left Column: Folder-Tab Studio Upload Dock + Builder Cross-Entry + Active File + Privacy */}
        <div className="min-w-0 space-y-4">
          <section className="flex min-w-0 flex-col">
            {/* Folder-Tab Header */}
            <div className="relative z-10 -mb-px flex flex-wrap items-end justify-between gap-x-2.5 gap-y-1">
              <div className="inline-flex items-end">
                <div className="inline-flex h-[30px] items-center gap-[7px] rounded-t-[12px] bg-[#EDEDED] pr-[11px] pl-[10px] text-[10.5px] font-extrabold tracking-[0.05em] whitespace-nowrap text-crimson uppercase sm:pr-[13px] sm:pl-[11px] sm:text-[11px]">
                  <span
                    className="h-[7px] w-[7px] shrink-0 rounded-full bg-crimson-bright shadow-[0_0_0_3px_rgba(231,0,0,0.2)]"
                    aria-hidden="true"
                  />
                  <span>
                    UNGGAH CV PDF
                    <span className="hidden sm:inline"> &middot; MAKS 3 MB</span>
                  </span>
                </div>
                <svg
                  className="-ml-px block h-[14px] w-[14px] shrink-0 fill-[#EDEDED]"
                  viewBox="0 0 14 14"
                  aria-hidden="true"
                >
                  <path d="M0 0C0 7.732 6.268 14 14 14H0V0Z" />
                </svg>
              </div>
              <span className="pb-1.5 text-[11px] font-bold whitespace-nowrap text-ink-secondary sm:text-[11.5px]">
                <span className="tnum-strict">{liveCvReviewCost}</span> Kredit / Analisis
              </span>
            </div>

            {/* Dot-Grid Dock Body */}
            <div className="rounded-[0_20px_24px_18px] border border-hairline bg-surface bg-[radial-gradient(rgba(20,20,20,0.04)_1px,transparent_1px)] bg-[length:14px_14px] p-[18px] shadow-[0_16px_38px_rgba(20,20,20,0.06)]">
              <form onSubmit={handleAnalyzeSubmit} className="space-y-4">
                <section
                  aria-label="Area unggah file PDF CV"
                  onDragEnter={(e) => {
                    e.preventDefault();
                    setIsDragActive(true);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragActive(true);
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                      setIsDragActive(false);
                    }
                  }}
                  onDrop={handleDrop}
                  className={cn(
                    "rounded-2xl border-2 border-dashed transition-colors",
                    selectedFile ? "p-3.5 text-left tablet:p-4" : "p-5 text-center",
                    isDragActive
                      ? "border-crimson bg-crimson-soft"
                      : selectedFile
                        ? preFlightPdfError
                          ? "border-danger-border bg-danger-soft/70"
                          : "border-match-border bg-match-soft/35"
                        : "border-input-border bg-canvas/70 focus-within:border-crimson hover:border-crimson/60",
                  )}
                >
                  <input
                    ref={fileInputRef}
                    id="cv-pdf-input"
                    type="file"
                    accept="application/pdf,.pdf"
                    className="sr-only"
                    onChange={(e) => {
                      const picked = e.target.files?.[0] ?? null;
                      e.currentTarget.value = "";
                      void handleFilePicked(picked);
                    }}
                  />

                  {selectedFile ? (
                    <div className="space-y-3">
                      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-crimson-soft text-crimson">
                            <FileText className="h-4 w-4" aria-hidden="true" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-ink">
                              {selectedFile.name}
                            </p>
                            {selectedFileSize ? (
                              <p
                                className={cn(
                                  "text-xs font-medium",
                                  preFlightPdfError ? "text-danger" : "text-match",
                                )}
                              >
                                {preFlightPdfError ? "Periksa dokumen PDF" : "Siap dianalisis"} ·{" "}
                                <span className="tnum-strict">{selectedFileSize.value}</span>{" "}
                                {selectedFileSize.unit}
                              </p>
                            ) : null}
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                          <label
                            htmlFor="cv-pdf-input"
                            className={buttonVariants({
                              variant: "secondary",
                              size: "sm",
                              className: "min-h-[44px] cursor-pointer sm:min-h-[36px]",
                            })}
                          >
                            <span>Ganti PDF</span>
                          </label>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="min-h-[44px] sm:min-h-[36px]"
                            onClick={() => {
                              fileSelectionSeqRef.current += 1;
                              setSelectedFile(null);
                              setPreFlightPdfError(null);
                              setUploadError(null);
                              setInsufficientCreditsError(false);
                              setUploadNotice(null);
                              if (fileInputRef.current) {
                                fileInputRef.current.value = "";
                              }
                            }}
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Batal</span>
                          </Button>
                        </div>
                      </div>

                      <PdfDocumentPreview
                        source={{ kind: "file", file: selectedFile }}
                        variant="compact"
                        onInspectionResult={handlePdfInspectionResult}
                        onExpand={() => setPdfModalMode("selected")}
                      />
                    </div>
                  ) : (
                    <label
                      htmlFor="cv-pdf-input"
                      className="flex cursor-pointer flex-col items-center justify-center py-2"
                    >
                      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-crimson-soft text-crimson">
                        <FileUp className="h-5 w-5" aria-hidden="true" />
                      </div>

                      <div className="mt-3 space-y-1">
                        <p className="text-sm font-bold text-ink">
                          Tarik file PDF ke sini, tempel, atau klik untuk memilih
                        </p>
                        <p className="text-xs text-ink-muted">
                          Format .pdf · Maks. 3 MB &amp; 15 halaman · Mendukung PDF Canva &amp;
                          hasil pindai.
                        </p>
                      </div>

                      <span
                        className={buttonVariants({
                          variant: "soft",
                          size: "sm",
                          className: "mt-4 min-h-[44px] sm:min-h-[38px]",
                        })}
                      >
                        Pilih File PDF
                      </span>
                    </label>
                  )}
                </section>

                {/* Optional Target Role + Quick Pills */}
                <div>
                  <label htmlFor="target-role-input" className="block text-xs font-bold text-ink">
                    Target Pekerjaan yang Dilamar{" "}
                    <span className="font-normal text-ink-muted">(Opsional)</span>
                  </label>
                  <input
                    id="target-role-input"
                    type="text"
                    maxLength={120}
                    value={targetRoleInput}
                    onChange={(e) => setTargetRoleInput(e.target.value)}
                    placeholder="Contoh: Backend Engineer, UI/UX..."
                    className="mt-1.5 h-11 min-h-[44px] w-full rounded-xl border border-input-border bg-surface px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-crimson focus:outline-none sm:h-10 sm:min-h-[40px]"
                  />

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {quickTargetRoles.map((role) => {
                      const isAuto = role === "Otomatis";
                      const isSelected = isAuto
                        ? targetRoleInput.trim() === ""
                        : targetRoleInput.trim().toLowerCase() === role.toLowerCase();

                      return (
                        <button
                          key={role}
                          type="button"
                          onClick={() => setTargetRoleInput(isAuto ? "" : role)}
                          className={cn(
                            "inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full border px-3 py-1 text-[11px] font-bold transition-colors sm:min-h-[32px] sm:min-w-0 sm:px-3",
                            isSelected
                              ? "border-obsidian bg-obsidian text-cream"
                              : "border-border bg-canvas text-ink-secondary hover:border-ink-muted hover:text-ink",
                          )}
                        >
                          {role}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {uploadError ? (
                  <div
                    role="alert"
                    className="space-y-2.5 rounded-xl border border-danger-border bg-danger-soft p-3 text-xs font-medium text-danger"
                  >
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="min-w-0 break-words">{uploadError}</span>
                    </div>
                    {insufficientCreditsError ? (
                      <div className="flex flex-wrap gap-2 pt-0.5">
                        <Link
                          href="/credits#misi"
                          className={buttonVariants({
                            variant: "secondary",
                            size: "sm",
                            className: "min-h-[44px] sm:min-h-[38px]",
                          })}
                        >
                          <Gift className="h-3.5 w-3.5 text-crimson" aria-hidden="true" />
                          <span>Klaim Misi Gratis</span>
                        </Link>
                        <Link
                          href="/credits#topup"
                          className={buttonVariants({
                            variant: "primary",
                            size: "sm",
                            className: "min-h-[44px] sm:min-h-[38px]",
                          })}
                        >
                          <span>Top Up Kredit</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {uploadNotice ? (
                  <div className="flex items-start gap-2 rounded-xl border border-match-border bg-match-soft p-3 text-xs font-medium text-match">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="min-w-0 break-words">{uploadNotice}</span>
                  </div>
                ) : null}

                {preFlightPdfError && !uploadError ? (
                  <div
                    role="status"
                    className="flex items-start gap-2 rounded-xl border border-danger-border bg-danger-soft p-3 text-xs font-medium text-danger"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      File PDF belum dapat diproses AI. Perbaiki atau ganti file PDF di atas untuk
                      melanjutkan.
                    </span>
                  </div>
                ) : null}

                {liveAiDisabledMessage ? (
                  <div
                    role="status"
                    className="flex items-start gap-2 rounded-xl border border-accent-gap-border bg-accent-gap-soft p-3 text-xs font-medium text-accent-gap"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{liveAiDisabledMessage}</span>
                  </div>
                ) : null}

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={
                    isAnalyzing ||
                    isCheckingDuplicate ||
                    !selectedFile ||
                    Boolean(preFlightPdfError) ||
                    Boolean(liveAiDisabledMessage)
                  }
                  className="min-h-[46px] w-full"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {isCheckingDuplicate
                      ? "Memeriksa Riwayat PDF..."
                      : isAnalyzing
                        ? "Sedang Menganalisis CV..."
                        : liveCvReviewCost > 0
                          ? `Mulai AI CV Review (-${liveCvReviewCost} Kredit)`
                          : "Mulai AI CV Review (Gratis)"}
                  </span>
                </Button>
              </form>
            </div>
          </section>

          {/* AI CV Builder Cross-Entry */}
          <section className="rounded-[22px] border border-border bg-surface p-5 shadow-card">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-extrabold uppercase tracking-wide text-crimson">
                  Belum Punya File PDF ATS?
                </p>
                <h2 className="mt-1 text-sm font-extrabold text-ink">
                  {cv
                    ? "Rapikan Profil ke Format CV ATS 1-Kolom"
                    : "Susun CV ATS Standar Rekruter dengan AI"}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                  {cv
                    ? "Gunakan data CV aktifmu untuk langsung menghasilkan PDF ATS 1-kolom (3 pilihan template, dukung Bahasa Indonesia & Inggris). Edit manual & ganti template selalu gratis."
                    : "Isi poin ringkas dari pengalaman atau proyekmu—AI merapikannya tanpa mengarang fakta. Unduh PDF ATS instan & gratis untuk edit ulang."}
                </p>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-crimson-soft text-crimson">
                <FilePenLine className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>

            <div className="mt-3.5">
              <Link
                href={cv ? "/cv/builder?from=active-cv" : "/cv/builder"}
                prefetch={false}
                className={buttonVariants({
                  variant: "soft",
                  size: "md",
                  className: "min-h-[44px] w-full justify-between sm:min-h-[40px]",
                })}
              >
                <span>
                  {cv
                    ? `Buka CV Builder (${cvBuilderCost} Kredit AI)`
                    : `Mulai Buat CV ATS (${cvBuilderCost} Kredit AI)`}
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
            </div>
          </section>

          {/* Active File Card */}
          {cv ? (
            <section
              aria-label="CV Aktif Saat Ini"
              className="overflow-hidden rounded-[20px] border border-[#E4E6EB] bg-surface shadow-[0_10px_26px_rgba(20,20,20,0.04)]"
            >
              {/* Top Status Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-[#F8F9FA] px-4 py-2.5">
                <span className="text-[10.5px] font-extrabold tracking-[0.07em] text-ink-secondary uppercase">
                  CV Aktif Saat Ini
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-match-border bg-match-soft px-2.5 py-0.5 text-[11px] font-bold text-match">
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-match-bright" />
                  <span>Review Lengkap Aktif</span>
                </span>
              </div>

              <div className="p-4">
                {/* Document Identity Row */}
                <div className="flex items-center gap-3.5">
                  {activeRemotePdfSource ? (
                    <PdfDocumentPreview
                      source={activeRemotePdfSource}
                      variant="thumbnail"
                      onExpand={() => setPdfModalMode("active")}
                    />
                  ) : null}

                  <div className="min-w-0 flex-1">
                    <p
                      title={
                        cv.sourceType === "builder" ? cv.label : (cv.fileName ?? "Profil_CV.pdf")
                      }
                      className="line-clamp-2 text-[14px] leading-snug font-extrabold break-all text-ink"
                    >
                      {cv.sourceType === "builder" ? cv.label : (cv.fileName ?? "Profil_CV.pdf")}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {activeFileSize ? (
                        <span className="inline-flex items-center gap-1 rounded-[7px] border border-[#E4E6EB] bg-[#F4F5F7] px-2 py-0.5 text-[11px] font-bold text-ink-secondary">
                          <span className="tnum-strict text-ink">{activeFileSize.value}</span>
                          <span>{activeFileSize.unit}</span>
                        </span>
                      ) : null}
                      <span className="inline-flex items-center rounded-[7px] border border-crimson-border bg-crimson-soft px-2 py-0.5 text-[11px] font-extrabold text-crimson">
                        {cv.sourceType === "builder" ? "CV Builder ATS" : "PDF"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Clear Visual Hierarchy Action Bar */}
                <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-dashed border-[#E2E4E9] pt-3.5">
                  {cv.sourceType === "builder" ? (
                    <Link
                      href="/cv/builder"
                      prefetch={false}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-[10px] border border-crimson-border bg-crimson-soft px-3 text-xs font-extrabold text-crimson transition-colors hover:bg-crimson-tint sm:min-h-[38px]"
                    >
                      <FilePenLine className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Edit di CV Builder</span>
                    </Link>
                  ) : null}

                  {cv.hasStoredFile !== false || pdfBytesCacheRef.current.has(cv.id) ? (
                    <button
                      type="button"
                      onClick={() => setPdfModalMode("active")}
                      className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] bg-obsidian px-3.5 text-xs font-extrabold text-white transition-colors hover:bg-crimson focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson sm:min-h-[38px]"
                    >
                      <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Lihat File PDF</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setResultTab("profile");
                        setExtractTab("raw");
                        document
                          .getElementById("cv-extracted-profile")
                          ?.scrollIntoView({ behavior: "smooth", block: "start" });
                      }}
                      className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] bg-obsidian px-3.5 text-xs font-extrabold text-white transition-colors hover:bg-crimson focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson sm:min-h-[38px]"
                    >
                      <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Lihat Teks PDF</span>
                    </button>
                  )}

                  {cv.hasStoredFile !== false ? (
                    <a
                      href={`/api/cv/${encodeURIComponent(cv.id)}/file?download=1`}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[10px] border border-[#E4E6EB] bg-white px-3 text-xs font-bold text-ink transition-colors hover:border-border-strong hover:bg-[#F8F9FA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson sm:min-h-[38px]"
                    >
                      <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Unduh</span>
                    </a>
                  ) : null}

                  {!confirmDeleteOpen ? (
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDeleteOpen(true);
                        setDeleteError(null);
                      }}
                      title="Hapus permanen data CV"
                      className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-[#E4E6EB] bg-white px-3 text-xs font-bold text-ink-muted transition-colors hover:border-danger-border hover:bg-danger-soft hover:text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger sm:min-h-[38px]"
                    >
                      <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Hapus Data</span>
                    </button>
                  ) : null}
                </div>

                {confirmDeleteOpen ? (
                  <div className="mt-3 rounded-xl border border-danger-border bg-danger-soft p-3.5">
                    <p className="text-xs font-semibold text-danger">
                      Hapus permanen file PDF, hasil review, dan semua riwayat kecocokan lowongan
                      dari akunmu?
                    </p>
                    {deleteError ? (
                      <p className="mt-1.5 text-xs text-danger">{deleteError}</p>
                    ) : null}
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={isDeleting}
                        onClick={handleDeleteAllCvData}
                        className="min-h-[44px] sm:min-h-[36px]"
                      >
                        <span>{isDeleting ? "Menghapus..." : "Ya, Hapus Semua"}</span>
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={isDeleting}
                        onClick={() => setConfirmDeleteOpen(false)}
                        className="min-h-[44px] sm:min-h-[36px]"
                      >
                        <span>Batal</span>
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            </section>
          ) : null}

          {/* Privacy Note Card */}
          <aside className="rounded-[22px] border border-crimson-border bg-crimson-soft p-4">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-surface text-crimson shadow-card">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </div>
              <p className="text-xs leading-relaxed text-ink-secondary">
                Data CV bersifat privat untuk akun <strong className="text-ink">{userEmail}</strong>
                , semua hasil ekstrak dapat diedit, dan dapat dihapus 1-klik kapan saja. Hindari
                mencantumkan NIK/KTP pada CV.
              </p>
            </div>
          </aside>
        </div>
        {/* Right / Main Column */}
        <div className="min-w-0 space-y-4">
          {/* Analyzing Live Scanner Console */}
          {isAnalyzing ? (
            <section
              aria-live="polite"
              className="space-y-4 rounded-[24px] border border-hairline bg-surface p-5 shadow-[0_14px_34px_rgba(20,20,20,0.05)] tablet:p-6"
            >
              <div className="relative overflow-hidden rounded-[22px] border border-white/10 bg-[linear-gradient(125deg,#141414_0%,#240909_54%,#7A0000_100%)] p-5 text-white shadow-[0_20px_42px_rgba(20,20,20,0.16)]">
                <div className="flex items-center gap-2 text-xs font-bold text-crimson-border">
                  <Sparkles className="h-4 w-4 motion-safe:animate-pulse" aria-hidden="true" />
                  <span>
                    {analyzeStep === 1
                      ? "Langkah 1/3: Mengekstrak teks dari file PDF..."
                      : analyzeStep === 2
                        ? "Langkah 2/3: Menyusun profil pengalaman, pendidikan & skill..."
                        : "Langkah 3/3: Menghitung skor kesiapan & saran perbaikan AI..."}
                  </span>
                </div>
                <div className="mt-4 flex items-center gap-5">
                  <div className="h-24 w-24 shrink-0 rounded-full bg-obsidian-800/90 motion-safe:animate-pulse" />
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="h-4 w-44 rounded bg-obsidian-800/90 motion-safe:animate-pulse" />
                    <div className="h-2.5 w-full rounded-full bg-obsidian-800/75 motion-safe:animate-pulse" />
                    <div className="h-2.5 w-5/6 rounded-full bg-obsidian-800/75 motion-safe:animate-pulse" />
                    <div className="h-2.5 w-4/5 rounded-full bg-obsidian-800/75 motion-safe:animate-pulse" />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <SkeletonBox className="h-28 rounded-2xl" />
                <SkeletonBox className="h-28 rounded-2xl" />
              </div>
            </section>
          ) : null}

          {/* Empty State When No CV Yet */}
          {!isAnalyzing && !cv ? (
            <div className="space-y-4">
              {/* Top Obsidian-to-Crimson Score Card */}
              <section className="relative overflow-hidden rounded-[28px_14px_28px_18px] border border-white/10 bg-[linear-gradient(125deg,#141414_0%,#240909_54%,#7A0000_100%)] p-6 text-white shadow-[0_20px_42px_rgba(20,20,20,0.16)] tablet:px-7 tablet:py-[26px]">
                <svg
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  viewBox="0 0 700 220"
                  preserveAspectRatio="xMidYMid slice"
                  aria-hidden="true"
                >
                  <circle
                    cx="620"
                    cy="40"
                    r="135"
                    stroke="rgba(255,255,255,0.14)"
                    strokeWidth="1"
                    fill="none"
                  />
                  <circle
                    cx="620"
                    cy="40"
                    r="195"
                    stroke="rgba(255,255,255,0.09)"
                    strokeWidth="1"
                    fill="none"
                  />
                  <path d="M480 0L700 0L700 220L390 220Z" fill="rgba(255,255,255,0.05)" />
                </svg>

                <div className="relative z-10 flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:gap-[22px]">
                  {/* Circular Gauge Ring */}
                  <div
                    role="img"
                    aria-label="Skor Kesiapan CV"
                    className="relative h-24 w-24 shrink-0"
                  >
                    <svg
                      viewBox="0 0 100 100"
                      className="h-full w-full -rotate-90"
                      aria-hidden="true"
                    >
                      <circle
                        cx="50"
                        cy="50"
                        r="42"
                        fill="rgba(255,255,255,0.1)"
                        stroke="rgba(255,255,255,0.24)"
                        strokeWidth="7"
                      />
                      <circle
                        cx="50"
                        cy="50"
                        r="42"
                        fill="none"
                        stroke="#FCA5A5"
                        strokeWidth="7"
                        strokeLinecap="round"
                        strokeDasharray="263.89"
                        strokeDashoffset="263.89"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                      <strong className="tnum-strict text-2xl font-extrabold text-white">
                        &mdash;
                      </strong>
                      <span className="mt-0.5 text-[10.5px] font-bold text-white/78">/ 100</span>
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FCA5A5]/35 bg-[#E70000]/25 px-2.5 py-1 text-[11px] font-extrabold tracking-[0.04em] text-[#FEE2E2] uppercase">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      <span>Menunggu CV PDF</span>
                    </span>
                    <h2 className="mt-2.5 text-[19px] font-extrabold tracking-[-0.02em] text-white tablet:text-[23px]">
                      Cek Skor Kesiapan CV-mu
                    </h2>
                    <p className="mt-1.5 text-[13px] leading-[1.55] text-white/88">
                      Unggah file PDF di formulir unggah untuk melihat evaluasi 4 pilar HRD dan
                      kecocokan lowongan aktif.
                    </p>
                    <div className="mt-3.5 flex flex-wrap gap-2.5">
                      <Button
                        variant="glass"
                        size="sm"
                        onClick={() => fileInputRef.current?.click()}
                        className="min-h-[40px] border-white/35 bg-white/15 font-bold text-white hover:bg-white/25"
                      >
                        <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Pilih File PDF</span>
                      </Button>
                    </div>
                  </div>
                </div>
              </section>

              {/* Unified Result Sheet: 2x2 Hairline Matrix (Zero Card-in-Card) */}
              <section
                aria-label="4 Pilar Penilaian AI CV Review"
                className="overflow-hidden rounded-[24px] border border-hairline bg-surface shadow-[0_14px_34px_rgba(20,20,20,0.05)]"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2">
                  {[
                    {
                      title: "Profil & Kontak",
                      weight: "Bobot 25%",
                      desc: "Kelengkapan kontak aktif, tautan portofolio, dan ringkasan posisi target.",
                      icon: <User className="h-4 w-4" aria-hidden="true" />,
                    },
                    {
                      title: "Pengalaman & Proyek",
                      weight: "Bobot 30%",
                      desc: "Dampak pencapaian terukur, kata kerja aktif, dan kejelasan kontribusi.",
                      icon: <Briefcase className="h-4 w-4" aria-hidden="true" />,
                    },
                    {
                      title: "Pendidikan & Prestasi",
                      weight: "Bobot 20%",
                      desc: "Riwayat akademik, organisasi, penghargaan, dan sertifikasi relevan.",
                      icon: <GraduationCap className="h-4 w-4" aria-hidden="true" />,
                    },
                    {
                      title: "Skill & Target",
                      weight: "Bobot 25%",
                      desc: "Kesesuaian keahlian teknis/non-teknis dengan kebutuhan peran target.",
                      icon: <Wrench className="h-4 w-4" aria-hidden="true" />,
                    },
                  ].map((pillar, idx) => (
                    <article
                      key={pillar.title}
                      className={cn(
                        "p-5 tablet:px-[22px] tablet:py-5",
                        idx % 2 === 0 ? "sm:border-r sm:border-[#F1F2F6]" : "",
                        idx < 2
                          ? "border-b border-[#F1F2F6]"
                          : idx === 2
                            ? "border-b border-[#F1F2F6] sm:border-b-0"
                            : "",
                      )}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-crimson-soft text-crimson">
                          {pillar.icon}
                        </span>
                        <strong className="text-sm font-extrabold text-ink">{pillar.title}</strong>
                        <span className="tnum-strict ml-auto rounded-full border border-hairline bg-canvas-alt px-2 py-0.5 text-[11px] font-bold whitespace-nowrap text-ink-secondary">
                          {pillar.weight}
                        </span>
                      </div>
                      <p className="mt-2.5 text-xs leading-relaxed text-ink-secondary">
                        {pillar.desc}
                      </p>
                      <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-canvas-alt">
                        <span className="block h-full w-0 rounded-full bg-gradient-to-r from-crimson-bright to-crimson" />
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            </div>
          ) : null}

          {/* Populated CV Results */}
          {!isAnalyzing && cv ? (
            <>
              {/* Obsidian-to-Crimson Score Card */}
              <section className="relative overflow-hidden rounded-[28px_14px_28px_18px] border border-white/10 bg-[linear-gradient(125deg,#141414_0%,#240909_54%,#7A0000_100%)] p-6 text-white shadow-[0_20px_42px_rgba(20,20,20,0.16)] tablet:px-7 tablet:py-[26px]">
                <svg
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  viewBox="0 0 700 220"
                  preserveAspectRatio="xMidYMid slice"
                  aria-hidden="true"
                >
                  <circle
                    cx="620"
                    cy="40"
                    r="135"
                    stroke="rgba(255,255,255,0.14)"
                    strokeWidth="1"
                    fill="none"
                  />
                  <circle
                    cx="620"
                    cy="40"
                    r="195"
                    stroke="rgba(255,255,255,0.09)"
                    strokeWidth="1"
                    fill="none"
                  />
                  <path d="M480 0L700 0L700 220L390 220Z" fill="rgba(255,255,255,0.05)" />
                </svg>
                <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center">
                  {/* Score Ring */}
                  <div className="flex items-center gap-4">
                    <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
                      <svg
                        viewBox="0 0 100 100"
                        className="h-full w-full -rotate-90"
                        aria-hidden="true"
                      >
                        <circle
                          cx="50"
                          cy="50"
                          r="44"
                          fill="none"
                          stroke="rgba(255,255,255,0.14)"
                          strokeWidth="8"
                        />
                        <circle
                          cx="50"
                          cy="50"
                          r="44"
                          fill="none"
                          stroke={
                            overallScoreRounded >= 75
                              ? "#4ADE80"
                              : overallScoreRounded >= 55
                                ? "#FBBF24"
                                : "#E70000"
                          }
                          strokeWidth="8"
                          strokeLinecap="round"
                          strokeDasharray={ringCircumference}
                          strokeDashoffset={ringStrokeOffset}
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                        <span className="tnum-strict text-3xl font-extrabold leading-none text-white">
                          {overallScoreRounded}
                        </span>
                        <span className="mt-1 text-[11px] font-semibold text-cream/75">
                          dari 100
                        </span>
                      </div>
                    </div>

                    <div className="min-w-0 sm:hidden">
                      <Chip variant={getReadinessChipVariant(cv.readinessLabel)}>
                        <span>{cv.readinessLabel}</span>
                      </Chip>
                      <p className="mt-2 break-words text-xs font-medium text-cream/85">
                        Target: {cv.targetRole ?? "Otomatis"}
                      </p>
                    </div>
                  </div>

                  {/* 4 Section Progress Bars */}
                  <div className="min-w-0 flex-1 space-y-3">
                    <div className="hidden flex-wrap items-center gap-2 sm:flex">
                      <Chip variant={getReadinessChipVariant(cv.readinessLabel)}>
                        <span>{cv.readinessLabel}</span>
                      </Chip>
                      <span className="text-xs font-semibold text-cream/85">
                        Target: {cv.targetRole ?? "Otomatis"}
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {sectionProgressItems.map((bar) => {
                        const val = Math.max(0, Math.min(100, bar.score));
                        return (
                          <div key={bar.label}>
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="truncate font-medium text-cream">{bar.label}</span>
                              <span className="shrink-0 font-bold text-cream/90">
                                <span className="tnum-strict">{val}</span>
                                <span>%</span>
                              </span>
                            </div>
                            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-white/14">
                              <div
                                className={cn("h-full rounded-full", getScoreBarFillClass(val))}
                                style={{ width: `${val}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* General Review Bullets */}
                <div className="relative z-10 mt-5 border-t border-white/14 pt-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-extrabold uppercase tracking-wide text-crimson-border">
                        Review General AI
                      </p>
                      <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-cream/90">
                        {cv.generalReview.map((point) => (
                          <li key={point} className="flex items-start gap-2">
                            <span
                              aria-hidden="true"
                              className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-crimson-bright"
                            />
                            <span className="min-w-0 break-words">{point}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <Link
                      href="/cv/share"
                      className={buttonVariants({
                        variant: "glass",
                        size: "md",
                        className: "min-h-[44px] shrink-0 sm:min-h-[42px]",
                      })}
                    >
                      <Share2 className="h-4 w-4" aria-hidden="true" />
                      <span>Bagikan ke Sosmed</span>
                    </Link>
                  </div>
                </div>
              </section>

              {/* Unified Result Sheet: Obsidian Tab Bar + Seamless Body */}
              <section
                id="cv-extracted-profile"
                className="scroll-mt-20 overflow-hidden rounded-[24px] border border-hairline bg-surface shadow-[0_14px_34px_rgba(20,20,20,0.05)]"
              >
                <div className="bg-obsidian px-3.5 py-2.5">
                  <SmartScrollRail
                    surface="obsidian"
                    ariaLabel="Kategori hasil analisis CV"
                    trackClassName="gap-1.5"
                  >
                    <div
                      role="tablist"
                      aria-label="Kategori hasil analisis CV"
                      className="inline-flex items-center gap-1.5"
                    >
                      {(
                        [
                          { id: "pillars", label: "Ringkasan Skor", badge: "4 Pilar" },
                          {
                            id: "rewrite",
                            label: "Saran Kalimat AI",
                            badge: cv.rewrites.length > 0 ? String(cv.rewrites.length) : null,
                          },
                          { id: "profile", label: "Profil Terekstrak", badge: null },
                          {
                            id: "jobs",
                            label: "Loker Cocok",
                            badge: matches.length > 0 ? String(matches.length) : "30",
                          },
                        ] as const
                      ).map((tab) => {
                        const active = resultTab === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setResultTab(tab.id)}
                            className={cn(
                              "inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[11px] px-3.5 py-2 text-[12.5px] whitespace-nowrap transition-all",
                              active
                                ? "bg-gradient-to-br from-crimson-bright to-crimson font-extrabold text-white shadow-[0_6px_16px_rgba(197,0,0,0.35)]"
                                : "bg-transparent font-bold text-white/70 hover:bg-white/10 hover:text-white",
                            )}
                          >
                            <span>{tab.label}</span>
                            {tab.badge ? (
                              <span
                                className={cn(
                                  "rounded-full px-1.5 py-0.5 text-[10px] font-extrabold",
                                  active ? "bg-white/20 text-white" : "bg-white/12 text-white/80",
                                )}
                              >
                                {tab.badge}
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  </SmartScrollRail>
                </div>

                <div className="p-5 tablet:p-6">
                  {/* TAB 1: Ringkasan Skor (4 Pillars) */}
                  {resultTab === "pillars" ? (
                    <div role="tabpanel" aria-label="Ringkasan Skor 4 Pilar" className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h2 className="text-base font-extrabold text-ink">
                            Evaluasi 4 Pilar HRD
                          </h2>
                          <p className="mt-0.5 text-xs text-ink-secondary">
                            Rincian kekuatan utama dan saran perbaikan untuk setiap bagian CV.
                          </p>
                        </div>
                        <Chip variant="match">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Semua Terbuka</span>
                        </Chip>
                      </div>

                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <SectionReviewCard
                          title="Profil & Kontak"
                          icon={<User className="h-4 w-4" aria-hidden="true" />}
                          section={cv.sections?.profile_contact ?? cv.profileContactSection}
                        />
                        {cv.sections?.work_experience ? (
                          <SectionReviewCard
                            title="Pengalaman Kerja & Proyek"
                            icon={<Briefcase className="h-4 w-4" aria-hidden="true" />}
                            section={cv.sections.work_experience}
                          />
                        ) : null}
                        {cv.sections?.education_achievements ? (
                          <SectionReviewCard
                            title="Pendidikan & Prestasi"
                            icon={<GraduationCap className="h-4 w-4" aria-hidden="true" />}
                            section={cv.sections.education_achievements}
                          />
                        ) : null}
                        {cv.sections?.skills_target_fit ? (
                          <SectionReviewCard
                            title="Skill & Kesesuaian Target"
                            icon={<Wrench className="h-4 w-4" aria-hidden="true" />}
                            section={cv.sections.skills_target_fit}
                          />
                        ) : null}
                      </div>
                    </div>
                  ) : null}

                  {/* TAB 2: Saran Kalimat AI (Before / After) */}
                  {resultTab === "rewrite" ? (
                    <div role="tabpanel" aria-label="Saran Kalimat AI" className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h2 className="text-base font-extrabold text-ink">
                            Saran Ubah Kalimat Bergaya Rekruter
                          </h2>
                          <p className="mt-0.5 text-xs text-ink-secondary">
                            Perbandingan kalimat awal dan usulan revisi agar pencapaian lebih
                            terbaca rekruter.
                          </p>
                        </div>
                        <Chip variant="crimson">Berbasis Isi CV</Chip>
                      </div>

                      {cv.rewrites.length > 0 ? (
                        <div className="space-y-4">
                          {cv.rewrites.map((rw, idx) => (
                            <div
                              key={`${rw.section}-${rw.before}-${rw.after}`}
                              className="rounded-2xl border border-hairline bg-canvas/60 p-4"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-[11px] font-extrabold uppercase tracking-wide text-crimson">
                                  {rw.section}
                                </p>
                                <button
                                  type="button"
                                  onClick={() => void handleCopyRewrite(rw.after, idx)}
                                  className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-full border border-border bg-surface px-2.5 text-[11px] font-bold text-ink-secondary transition-colors hover:border-ink hover:text-ink"
                                >
                                  {copiedRewriteIdx === idx ? (
                                    <>
                                      <Check className="h-3 w-3 text-match" aria-hidden="true" />
                                      <span className="text-match">Tersalin</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3 w-3" aria-hidden="true" />
                                      <span>Salin Saran</span>
                                    </>
                                  )}
                                </button>
                              </div>

                              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                                <div className="rounded-xl border border-danger-border bg-danger-soft p-3.5">
                                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-danger">
                                    Sebelum
                                  </p>
                                  <p className="mt-1 text-xs leading-relaxed text-ink">
                                    {rw.before}
                                  </p>
                                </div>

                                <div className="rounded-xl border border-match-border bg-match-soft p-3.5">
                                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-match">
                                    Sesudah (Saran AI)
                                  </p>
                                  <p className="mt-1 text-xs leading-relaxed text-ink">
                                    {rw.after}
                                  </p>
                                </div>
                              </div>

                              {rw.rationale ? (
                                <p className="mt-2.5 text-xs leading-relaxed text-ink-secondary">
                                  <strong className="text-ink">Alasan:</strong> {rw.rationale}
                                </p>
                              ) : null}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="rounded-xl border border-hairline bg-canvas/60 p-6 text-center">
                          <p className="text-sm font-bold text-ink">
                            Belum ada saran ubah kalimat tambahan
                          </p>
                          <p className="mt-1 text-xs text-ink-secondary">
                            Kalimat di CV-mu sudah cukup ringkas atau coba analisis ulang dengan
                            target posisi spesifik.
                          </p>
                        </div>
                      )}
                    </div>
                  ) : null}

                  {/* TAB 3: Profil Terekstrak (Profil Terstruktur / Dokumen PDF / Teks Mentah + Edit) */}
                  {resultTab === "profile" ? (
                    <div role="tabpanel" aria-label="Profil Terekstrak">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <h2 className="text-base font-extrabold text-ink">
                          Informasi Terekstrak dari CV
                        </h2>

                        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                          <div
                            role="tablist"
                            aria-label="Mode tampilan data CV"
                            className="grid w-full grid-cols-3 rounded-full border border-hairline bg-canvas p-1 sm:inline-flex sm:w-auto"
                          >
                            <button
                              type="button"
                              role="tab"
                              aria-selected={extractTab === "structured"}
                              onClick={() => setExtractTab("structured")}
                              className={cn(
                                "inline-flex min-h-[40px] min-w-0 cursor-pointer items-center justify-center rounded-full px-2 py-1 text-center text-[11px] font-bold leading-tight transition-colors sm:min-h-[34px] sm:whitespace-nowrap sm:px-3 sm:text-xs",
                                extractTab === "structured"
                                  ? "bg-surface text-crimson shadow-card"
                                  : "text-ink-muted hover:text-ink",
                              )}
                            >
                              Profil Terstruktur
                            </button>
                            <button
                              type="button"
                              role="tab"
                              aria-selected={extractTab === "pdf"}
                              onClick={() => setExtractTab("pdf")}
                              className={cn(
                                "inline-flex min-h-[40px] min-w-0 cursor-pointer items-center justify-center rounded-full px-2 py-1 text-center text-[11px] font-bold leading-tight transition-colors sm:min-h-[34px] sm:whitespace-nowrap sm:px-3 sm:text-xs",
                                extractTab === "pdf"
                                  ? "bg-surface text-crimson shadow-card"
                                  : "text-ink-muted hover:text-ink",
                              )}
                            >
                              Dokumen PDF
                            </button>
                            <button
                              type="button"
                              role="tab"
                              aria-selected={extractTab === "raw"}
                              onClick={() => setExtractTab("raw")}
                              className={cn(
                                "inline-flex min-h-[40px] min-w-0 cursor-pointer items-center justify-center rounded-full px-2 py-1 text-center text-[11px] font-bold leading-tight transition-colors sm:min-h-[34px] sm:whitespace-nowrap sm:px-3 sm:text-xs",
                                extractTab === "raw"
                                  ? "bg-surface text-crimson shadow-card"
                                  : "text-ink-muted hover:text-ink",
                              )}
                            >
                              Teks Mentah
                            </button>
                          </div>

                          {extractTab === "structured" ? (
                            <Button
                              variant={isEditingProfile ? "secondary" : "soft"}
                              size="sm"
                              onClick={() => {
                                setIsEditingProfile((prev) => !prev);
                                setProfileSaveError(null);
                                setProfileSaveSuccess(null);
                                setProfileSaveWarning(null);
                              }}
                              className="min-h-[44px] w-full sm:min-h-[36px] sm:w-auto"
                            >
                              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{isEditingProfile ? "Tutup Editor" : "Edit Profil"}</span>
                            </Button>
                          ) : null}
                        </div>
                      </div>

                      {profileSaveSuccess ? (
                        <div className="mt-4 flex items-start gap-2 rounded-xl border border-match-border bg-match-soft p-3 text-xs font-medium text-match">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>{profileSaveSuccess}</span>
                        </div>
                      ) : null}

                      {profileSaveWarning ? (
                        <div
                          role="status"
                          className="mt-4 flex items-start gap-2 rounded-xl border border-accent-gap-border bg-accent-gap-soft p-3 text-xs font-medium text-accent-gap"
                        >
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>{profileSaveWarning}</span>
                        </div>
                      ) : null}

                      {extractTab === "pdf" && activeRemotePdfSource ? (
                        <PdfDocumentPreview
                          source={activeRemotePdfSource}
                          variant="panel"
                          openTabUrl={
                            cv.hasStoredFile !== false
                              ? `/api/cv/${encodeURIComponent(cv.id)}/file`
                              : null
                          }
                          downloadUrl={
                            cv.hasStoredFile !== false
                              ? `/api/cv/${encodeURIComponent(cv.id)}/file?download=1`
                              : null
                          }
                          onExpand={() => setPdfModalMode("active")}
                          onSwitchToRawText={() => setExtractTab("raw")}
                          className="mt-4"
                        />
                      ) : extractTab === "raw" ? (
                        <div className="mt-4">
                          <div className="mb-2 flex items-center justify-between text-xs text-ink-secondary">
                            <span>Hasil konversi teks PDF</span>
                            <span>
                              <span className="tnum-strict font-semibold text-ink">
                                {cv.rawText.length}
                              </span>{" "}
                              karakter
                            </span>
                          </div>
                          <div className="max-h-[380px] overflow-y-auto rounded-xl border border-hairline bg-canvas p-4">
                            <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-ink-secondary">
                              {cv.rawText || "Teks mentah tidak tersedia."}
                            </pre>
                          </div>
                        </div>
                      ) : isEditingProfile ? (
                        <form onSubmit={handleSaveProfileEdit} className="mt-4 space-y-4">
                          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                            <div>
                              <label
                                htmlFor="edit-full-name"
                                className="block text-xs font-bold text-ink"
                              >
                                Nama Lengkap (Opsional)
                              </label>
                              <input
                                id="edit-full-name"
                                type="text"
                                maxLength={160}
                                value={editFullName}
                                onChange={(e) => setEditFullName(e.target.value)}
                                placeholder="Contoh: Nadia Larasati"
                                className="mt-1 h-11 min-h-[44px] w-full rounded-xl border border-input-border bg-surface px-3 text-sm text-ink focus:border-crimson focus:outline-none sm:h-10 sm:min-h-[40px]"
                              />
                            </div>

                            <div>
                              <label
                                htmlFor="edit-location"
                                className="block text-xs font-bold text-ink"
                              >
                                Lokasi / Kota (Opsional)
                              </label>
                              <input
                                id="edit-location"
                                type="text"
                                maxLength={160}
                                value={editLocation}
                                onChange={(e) => setEditLocation(e.target.value)}
                                placeholder="Contoh: Jakarta Selatan"
                                className="mt-1 h-11 min-h-[44px] w-full rounded-xl border border-input-border bg-surface px-3 text-sm text-ink focus:border-crimson focus:outline-none sm:h-10 sm:min-h-[40px]"
                              />
                            </div>

                            <div>
                              <label
                                htmlFor="edit-yoe"
                                className="block text-xs font-bold text-ink"
                              >
                                Pengalaman Kerja (Tahun)
                              </label>
                              <input
                                id="edit-yoe"
                                type="text"
                                inputMode="decimal"
                                value={editYearsExp}
                                onChange={(e) => setEditYearsExp(e.target.value)}
                                placeholder="Contoh: 1.5"
                                className="mt-1 h-11 min-h-[44px] w-full rounded-xl border border-input-border bg-surface px-3 text-sm text-ink focus:border-crimson focus:outline-none sm:h-10 sm:min-h-[40px]"
                              />
                            </div>

                            <div>
                              <label
                                htmlFor="edit-target-role"
                                className="block text-xs font-bold text-ink"
                              >
                                Target Pekerjaan
                              </label>
                              <input
                                id="edit-target-role"
                                type="text"
                                maxLength={120}
                                value={editTargetRole}
                                onChange={(e) => setEditTargetRole(e.target.value)}
                                placeholder="Kosongkan untuk deteksi otomatis"
                                className="mt-1 h-11 min-h-[44px] w-full rounded-xl border border-input-border bg-surface px-3 text-sm text-ink focus:border-crimson focus:outline-none sm:h-10 sm:min-h-[40px]"
                              />
                            </div>
                          </div>

                          <div>
                            <label
                              htmlFor="edit-skills"
                              className="block text-xs font-bold text-ink"
                            >
                              Daftar Skill (pisahkan dengan koma)
                            </label>
                            <textarea
                              id="edit-skills"
                              rows={3}
                              value={editSkillsText}
                              onChange={(e) => setEditSkillsText(e.target.value)}
                              placeholder="Contoh: TypeScript, React, PostgreSQL, Figma"
                              className="mt-1 w-full rounded-xl border border-input-border bg-surface p-3 text-sm text-ink focus:border-crimson focus:outline-none"
                            />
                          </div>

                          {profileSaveError ? (
                            <div
                              role="alert"
                              className="rounded-xl border border-danger-border bg-danger-soft p-3 text-xs font-medium text-danger"
                            >
                              {profileSaveError}
                            </div>
                          ) : null}

                          <div className="flex flex-wrap items-center gap-2.5">
                            <Button
                              type="submit"
                              variant="primary"
                              size="md"
                              disabled={isSavingProfile}
                              className="min-h-[44px] sm:min-h-[40px]"
                            >
                              <span>{isSavingProfile ? "Menyimpan..." : "Simpan Perubahan"}</span>
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              size="md"
                              disabled={isSavingProfile}
                              onClick={() => setIsEditingProfile(false)}
                              className="min-h-[44px] sm:min-h-[40px]"
                            >
                              <span>Batal</span>
                            </Button>
                          </div>
                        </form>
                      ) : (
                        <div className="mt-4 space-y-5">
                          {/* Optional Identity + YoE + Industry */}
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div className="rounded-xl border border-hairline bg-canvas/70 p-3.5">
                              <p className="text-[11px] font-bold uppercase tracking-wide text-ink-muted">
                                Identitas Opsional
                              </p>
                              <p className="mt-1 text-sm font-extrabold text-ink">
                                {cv.parsedProfile.identity?.full_name?.trim() ||
                                  "Tidak dicantumkan"}
                              </p>
                              <div className="mt-1.5 space-y-1 text-xs text-ink-secondary">
                                {cv.parsedProfile.identity?.email ? (
                                  <p className="flex items-center gap-1.5 truncate">
                                    <Mail
                                      className="h-3.5 w-3.5 shrink-0 text-ink-muted"
                                      aria-hidden="true"
                                    />
                                    <span className="truncate">
                                      {cv.parsedProfile.identity.email}
                                    </span>
                                  </p>
                                ) : null}
                                {cv.parsedProfile.identity?.phone ? (
                                  <p className="flex items-center gap-1.5">
                                    <Phone
                                      className="h-3.5 w-3.5 shrink-0 text-ink-muted"
                                      aria-hidden="true"
                                    />
                                    <span>{cv.parsedProfile.identity.phone}</span>
                                  </p>
                                ) : null}
                                <p className="flex items-center gap-1.5">
                                  <MapPin
                                    className="h-3.5 w-3.5 shrink-0 text-ink-muted"
                                    aria-hidden="true"
                                  />
                                  <span>
                                    {cv.parsedProfile.identity?.location?.trim() ||
                                      "Lokasi belum diisi"}
                                  </span>
                                </p>
                              </div>
                            </div>

                            <div className="rounded-xl border border-hairline bg-canvas/70 p-3.5">
                              <p className="text-[11px] font-bold uppercase tracking-wide text-ink-muted">
                                Ringkasan Karier
                              </p>
                              <div className="mt-1.5 space-y-1.5 text-xs text-ink-secondary">
                                <p className="flex items-center gap-2">
                                  <Briefcase
                                    className="h-3.5 w-3.5 shrink-0 text-crimson"
                                    aria-hidden="true"
                                  />
                                  <span>
                                    Pengalaman:{" "}
                                    {typeof cv.parsedProfile.years_of_experience === "number" ? (
                                      <strong className="text-ink">
                                        <span className="tnum-strict">
                                          {cv.parsedProfile.years_of_experience}
                                        </span>{" "}
                                        tahun
                                      </strong>
                                    ) : (
                                      <span className="text-ink-muted">Belum terdeteksi</span>
                                    )}
                                  </span>
                                </p>
                                <p className="flex items-center gap-2">
                                  <Compass
                                    className="h-3.5 w-3.5 shrink-0 text-crimson"
                                    aria-hidden="true"
                                  />
                                  <span>
                                    Industri:{" "}
                                    <strong className="text-ink">
                                      {cv.parsedProfile.primary_industry?.trim() ||
                                        "Umum / Lintas Bidang"}
                                    </strong>
                                  </span>
                                </p>
                                <p className="flex items-center gap-2">
                                  <Layers
                                    className="h-3.5 w-3.5 shrink-0 text-crimson"
                                    aria-hidden="true"
                                  />
                                  <span>
                                    Target:{" "}
                                    <strong className="text-ink">
                                      {cv.targetRole ?? "Otomatis"}
                                    </strong>
                                  </span>
                                </p>
                              </div>
                            </div>
                          </div>

                          {/* Skills */}
                          <div>
                            <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                              Skill Terekstrak (
                              <span className="tnum-strict">{cv.parsedProfile.skills.length}</span>)
                            </p>
                            {cv.parsedProfile.skills.length > 0 ? (
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {cv.parsedProfile.skills.map((skill) => (
                                  <Chip key={skill} variant="crimson">
                                    {skill}
                                  </Chip>
                                ))}
                              </div>
                            ) : (
                              <p className="mt-1.5 text-xs text-ink-secondary">
                                Belum ada skill spesifik terdeteksi. Klik Edit Profil untuk
                                menambahkan.
                              </p>
                            )}
                          </div>

                          {/* Work Experiences */}
                          <div>
                            <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                              Pengalaman Kerja &amp; Proyek
                            </p>
                            {(cv.parsedProfile.work_experiences?.length ?? 0) > 0 ? (
                              <div className="mt-2 space-y-2.5">
                                {cv.parsedProfile.work_experiences?.map((exp) => (
                                  <div
                                    key={`${exp.company ?? "exp"}-${exp.role ?? "role"}-${exp.start_date ?? "start"}-${exp.end_date ?? "end"}`}
                                    className="rounded-xl border border-hairline bg-canvas/70 p-3.5"
                                  >
                                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                                      <p className="text-sm font-bold text-ink">
                                        {exp.role || "Peran / Proyek"}
                                        {exp.company ? ` · ${exp.company}` : ""}
                                      </p>
                                      {exp.start_date || exp.end_date ? (
                                        <span className="text-xs font-medium text-ink-muted">
                                          {[exp.start_date, exp.end_date]
                                            .filter(Boolean)
                                            .join(" – ")}
                                        </span>
                                      ) : null}
                                    </div>
                                    {exp.description ? (
                                      <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                                        {exp.description}
                                      </p>
                                    ) : null}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="mt-1.5 text-xs text-ink-secondary">
                                Belum ada pengalaman kerja terstruktur yang terdeteksi dari PDF.
                              </p>
                            )}
                          </div>

                          {/* Educations */}
                          <div>
                            <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                              Pendidikan
                            </p>
                            {(cv.parsedProfile.educations?.length ?? 0) > 0 ? (
                              <div className="mt-2 space-y-2">
                                {cv.parsedProfile.educations?.map((edu) => (
                                  <div
                                    key={`${edu.institution ?? "edu"}-${edu.degree_major ?? "deg"}-${edu.start_year ?? "start"}-${edu.end_year ?? "end"}`}
                                    className="rounded-xl border border-hairline bg-canvas/70 p-3.5"
                                  >
                                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                                      <p className="text-sm font-bold text-ink">
                                        {edu.institution || "Institusi Pendidikan"}
                                      </p>
                                      {edu.start_year || edu.end_year ? (
                                        <span className="text-xs font-medium text-ink-muted">
                                          {[edu.start_year, edu.end_year]
                                            .filter(Boolean)
                                            .join(" – ")}
                                        </span>
                                      ) : null}
                                    </div>
                                    {edu.degree_major ? (
                                      <p className="mt-0.5 text-xs font-medium text-ink-secondary">
                                        {edu.degree_major}
                                      </p>
                                    ) : null}
                                    {edu.achievements ? (
                                      <p className="mt-1 text-xs text-ink-muted">
                                        {edu.achievements}
                                      </p>
                                    ) : null}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="mt-1.5 text-xs text-ink-secondary">
                                Belum ada riwayat pendidikan terstruktur yang terdeteksi.
                              </p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : null}

                  {/* TAB 4: Loker Cocok */}
                  {resultTab === "jobs" ? (
                    <div role="tabpanel" aria-label="Rekomendasi Loker Cocok">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <h2 className="text-base font-extrabold text-ink">
                            Rekomendasi Loker Cocok
                          </h2>
                          <p className="mt-0.5 text-xs text-ink-secondary">
                            Pembobotan skor: <span className="tnum-strict font-semibold">45</span>%
                            Semantik · <span className="tnum-strict font-semibold">35</span>% Skill
                            · <span className="tnum-strict font-semibold">20</span>% Profil &amp;
                            Level.
                          </p>
                        </div>

                        <Button
                          variant="soft"
                          size="sm"
                          disabled={isLoadingMatches || isRefreshingMatches}
                          onClick={() => void fetchMatches(true)}
                          className="min-h-[44px] shrink-0 sm:min-h-[38px]"
                        >
                          <RefreshCw
                            className={cn(
                              "h-3.5 w-3.5",
                              isRefreshingMatches ? "motion-safe:animate-spin" : "",
                            )}
                            aria-hidden="true"
                          />
                          <span>{isRefreshingMatches ? "Menyegarkan..." : "Segarkan Skor"}</span>
                        </Button>
                      </div>

                      {isLoadingMatches ? (
                        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                          <JobCardSkeleton />
                          <JobCardSkeleton />
                          <JobCardSkeleton />
                          <JobCardSkeleton />
                        </div>
                      ) : matchesError ? (
                        <div
                          role="alert"
                          className="mt-4 rounded-xl border border-danger-border bg-danger-soft p-4"
                        >
                          <p className="text-sm font-semibold text-danger">{matchesError}</p>
                          <div className="mt-3">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => void fetchMatches(true)}
                              className="min-h-[44px] sm:min-h-[36px]"
                            >
                              <span>Coba Lagi</span>
                            </Button>
                          </div>
                        </div>
                      ) : matches.length === 0 ? (
                        <div className="mt-4 rounded-xl border border-hairline bg-canvas/70 p-6 text-center">
                          <p className="text-sm font-bold text-ink">
                            Belum ada rekomendasi loker yang tersimpan
                          </p>
                          <p className="mt-1 text-xs text-ink-secondary">
                            Tekan tombol Segarkan Skor untuk mencocokkan CV aktif dengan lowongan
                            terbaru di katalog.
                          </p>
                          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => void fetchMatches(true)}
                              className="min-h-[44px] sm:min-h-[36px]"
                            >
                              <span>Hitung Kecocokan Sekarang</span>
                            </Button>
                            <Link
                              href="/jobs"
                              className={buttonVariants({
                                variant: "secondary",
                                size: "sm",
                                className: "min-h-[44px] sm:min-h-[36px]",
                              })}
                            >
                              <span>Jelajahi Katalog</span>
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Link>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                          {matches.map((job) => (
                            <div key={job.id} className="flex flex-col">
                              <MonogramJobCard
                                job={job}
                                canBookmark
                                savedApplication={savedJobMap[job.id] ?? null}
                                preferredSalaryMin={preferredSalaryMin}
                                onSavedChange={(jobId, next) => {
                                  setSavedJobMap((prev) => {
                                    const copy = { ...prev };
                                    if (next) {
                                      copy[jobId] = next;
                                    } else {
                                      delete copy[jobId];
                                    }
                                    return copy;
                                  });
                                }}
                                className="flex-1 rounded-b-none border-b-0"
                              />
                              <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-[14px] border border-border bg-canvas px-4 py-2 text-[11px] text-ink-secondary">
                                <span className="font-bold text-crimson">
                                  Rincian Skor (<span className="tnum-strict">45</span>/
                                  <span className="tnum-strict">35</span>/
                                  <span className="tnum-strict">20</span>)
                                </span>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span>
                                    Semantik{" "}
                                    <strong className="tnum-strict text-ink">
                                      {Math.round(job.vectorScore)}
                                    </strong>
                                    %
                                  </span>
                                  <span>·</span>
                                  <span>
                                    Skill{" "}
                                    <strong className="tnum-strict text-ink">
                                      {Math.round(job.skillScore)}
                                    </strong>
                                    %
                                  </span>
                                  <span>·</span>
                                  <span>
                                    Profil{" "}
                                    <strong className="tnum-strict text-ink">
                                      {Math.round(job.fitScore)}
                                    </strong>
                                    %
                                  </span>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              </section>
            </>
          ) : null}
        </div>
      </div>

      <CreditConfirmDialog
        open={confirmNewOpen}
        title="Konfirmasi AI CV Review"
        description={`File CV "${selectedFile?.name ?? "CV.pdf"}" akan diekstrak, dievaluasi 4 bagian oleh AI, dan langsung dicocokkan ke katalog lowongan aktif.`}
        costCredits={liveCvReviewCost}
        currentBalance={creditBalance}
        isSubmitting={isAnalyzing}
        confirmLabel={`Mulai Analisis (-${liveCvReviewCost} Kredit)`}
        onClose={() => {
          if (!isAnalyzing) {
            setConfirmNewOpen(false);
          }
        }}
        onConfirm={() => {
          if (selectedFile) {
            void executeAnalyzeCv(selectedFile, targetRoleInput.trim(), false);
          }
        }}
      />

      {duplicateDialogState ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cv-duplicate-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/55 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-md rounded-[22px] border border-border bg-surface p-5 shadow-proof tablet:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-crimson-soft text-crimson">
                  <FileText className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 id="cv-duplicate-modal-title" className="text-base font-extrabold text-ink">
                    File PDF Ini Pernah Kamu Analisis
                  </h2>
                  <p className="text-xs font-semibold text-crimson">
                    Hemat kredit dengan memuat hasil yang sudah tersimpan
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={isActivatingExisting || isAnalyzing}
                onClick={() => setDuplicateDialogState(null)}
                aria-label="Tutup dialog CV duplikat"
                className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-canvas hover:text-ink sm:h-10 sm:w-10"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-hairline bg-canvas p-3.5 text-xs text-ink-secondary">
              <p className="font-bold text-ink">
                {duplicateDialogState.existingCv.fileName ?? duplicateDialogState.file.name}
              </p>
              <p className="mt-1">
                Skor tersimpan:{" "}
                <strong className="tnum-strict text-crimson">
                  {Math.round(duplicateDialogState.existingCv.overallScore)}/100
                </strong>
                {duplicateDialogState.existingCv.targetRole
                  ? ` · Target: ${duplicateDialogState.existingCv.targetRole}`
                  : ""}
              </p>
              {!duplicateDialogState.sameTargetRole ? (
                <p className="mt-1.5 text-[11px] text-accent-gap">
                  Target pekerjaan yang kamu ketik saat ini berbeda. Kamu tetap bisa membuka hasil
                  lama secara gratis, atau menjalankan analisis ulang untuk target baru (-
                  <span className="tnum-strict">{liveCvReviewCost}</span> kredit).
                </p>
              ) : null}
            </div>

            <div className="mt-5 space-y-2.5">
              <Button
                type="button"
                variant="primary"
                size="md"
                disabled={isActivatingExisting || isAnalyzing}
                onClick={() => void executeActivateExisting(duplicateDialogState.existingCv.id)}
                className="min-h-[44px] w-full"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isActivatingExisting
                    ? "Memuat Hasil Lama..."
                    : "Lihat Hasil Lama (Gratis · 0 Kredit)"}
                </span>
              </Button>

              <Button
                type="button"
                variant="secondary"
                size="md"
                disabled={
                  isActivatingExisting ||
                  isAnalyzing ||
                  Boolean(liveAiDisabledMessage) ||
                  (typeof creditBalance === "number" && creditBalance < liveCvReviewCost)
                }
                onClick={() =>
                  void executeAnalyzeCv(
                    duplicateDialogState.file,
                    duplicateDialogState.targetRole,
                    true,
                  )
                }
                className="min-h-[44px] w-full"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Analisis Ulang Sekarang (-{liveCvReviewCost} Kredit)</span>
              </Button>

              {typeof creditBalance === "number" && creditBalance < liveCvReviewCost ? (
                <p className="text-center text-[11px] text-accent-gap">
                  Saldo kreditmu (<span className="tnum-strict">{creditBalance}</span>) belum cukup
                  untuk analisis ulang berbayar.{" "}
                  <Link
                    href="/credits#misi"
                    className="inline-flex min-h-[44px] items-center font-semibold underline sm:min-h-0"
                  >
                    Klaim misi / Top up
                  </Link>
                </p>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      <PdfReaderModal
        open={pdfModalMode !== null}
        title={
          pdfModalMode === "selected"
            ? (selectedFile?.name ?? "Pratinjau CV PDF")
            : (cv?.fileName ?? "Profil_CV.pdf")
        }
        subtitle={
          pdfModalMode === "selected"
            ? "Pratinjau file PDF sebelum analisis AI"
            : "Dokumen PDF CV aktif tersimpan"
        }
        source={modalSource}
        openTabUrl={
          pdfModalMode === "active" && cv && cv.hasStoredFile !== false
            ? `/api/cv/${encodeURIComponent(cv.id)}/file`
            : null
        }
        downloadUrl={
          pdfModalMode === "active" && cv && cv.hasStoredFile !== false
            ? `/api/cv/${encodeURIComponent(cv.id)}/file?download=1`
            : null
        }
        onClose={() => setPdfModalMode(null)}
      />
    </div>
  );
}
