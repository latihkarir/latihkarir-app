"use client";

import {
  buildInitialBuilderDoc,
  type CvBuilderLintReport,
  lintCvBuilderDocument,
  MAX_BUILDER_INPUT_CHARS,
  stripLeadingFirstPersonPronouns,
} from "@lamarin/ai/cv-builder-client";
import type {
  CvBuilderBulletItem,
  CvBuilderCertificationEntry,
  CvBuilderDocument,
  CvBuilderEducationEntry,
  CvBuilderExperienceEntry,
  CvBuilderProjectEntry,
  CvBuilderSectionKey,
  CvBuilderTemplateKey,
  CvProfileClientDto,
} from "@lamarin/db";
import { CREDIT_COSTS } from "@lamarin/db/credits";
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  FileCheck2,
  FolderGit2,
  GraduationCap,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  User,
  Wand2,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { type KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CreditConfirmDialog } from "@/components/credits/CreditConfirmDialog";
import { CvBuilderAtsPreview } from "@/components/cv/CvBuilderAtsPreview";
import { CvStudioHeroBar, type CvStudioStepItem } from "@/components/cv/CvStudioHeroBar";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button, buttonVariants } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { SmartScrollRail } from "@/components/ui/SmartScrollRail";
import { CREDITS_UPDATED_EVENT, dispatchCreditsUpdated } from "@/lib/credits/client";
import { generateAndDownloadBuilderPdf } from "@/lib/cv/builder-fonts";

export interface ActiveSourceCvSummary {
  id: string;
  label: string;
  sourceType: string;
  targetRole: string | null;
}

export interface CvBuilderWorkspaceProps {
  initialBuilderDoc: CvBuilderDocument;
  initialActiveBuilderCv: CvProfileClientDto | null;
  activeSourceCvSummary: ActiveSourceCvSummary | null;
  freshPrefillFromActiveCvDoc: CvBuilderDocument | null;
  userEmail: string;
  initialCreditBalance: number | null;
  cvBuilderCost?: number;
  aiDisabledMessage?: string | null;
  preferredRoles?: readonly string[];
  preferFromActiveCvQuery?: boolean;
}

interface BuilderGenerateResponse {
  data?: {
    cv: CvProfileClientDto;
    builderDoc: CvBuilderDocument;
    lintReport: CvBuilderLintReport;
    creditsCharged?: number;
    creditBalance?: number;
    resolvedTargetRole?: string;
    flaggedNeedsReviewCount?: number;
    suggestedSkillsCount?: number;
    referralRewarded?: boolean;
    referralBonusCredits?: number;
  };
  error?: {
    code?: string;
    message?: string;
    details?: {
      refunded?: boolean;
      creditBalance?: number;
    };
  };
}

interface BuilderSaveOrPatchResponse {
  data?: {
    cv: CvProfileClientDto;
    builderDoc: CvBuilderDocument;
    lintReport: CvBuilderLintReport;
  };
  meta?: {
    reembedAttempted?: boolean;
    embeddingUpdated?: boolean;
    embeddingWarning?: string;
  };
  error?: {
    message?: string;
  };
}

const TEMPLATE_OPTIONS: ReadonlyArray<{
  key: CvBuilderTemplateKey;
  title: string;
  hint: string;
}> = [
  {
    key: "classic-ats",
    title: "Klasik ATS",
    hint: "Judul tengah formal · Cocok semua industri & korporat",
  },
  {
    key: "fresh-grad-project",
    title: "Fresh Grad Proyek",
    hint: "Pendidikan & proyek menonjol · Ideal mahasiswa/lulusan baru",
  },
  {
    key: "modern-minimal",
    title: "Minimalis Modern",
    hint: "Aksen crimson halus · Bersih untuk startup & digital",
  },
];

const QUICK_ROLES = [
  "Backend Engineer",
  "Frontend Developer",
  "Data Analyst",
  "UI/UX Designer",
  "Product Management",
  "Digital Marketing",
] as const;

const PLACEHOLDER_REGEX = /\[(?:isi\s+angka[^\]]*|fill\s+in\s+metric[^\]]*|X%)\]/i;

function computeClientCharTotal(doc: CvBuilderDocument): number {
  let total =
    doc.identity.fullName.length +
    doc.identity.email.length +
    doc.identity.phone.length +
    doc.identity.city.length +
    (doc.targetRole?.length ?? 0) +
    doc.summary.text.length;
  for (const exp of doc.experiences) {
    total += exp.company.length + exp.role.length + exp.rawNotes.length;
    total += exp.bullets.map((b) => b.text).join("").length;
  }
  for (const proj of doc.projects) {
    total += proj.name.length + proj.rawNotes.length;
    total += proj.bullets.map((b) => b.text).join("").length;
  }
  for (const edu of doc.educations) {
    total += edu.institution.length + edu.degreeMajor.length + (edu.achievements?.length ?? 0);
  }
  total +=
    doc.skills.technical.join(" ").length +
    doc.skills.tools.join(" ").length +
    doc.skills.softOrDomain.join(" ").length;
  return total;
}

function makeLocalDraftStorageKey(email: string): string {
  return `lamarin_cv_builder_draft_v1_${email.trim().toLowerCase() || "user"}`;
}

function makeRandomId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
}

export function CvBuilderWorkspace({
  initialBuilderDoc,
  initialActiveBuilderCv,
  activeSourceCvSummary,
  freshPrefillFromActiveCvDoc,
  userEmail,
  initialCreditBalance,
  cvBuilderCost = CREDIT_COSTS.CV_BUILDER,
  aiDisabledMessage = null,
  preferredRoles = [],
  preferFromActiveCvQuery = false,
}: CvBuilderWorkspaceProps) {
  const [doc, setDoc] = useState<CvBuilderDocument>(initialBuilderDoc);
  const [savedCv, setSavedCv] = useState<CvProfileClientDto | null>(initialActiveBuilderCv);
  const [creditBalance, setCreditBalance] = useState<number | null>(initialCreditBalance);
  const [activeStep, setActiveStep] = useState<
    "template" | "identity" | "experience" | "education" | "skills" | "extras"
  >("template");
  const [previewSheetOpen, setPreviewSheetOpen] = useState(false);
  // Local draft restore state
  const storageKey = useMemo(() => makeLocalDraftStorageKey(userEmail), [userEmail]);
  const [pendingRestorableDraft, setPendingRestorableDraft] = useState<CvBuilderDocument | null>(
    null,
  );
  const [localSavedLabel, setLocalSavedLabel] = useState<string | null>(null);
  const [hasUnsavedServerChanges, setHasUnsavedServerChanges] = useState<boolean>(false);

  // Progressive disclosure toggles (Anti-fatigue Level 2)
  const [showSocialLinks, setShowSocialLinks] = useState<boolean>(
    Boolean(
      initialBuilderDoc.identity.linkedinUrl?.trim() ||
        initialBuilderDoc.identity.portfolioUrl?.trim(),
    ),
  );
  const [showSummaryEditor, setShowSummaryEditor] = useState<boolean>(
    Boolean(initialBuilderDoc.summary.text.trim() || initialBuilderDoc.lastAiGeneratedAt),
  );
  const [showProjectsSection, setShowProjectsSection] = useState<boolean>(
    initialBuilderDoc.projects.length > 0,
  );
  const [showCertificationsSection, setShowCertificationsSection] = useState<boolean>(
    initialBuilderDoc.certifications.length > 0,
  );
  const [expandedToolsExpIds, setExpandedToolsExpIds] = useState<Record<string, boolean>>({});
  const [expandedGpaEduIds, setExpandedGpaEduIds] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const edu of initialBuilderDoc.educations) {
      if (edu.gpa?.trim() || edu.achievements?.trim()) {
        initial[edu.id] = true;
      }
    }
    return initial;
  });

  // Tag input states
  const [skillInput, setSkillInput] = useState("");
  const [toolInput, setToolInput] = useState("");
  const [languageInput, setLanguageInput] = useState("");
  const [expToolInputs, setExpToolInputs] = useState<Record<string, string>>({});

  // Action states
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [isSavingManual, setIsSavingManual] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [actionWarning, setActionWarning] = useState<string | null>(null);

  const firstUnverifiedRef = useRef<HTMLDivElement | null>(null);

  const quickRoles = useMemo(() => {
    const merged: string[] = [];
    const seen = new Set<string>();
    for (const role of [...preferredRoles, ...QUICK_ROLES]) {
      const clean = role.trim();
      const lower = clean.toLowerCase();
      if (clean && !seen.has(lower)) {
        seen.add(lower);
        merged.push(clean);
      }
    }
    return merged.slice(0, 7);
  }, [preferredRoles]);

  const lintReport = useMemo(() => lintCvBuilderDocument(doc), [doc]);
  const totalInputChars = useMemo(() => computeClientCharTotal(doc), [doc]);
  const isEducationFirst = useMemo(() => {
    const eduIdx = doc.sectionOrder.indexOf("education");
    const expIdx = doc.sectionOrder.indexOf("experience");
    return eduIdx >= 0 && expIdx >= 0 && eduIdx < expIdx;
  }, [doc.sectionOrder]);

  useEffect(() => {
    function handleCreditsUpdated(event: Event) {
      const detail = (event as CustomEvent<{ balance?: number }>).detail;
      if (typeof detail?.balance === "number" && Number.isFinite(detail.balance)) {
        setCreditBalance(detail.balance);
      }
    }
    window.addEventListener(CREDITS_UPDATED_EVENT, handleCreditsUpdated);
    return () => window.removeEventListener(CREDITS_UPDATED_EVENT, handleCreditsUpdated);
  }, []);

  // Check localStorage on mount for unsaved local draft
  useEffect(() => {
    if (preferFromActiveCvQuery) {
      return;
    }
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (!raw) {
        return;
      }
      const parsed = JSON.parse(raw) as { savedAt?: string; document?: CvBuilderDocument };
      if (parsed.document?.version !== 1) {
        return;
      }
      if (JSON.stringify(parsed.document) !== JSON.stringify(initialBuilderDoc)) {
        setPendingRestorableDraft(parsed.document);
      }
    } catch {
      // Ignore corrupt storage
    }
  }, [initialBuilderDoc, preferFromActiveCvQuery, storageKey]);

  // Debounced autosave to localStorage
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(
          storageKey,
          JSON.stringify({
            savedAt: new Date().toISOString(),
            document: doc,
          }),
        );
        setLocalSavedLabel("Tersimpan lokal di perangkat");
      } catch {
        // Ignore quota errors
      }
    }, 450);

    return () => window.clearTimeout(timer);
  }, [doc, storageKey]);

  const updateDoc = useCallback((updater: (prev: CvBuilderDocument) => CvBuilderDocument) => {
    setDoc((prev) => updater(prev));
    setHasUnsavedServerChanges(true);
    setActionError(null);
  }, []);

  const handleToggleEducationFirst = (preferEduFirst: boolean) => {
    updateDoc((prev) => {
      const filtered = prev.sectionOrder.filter((s) => s !== "education" && s !== "experience");
      const summaryIndex = filtered.indexOf("summary");
      const insertAt = summaryIndex >= 0 ? summaryIndex + 1 : 0;
      const pair: CvBuilderSectionKey[] = preferEduFirst
        ? ["education", "experience"]
        : ["experience", "education"];
      const nextOrder = [...filtered.slice(0, insertAt), ...pair, ...filtered.slice(insertAt)];
      return {
        ...prev,
        sectionOrder: nextOrder,
      };
    });
  };

  const handleApplyFix = (
    fixAction: NonNullable<CvBuilderLintReport["checks"][number]["fixAction"]>,
  ) => {
    if (fixAction === "enable_compact") {
      updateDoc((prev) => ({ ...prev, density: "compact" }));
      setActionNotice("Mode Kompak diaktifkan agar CV lebih hemat ruang ke 1 halaman.");
      return;
    }
    if (fixAction === "remove_pronouns") {
      updateDoc((prev) => ({
        ...prev,
        summary: {
          ...prev.summary,
          text: stripLeadingFirstPersonPronouns(prev.summary.text),
        },
        experiences: prev.experiences.map((exp) => ({
          ...exp,
          bullets: exp.bullets.map((b) => ({
            ...b,
            text: stripLeadingFirstPersonPronouns(b.text),
          })),
        })),
        projects: prev.projects.map((proj) => ({
          ...proj,
          bullets: proj.bullets.map((b) => ({
            ...b,
            text: stripLeadingFirstPersonPronouns(b.text),
          })),
        })),
      }));
      setActionNotice("Kata ganti 'Saya/Kami/I' di awal poin berhasil dirapikan.");
      return;
    }
    if (fixAction === "verify_metrics") {
      setPreviewSheetOpen(false);
      setActiveStep("experience");
      window.setTimeout(() => {
        firstUnverifiedRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 80);
      return;
    }
    if (fixAction === "add_target_role") {
      setPreviewSheetOpen(false);
      setActiveStep("template");
      window.setTimeout(() => {
        document.getElementById("builder-target-role")?.focus();
      }, 80);
    }
  };

  const handleResetToActiveSource = () => {
    if (!freshPrefillFromActiveCvDoc) {
      return;
    }
    setDoc(freshPrefillFromActiveCvDoc);
    setHasUnsavedServerChanges(true);
    setPendingRestorableDraft(null);
    setShowProjectsSection(freshPrefillFromActiveCvDoc.projects.length > 0);
    setShowCertificationsSection(freshPrefillFromActiveCvDoc.certifications.length > 0);
    setShowSummaryEditor(Boolean(freshPrefillFromActiveCvDoc.summary.text.trim()));
    setActionNotice("Data dari CV aktif berhasil dimuat ulang ke editor.");
    setActionError(null);
  };

  const handleResetBlank = () => {
    const cleanBlank = buildInitialBuilderDoc({
      profileDefaults: {
        fullName: doc.identity.fullName,
        email: doc.identity.email,
        preferredCity: doc.identity.city,
        preferredRole: null,
      },
    });
    setDoc(cleanBlank);
    setSavedCv(null);
    setHasUnsavedServerChanges(false);
    setPendingRestorableDraft(null);
    setShowProjectsSection(false);
    setShowCertificationsSection(false);
    setShowSummaryEditor(false);
    setActionNotice("Editor direset ke draf baru dengan identitas utamamu.");
    setActionError(null);
  };

  const validateBeforeSubmit = (): boolean => {
    if (doc.identity.fullName.trim().length < 2) {
      setActionError("Isi Nama Lengkap terlebih dahulu pada bagian Identitas.");
      setPreviewSheetOpen(false);
      setActiveStep("identity");
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(doc.identity.email.trim())) {
      setActionError("Pastikan alamat Email Aktif valid.");
      setPreviewSheetOpen(false);
      setActiveStep("identity");
      return false;
    }
    if (totalInputChars > MAX_BUILDER_INPUT_CHARS) {
      setActionError(
        `Total panjang teks (${totalInputChars.toLocaleString("id-ID")} karakter) melebihi batas aman ${MAX_BUILDER_INPUT_CHARS.toLocaleString("id-ID")} karakter.`,
      );
      return false;
    }
    const hasContent =
      doc.experiences.some(
        (e) =>
          e.role.trim() ||
          e.company.trim() ||
          e.rawNotes.trim() ||
          e.bullets.some((b) => b.text.trim()),
      ) ||
      doc.projects.some(
        (p) => p.name.trim() || p.rawNotes.trim() || p.bullets.some((b) => b.text.trim()),
      ) ||
      doc.educations.some((edu) => edu.institution.trim() || edu.degreeMajor.trim()) ||
      doc.skills.technical.length > 0 ||
      doc.skills.tools.length > 0;
    if (!hasContent) {
      setActionError(
        "Isi minimal satu pengalaman, proyek, pendidikan, atau keahlian sebelum melanjutkan.",
      );
      setPreviewSheetOpen(false);
      setActiveStep("experience");
      return false;
    }
    return true;
  };

  const handleOpenGenerateConfirm = () => {
    setActionError(null);
    setActionNotice(null);
    if (!validateBeforeSubmit()) {
      return;
    }
    setConfirmOpen(true);
  };

  const executeAiGenerate = async () => {
    setIsGeneratingAi(true);
    setActionError(null);
    setActionNotice(null);
    setActionWarning(null);

    try {
      const clientRequestId =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : makeRandomId("req");

      const response = await fetch("/api/cv/builder/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          clientRequestId,
          document: doc,
        }),
      });

      const payload = (await response.json()) as BuilderGenerateResponse;

      if (!response.ok || !payload.data) {
        if (typeof payload.error?.details?.creditBalance === "number") {
          setCreditBalance(payload.error.details.creditBalance);
          dispatchCreditsUpdated(payload.error.details.creditBalance);
        }
        setActionError(payload.error?.message ?? "Gagal menyusun CV dengan AI. Silakan coba lagi.");
        return;
      }

      const nextDoc = payload.data.builderDoc;
      setDoc(nextDoc);
      setSavedCv(payload.data.cv);
      setHasUnsavedServerChanges(false);
      setShowSummaryEditor(true);
      setShowProjectsSection(nextDoc.projects.length > 0);
      setShowCertificationsSection(nextDoc.certifications.length > 0);

      if (typeof payload.data.creditBalance === "number") {
        setCreditBalance(payload.data.creditBalance);
        dispatchCreditsUpdated(payload.data.creditBalance);
      }

      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // Ignore
      }

      const verifyNote =
        (payload.data.flaggedNeedsReviewCount ?? 0) > 0
          ? ` Periksa ${payload.data.flaggedNeedsReviewCount} poin bertanda kuning sebelum ekspor PDF.`
          : " Seluruh poin siap ditinjau dan diunduh.";
      const referralNote = payload.data.referralRewarded
        ? ` Bonus referral +${payload.data.referralBonusCredits ?? 0} kredit berhasil masuk!`
        : "";

      setActionNotice(
        `CV ATS selesai disusun & disimpan sebagai profil aktif.${verifyNote}${referralNote}`,
      );
      if (typeof window !== "undefined" && window.innerWidth < 1120) {
        setPreviewSheetOpen(true);
      }
    } catch {
      setActionError(
        "Koneksi terputus saat menghubungi server AI. Periksa jaringanmu lalu coba lagi.",
      );
    } finally {
      setIsGeneratingAi(false);
      setConfirmOpen(false);
    }
  };

  const handleSaveManual = async (): Promise<boolean> => {
    setActionError(null);
    setActionNotice(null);
    setActionWarning(null);
    if (!validateBeforeSubmit()) {
      return false;
    }

    setIsSavingManual(true);
    try {
      const endpoint = savedCv
        ? `/api/cv/builder/${encodeURIComponent(savedCv.id)}`
        : "/api/cv/builder/save";
      const method = savedCv ? "PATCH" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ document: doc }),
      });

      const payload = (await response.json()) as BuilderSaveOrPatchResponse;
      if (!response.ok || !payload.data) {
        setActionError(
          payload.error?.message ?? "Gagal menyimpan perubahan CV. Silakan coba lagi.",
        );
        return false;
      }

      setDoc(payload.data.builderDoc);
      setSavedCv(payload.data.cv);
      setHasUnsavedServerChanges(false);
      if (payload.meta?.embeddingWarning) {
        setActionWarning(payload.meta.embeddingWarning);
      }
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // Ignore
      }
      setActionNotice("Perubahan CV tersimpan ke akun Latih Karir (0 kredit).");
      return true;
    } catch {
      setActionError("Gagal terhubung ke server saat menyimpan CV. Draf lokalmu tetap aman.");
      return false;
    } finally {
      setIsSavingManual(false);
    }
  };

  const handleDownloadPdf = async () => {
    setActionError(null);
    if (doc.identity.fullName.trim().length < 2) {
      setActionError("Isi Nama Lengkap sebelum mengunduh file PDF.");
      return;
    }

    setIsDownloadingPdf(true);
    try {
      const filename = await generateAndDownloadBuilderPdf(doc);
      if (lintReport.unverifiedBulletsCount > 0) {
        setActionWarning(
          `File ${filename} terunduh. Ingat: masih ada ${lintReport.unverifiedBulletsCount} poin bertanda kuning yang perlu dicek.`,
        );
      } else {
        setActionNotice(`File ${filename} berhasil dibuat (format PDF ATS 1-kolom).`);
      }
    } catch (err) {
      setActionError(
        err instanceof Error && err.message
          ? err.message
          : "Gagal membuat file PDF di browser. Silakan coba lagi.",
      );
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  // Array helpers
  const addExperience = () => {
    updateDoc((prev) => ({
      ...prev,
      experiences: [
        ...prev.experiences,
        {
          id: makeRandomId("exp"),
          role: "",
          company: "",
          location: null,
          startDate: "",
          endDate: "",
          isCurrent: false,
          entryType: "work",
          rawNotes: "",
          toolsUsed: [],
          bullets: [],
        },
      ],
    }));
  };

  const updateExperience = (expId: string, patch: Partial<CvBuilderExperienceEntry>) => {
    updateDoc((prev) => ({
      ...prev,
      experiences: prev.experiences.map((exp) => (exp.id === expId ? { ...exp, ...patch } : exp)),
    }));
  };

  const removeExperience = (expId: string) => {
    updateDoc((prev) => ({
      ...prev,
      experiences: prev.experiences.filter((exp) => exp.id !== expId),
    }));
  };

  const addExperienceBullet = (expId: string) => {
    updateDoc((prev) => ({
      ...prev,
      experiences: prev.experiences.map((exp) =>
        exp.id === expId
          ? {
              ...exp,
              bullets: [
                ...exp.bullets,
                {
                  id: makeRandomId(`${exp.id}_b`),
                  text: "",
                  provenance: "user",
                  verifiedByUser: true,
                },
              ],
            }
          : exp,
      ),
    }));
  };

  const updateBulletInExperience = (
    expId: string,
    bulletId: string,
    patch: Partial<CvBuilderBulletItem>,
  ) => {
    updateDoc((prev) => ({
      ...prev,
      experiences: prev.experiences.map((exp) =>
        exp.id === expId
          ? {
              ...exp,
              bullets: exp.bullets.map((b) => (b.id === bulletId ? { ...b, ...patch } : b)),
            }
          : exp,
      ),
    }));
  };

  const removeBulletFromExperience = (expId: string, bulletId: string) => {
    updateDoc((prev) => ({
      ...prev,
      experiences: prev.experiences.map((exp) =>
        exp.id === expId
          ? {
              ...exp,
              bullets: exp.bullets.filter((b) => b.id !== bulletId),
            }
          : exp,
      ),
    }));
  };

  const addProject = () => {
    setShowProjectsSection(true);
    updateDoc((prev) => ({
      ...prev,
      projects: [
        ...prev.projects,
        {
          id: makeRandomId("proj"),
          name: "",
          role: null,
          url: null,
          period: null,
          rawNotes: "",
          toolsUsed: [],
          bullets: [],
        },
      ],
    }));
  };

  const updateProject = (projId: string, patch: Partial<CvBuilderProjectEntry>) => {
    updateDoc((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === projId ? { ...p, ...patch } : p)),
    }));
  };

  const removeProject = (projId: string) => {
    updateDoc((prev) => ({
      ...prev,
      projects: prev.projects.filter((p) => p.id !== projId),
    }));
  };

  const addEducation = () => {
    updateDoc((prev) => ({
      ...prev,
      educations: [
        ...prev.educations,
        {
          id: makeRandomId("edu"),
          institution: "",
          degreeMajor: "",
          location: null,
          startYear: null,
          endYear: null,
          gpa: null,
          showGpa: false,
          achievements: null,
        },
      ],
    }));
  };

  const updateEducation = (eduId: string, patch: Partial<CvBuilderEducationEntry>) => {
    updateDoc((prev) => ({
      ...prev,
      educations: prev.educations.map((e) => (e.id === eduId ? { ...e, ...patch } : e)),
    }));
  };

  const removeEducation = (eduId: string) => {
    updateDoc((prev) => ({
      ...prev,
      educations: prev.educations.filter((e) => e.id !== eduId),
    }));
  };

  const addCertification = () => {
    setShowCertificationsSection(true);
    updateDoc((prev) => ({
      ...prev,
      certifications: [
        ...prev.certifications,
        {
          id: makeRandomId("cert"),
          name: "",
          issuer: null,
          year: null,
        },
      ],
    }));
  };

  const updateCertification = (certId: string, patch: Partial<CvBuilderCertificationEntry>) => {
    updateDoc((prev) => ({
      ...prev,
      certifications: prev.certifications.map((c) => (c.id === certId ? { ...c, ...patch } : c)),
    }));
  };

  const removeCertification = (certId: string) => {
    updateDoc((prev) => ({
      ...prev,
      certifications: prev.certifications.filter((c) => c.id !== certId),
    }));
  };

  const addSkillTag = (category: "technical" | "tools" | "languages", rawValue: string) => {
    const items = rawValue
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && s.length <= 60);
    if (items.length === 0) {
      return;
    }
    updateDoc((prev) => {
      const existing = prev.skills[category];
      const seen = new Set(existing.map((s) => s.toLowerCase()));
      const merged = [...existing];
      for (const item of items) {
        if (!seen.has(item.toLowerCase())) {
          seen.add(item.toLowerCase());
          merged.push(item);
        }
      }
      return {
        ...prev,
        skills: {
          ...prev.skills,
          [category]: merged.slice(0, 40),
        },
      };
    });
  };

  const removeSkillTag = (
    category: "technical" | "tools" | "softOrDomain" | "languages",
    value: string,
  ) => {
    updateDoc((prev) => ({
      ...prev,
      skills: {
        ...prev.skills,
        [category]: prev.skills[category].filter((item) => item !== value),
      },
    }));
  };

  const acceptSuggestedSkill = (skill: string) => {
    updateDoc((prev) => {
      const seen = new Set(prev.skills.technical.map((s) => s.toLowerCase()));
      const nextTechnical = seen.has(skill.toLowerCase())
        ? prev.skills.technical
        : [...prev.skills.technical, skill];
      return {
        ...prev,
        skills: {
          ...prev.skills,
          technical: nextTechnical,
          suggestedFromAi: prev.skills.suggestedFromAi.filter((s) => s !== skill),
        },
      };
    });
  };

  const handleTagInputKeyDown = (
    e: KeyboardEvent<HTMLInputElement>,
    category: "technical" | "tools" | "languages",
    value: string,
    clearFn: () => void,
  ) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addSkillTag(category, value);
      clearFn();
    }
  };

  const builderSteps = [
    {
      id: "template" as const,
      label: "Template",
      icon: <Layers className="h-4 w-4" aria-hidden="true" />,
      done: Boolean(doc.targetRole?.trim()),
    },
    {
      id: "identity" as const,
      label: "Identitas",
      icon: <User className="h-4 w-4" aria-hidden="true" />,
      done: doc.identity.fullName.trim().length >= 2 && doc.identity.email.trim().length >= 3,
    },
    {
      id: "experience" as const,
      label: "Kerja",
      icon: <Briefcase className="h-4 w-4" aria-hidden="true" />,
      done: doc.experiences.some(
        (e) => e.role.trim() || e.company.trim() || e.rawNotes.trim() || e.bullets.length > 0,
      ),
    },
    {
      id: "education" as const,
      label: "Studi",
      icon: <GraduationCap className="h-4 w-4" aria-hidden="true" />,
      done: doc.educations.some((e) => e.institution.trim() || e.degreeMajor.trim()),
    },
    {
      id: "skills" as const,
      label: "Skill",
      icon: <Wrench className="h-4 w-4" aria-hidden="true" />,
      done: doc.skills.technical.length > 0 || doc.skills.tools.length > 0,
    },
    {
      id: "extras" as const,
      label: "Tambahan",
      icon: <FolderGit2 className="h-4 w-4" aria-hidden="true" />,
      done:
        Boolean(doc.summary.text.trim()) ||
        doc.projects.length > 0 ||
        doc.certifications.length > 0,
    },
  ] as const;

  const activeStepIndex = builderSteps.findIndex((s) => s.id === activeStep);
  const activeTemplateLabel =
    TEMPLATE_OPTIONS.find((t) => t.key === doc.templateKey)?.title ?? "Klasik ATS";

  const heroSteps: CvStudioStepItem[] = [
    {
      num: "01",
      label: "Isi Data & Target",
      state: doc.identity.fullName.trim().length >= 2 ? "done" : "active",
    },
    {
      num: "02",
      label: "Sempurnakan AI / Manual",
      state: savedCv ? "done" : doc.identity.fullName.trim().length >= 2 ? "active" : "idle",
    },
    {
      num: "03",
      label: "Unduh PDF A4 Gratis",
      state: savedCv ? "active" : "idle",
    },
  ];

  let assignedFirstUnverifiedRef = false;

  const renderHygieneMeter = () => {
    const score = Math.max(0, Math.min(100, Math.round(lintReport.overallScore)));
    const ringRadius = 17;
    const ringCirc = 2 * Math.PI * ringRadius;
    const ringOffset = ringCirc * (1 - score / 100);
    const isReady = lintReport.readinessLabel === "Siap Melamar";
    const needsPolish = lintReport.readinessLabel === "Perlu Poles";
    const ringStrokeColor = isReady ? "#4ADE80" : needsPolish ? "#F87171" : "#FBBF24";
    const barGradientClass = isReady
      ? "from-[#15803D] to-[#22C55E]"
      : needsPolish
        ? "from-[#C50000] to-[#E70000]"
        : "from-[#B45309] to-[#F59E0B]";
    const estPagesLabel =
      lintReport.estimatedPages <= 1
        ? "Est. 1 hal"
        : `Est. ${Math.ceil(lintReport.estimatedPages)} hal`;
    const passedCount = lintReport.checks.filter((check) => check.severity === "pass").length;

    return (
      <section
        aria-label="Pemeriksa Kesiapan ATS"
        className="mx-auto w-full max-w-[400px] overflow-hidden rounded-[14px] border border-[#DCE0E8] bg-white shadow-[0_8px_24px_-10px_rgba(20,20,20,0.14)]"
      >
        {/* Top Accent Strip */}
        <div className={cn("h-[3px] w-full bg-gradient-to-r", barGradientClass)} />

        {/* Compact Obsidian Telemetry Header */}
        <div className="relative flex items-center justify-between gap-3 overflow-hidden bg-obsidian px-3.5 py-2.5 text-white">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-8 -right-6 h-24 w-24 rounded-full bg-crimson/25 blur-2xl"
          />
          <div className="relative z-10 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                aria-hidden="true"
                className={cn(
                  "h-1.5 w-1.5 shrink-0 rounded-full",
                  isReady ? "bg-[#4ADE80]" : needsPolish ? "bg-[#F87171]" : "bg-[#FBBF24]",
                )}
              />
              <p className="text-[9.5px] font-extrabold tracking-[0.08em] text-white/70 uppercase">
                Pemeriksa Kesiapan ATS
              </p>
              <span className="rounded-[4px] border border-white/15 bg-white/10 px-1.5 py-0.5 text-[9px] font-bold text-[#FCA5A5]">
                0 Kredit
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h2 className="text-[13.5px] font-extrabold tracking-tight text-white">
                Skor <span className="tnum-strict text-white">{score}</span>
                <span className="text-[11px] font-semibold text-white/55">/100</span>
              </h2>
              <span
                className={cn(
                  "inline-flex items-center rounded-[6px] border px-2 py-0.5 text-[10px] font-extrabold",
                  isReady
                    ? "border-[#4ADE80]/40 bg-[#22C55E]/20 text-[#86EFAC]"
                    : needsPolish
                      ? "border-[#FCA5A5]/35 bg-[#C50000]/35 text-[#FECACA]"
                      : "border-[#FDE68A]/35 bg-[#F59E0B]/25 text-[#FDE68A]",
                )}
              >
                {lintReport.readinessLabel}
              </span>
            </div>
          </div>

          <div
            aria-hidden="true"
            className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/[0.04]"
          >
            <svg aria-hidden="true" viewBox="0 0 42 42" className="h-11 w-11 -rotate-90">
              <circle
                cx="21"
                cy="21"
                r={ringRadius}
                fill="none"
                stroke="rgba(255,255,255,0.16)"
                strokeWidth="3.5"
              />
              <circle
                cx="21"
                cy="21"
                r={ringRadius}
                fill="none"
                stroke={ringStrokeColor}
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset}
              />
            </svg>
            <span className="tnum-strict absolute text-[11.5px] font-extrabold text-white">
              {score}
            </span>
          </div>
        </div>

        {/* Slim Meter & Spec Bar */}
        <div className="border-b border-[#E4E6EB] bg-[#F8F9FB] px-3.5 py-2">
          <div className="h-1 w-full overflow-hidden rounded-full bg-[#E4E6EB]">
            <div
              className={cn(
                "h-full rounded-full bg-gradient-to-r transition-all duration-300",
                barGradientClass,
              )}
              style={{ width: `${score}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1 text-[10px] font-bold text-ink">
              <span className="rounded-[5px] border border-[#E4E6EB] bg-white px-1.5 py-0.5">
                1-Kolom ATS
              </span>
              <span className="rounded-[5px] border border-[#E4E6EB] bg-white px-1.5 py-0.5">
                {estPagesLabel}
              </span>
              <span className="rounded-[5px] border border-[#E4E6EB] bg-white px-1.5 py-0.5">
                A4 · 210&times;297
              </span>
            </div>
            <span className="tnum-strict shrink-0 text-[10px] font-bold text-ink-muted">
              {passedCount}/{lintReport.checks.length} lolos
            </span>
          </div>
        </div>

        {/* Compact Diagnostic Rows */}
        <div className="space-y-1.5 p-2.5">
          {lintReport.checks.map((item) => {
            const fixAction = item.fixAction;
            const isPass = item.severity === "pass";
            const isWarn = item.severity === "warn";

            return (
              <div
                key={item.id}
                className={cn(
                  "flex items-start justify-between gap-2 rounded-[9px] border border-l-[3px] px-2.5 py-2 text-[11.5px] transition-colors",
                  isPass
                    ? "border-[#BBF7D0] border-l-[#15803D] bg-[#F0FDF4]/85 text-ink"
                    : isWarn
                      ? "border-[#FDE68A] border-l-[#F59E0B] bg-[#FFFBEB]/90 text-ink"
                      : "border-[#E4E6EB] border-l-[#64748B] bg-[#F8F9FB] text-ink-secondary",
                )}
              >
                <div className="flex min-w-0 flex-1 items-start gap-2">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px]",
                      isPass
                        ? "bg-[#15803D] text-white"
                        : isWarn
                          ? "bg-[#F59E0B] text-white"
                          : "bg-ink-muted/20 text-ink-secondary",
                    )}
                  >
                    {isPass ? (
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    ) : (
                      <AlertCircle className="h-2.5 w-2.5" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1 leading-[1.35] font-medium">{item.message}</span>
                </div>
                {fixAction ? (
                  <button
                    type="button"
                    onClick={() => handleApplyFix(fixAction)}
                    className="shrink-0 cursor-pointer rounded-[6px] bg-obsidian px-2 py-1 text-[10.5px] font-bold text-white transition-colors hover:bg-crimson"
                  >
                    {fixAction === "enable_compact"
                      ? "Mode Kompak"
                      : fixAction === "remove_pronouns"
                        ? "Hapus Saya/Kami"
                        : fixAction === "verify_metrics"
                          ? "Cek Poin"
                          : "Isi Target"}
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  const renderLayoutControls = () => (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="inline-flex rounded-full border border-hairline bg-canvas p-1">
        <button
          type="button"
          onClick={() => updateDoc((prev) => ({ ...prev, density: "comfortable" }))}
          className={cn(
            "min-h-[34px] cursor-pointer rounded-full px-3 text-[11px] font-bold transition-colors",
            doc.density === "comfortable"
              ? "bg-surface text-crimson shadow-card"
              : "text-ink-muted hover:text-ink",
          )}
        >
          Nyaman
        </button>
        <button
          type="button"
          onClick={() => updateDoc((prev) => ({ ...prev, density: "compact" }))}
          className={cn(
            "min-h-[34px] cursor-pointer rounded-full px-3 text-[11px] font-bold transition-colors",
            doc.density === "compact"
              ? "bg-surface text-crimson shadow-card"
              : "text-ink-muted hover:text-ink",
          )}
        >
          Kompak 1 Hal
        </button>
      </div>

      <div className="inline-flex rounded-full border border-hairline bg-canvas p-1">
        <button
          type="button"
          onClick={() => handleToggleEducationFirst(false)}
          className={cn(
            "min-h-[34px] cursor-pointer rounded-full px-3 text-[11px] font-bold transition-colors",
            !isEducationFirst
              ? "bg-surface text-crimson shadow-card"
              : "text-ink-muted hover:text-ink",
          )}
        >
          Pengalaman Dulu
        </button>
        <button
          type="button"
          onClick={() => handleToggleEducationFirst(true)}
          className={cn(
            "min-h-[34px] cursor-pointer rounded-full px-3 text-[11px] font-bold transition-colors",
            isEducationFirst
              ? "bg-surface text-crimson shadow-card"
              : "text-ink-muted hover:text-ink",
          )}
        >
          Pendidikan Dulu
        </button>
      </div>
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-[1640px] overflow-x-clip px-4 py-5 pb-28 tablet:px-6 desktop:py-6 desktop:pb-10">
      {/* Shared Studio Hero Bar (steps hidden on mobile in Builder mode) */}
      <CvStudioHeroBar
        mode="builder"
        title="AI CV Builder ATS"
        description="Susun CV ATS 1-kolom siap rekruter dari nol atau profil aktifmu. Edit manual, ganti 3 template ATS, dan unduh PDF asli 0 kredit."
        creditCost={cvBuilderCost}
        creditCostLabel="SUSUN AI"
        creditBalance={creditBalance}
        showShareButton={Boolean(savedCv)}
        steps={heroSteps}
        hideStepsOnMobile
      />

      {/* Restorable Local Draft Prompt */}
      {pendingRestorableDraft ? (
        <div
          role="status"
          className="mt-4 flex flex-col gap-3 rounded-2xl border border-crimson-border bg-crimson-soft p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-crimson">
              Draf Lokal Belum Disimpan Ditemukan
            </p>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Kamu memiliki suntingan terakhir di perangkat ini yang belum dikirim ke server.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setDoc(pendingRestorableDraft);
                setPendingRestorableDraft(null);
                setHasUnsavedServerChanges(true);
              }}
              className="min-h-[40px]"
            >
              <span>Pulihkan Draf Lokal</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setPendingRestorableDraft(null);
                try {
                  window.localStorage.removeItem(storageKey);
                } catch {
                  // Ignore
                }
              }}
              className="min-h-[40px]"
            >
              <span>Abaikan</span>
            </Button>
          </div>
        </div>
      ) : null}

      {/* Feedback Banners */}
      {actionError ? (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-danger-border bg-danger-soft p-3.5 text-xs font-medium text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1 leading-relaxed">{actionError}</span>
        </div>
      ) : null}

      {actionWarning ? (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-accent-gap-border bg-accent-gap-soft p-3.5 text-xs font-medium text-accent-gap"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1 leading-relaxed">{actionWarning}</span>
        </div>
      ) : null}

      {actionNotice ? (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-match-border bg-match-soft p-3.5 text-xs font-medium text-match"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1 leading-relaxed">{actionNotice}</span>
        </div>
      ) : null}

      {aiDisabledMessage ? (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-accent-gap-border bg-accent-gap-soft p-3.5 text-xs font-medium text-accent-gap"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1 leading-relaxed">
            {aiDisabledMessage} Kamu tetap bisa mengedit manual dan mengunduh PDF ATS secara gratis.
          </span>
        </div>
      ) : null}

      {/* UNIFIED CANVA-STYLE 3-PART WORKSPACE SHELL */}
      <section
        aria-label="Studio Buat CV ATS"
        className="mt-5 overflow-hidden rounded-[22px] border border-border bg-surface shadow-card"
      >
        {/* Unified Obsidian Top Studio Bar (.ki-canva-topbar) */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-obsidian px-[18px] py-3 text-white">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-white/15 bg-white/[0.08] px-2.5 py-1 text-[11px] font-bold text-white/90">
              A4 &middot; 210&times;297 mm
            </span>
            <span className="inline-flex items-center rounded-full border border-[#FCA5A5]/30 bg-crimson/25 px-2.5 py-1 text-[11px] font-extrabold text-[#FCA5A5]">
              {activeTemplateLabel}
            </span>
            {localSavedLabel || savedCv ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-200">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                <span>
                  {savedCv && !hasUnsavedServerChanges
                    ? "Tersimpan di profil Latih Karir"
                    : (localSavedLabel ?? "Draf lokal")}
                </span>
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {savedCv || doc.identity.fullName.trim().length >= 2 ? (
              <button
                type="button"
                disabled={isSavingManual || isGeneratingAi}
                onClick={() => void handleSaveManual()}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border border-white/18 bg-white/[0.07] px-3.5 text-xs font-bold text-white transition-colors hover:border-white/32 hover:bg-white/[0.14] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSavingManual ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{savedCv ? "Simpan Edit (0 cr)" : "Simpan Draf (0 cr)"}</span>
              </button>
            ) : null}

            <button
              type="button"
              disabled={isDownloadingPdf}
              onClick={() => void handleDownloadPdf()}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-br from-crimson-bright to-crimson px-4 text-xs font-extrabold text-white shadow-[0_6px_16px_rgba(197,0,0,0.35)] transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isDownloadingPdf ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Unduh PDF A4 (0 Kredit)</span>
            </button>
          </div>
        </header>

        {/* Mobile & Tablet Horizontal Step Rail (< desktop) */}
        <div className="border-b border-hairline bg-canvas/60 px-3 py-2.5 desktop:hidden">
          <SmartScrollRail
            surface="canvas"
            ariaLabel="Langkah Pengisian CV ATS"
            trackClassName="gap-1.5"
          >
            <div
              role="tablist"
              aria-label="Langkah Pengisian CV ATS"
              className="inline-flex items-center gap-1.5"
            >
              {builderSteps.map((step) => {
                const isSelected = activeStep === step.id;
                return (
                  <button
                    key={step.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveStep(step.id)}
                    className={cn(
                      "inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[8px] border px-3.5 py-1.5 text-xs font-bold whitespace-nowrap transition-all",
                      isSelected
                        ? "border-obsidian bg-obsidian text-white shadow-card"
                        : "border-border bg-surface text-ink-secondary hover:text-ink",
                    )}
                  >
                    {step.icon}
                    <span>{step.label}</span>
                    {step.done ? (
                      <span aria-hidden="true" className="h-2 w-2 rounded-full bg-match-bright" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </SmartScrollRail>
        </div>

        {/* 3-ZONE CANVA BODY: LEFT VERTICAL STEP RAIL | MIDDLE FORM EDITOR | RIGHT LIVE A4 ARTBOARD */}
        <div className="grid grid-cols-1 desktop:grid-cols-[86px_minmax(0,1fr)_minmax(430px,46%)]">
          {/* ZONE 1: Left Vertical Step Rail (desktop only) */}
          <aside
            aria-label="Navigasi Studio CV ATS"
            className="hidden flex-col gap-1.5 border-r border-obsidian-800 bg-obsidian px-2 py-3 text-cream/80 desktop:flex"
          >
            <div
              role="tablist"
              aria-orientation="vertical"
              aria-label="Langkah Pengisian CV ATS"
              className="flex flex-col gap-1.5"
            >
              {builderSteps.map((step) => {
                const isSelected = activeStep === step.id;
                return (
                  <button
                    key={step.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveStep(step.id)}
                    className={cn(
                      "relative flex cursor-pointer flex-col items-center justify-center gap-1 rounded-[8px] px-1.5 py-2.5 text-[11px] font-bold transition-all",
                      isSelected
                        ? "bg-crimson text-white shadow-[0_4px_12px_rgba(197,0,0,0.3)]"
                        : "text-white/75 hover:bg-obsidian-800 hover:text-white",
                    )}
                  >
                    {step.done ? (
                      <span
                        aria-hidden="true"
                        className="absolute top-2 right-2 h-2 w-2 rounded-full bg-match-bright"
                      />
                    ) : null}
                    {step.icon}
                    <span className="truncate">{step.label}</span>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* ZONE 2: Middle Form Editor Drawer */}
          <div className="flex min-w-0 flex-col bg-surface desktop:border-r desktop:border-hairline">
            <div className="flex-1 space-y-5 p-4 tablet:p-6">
              {/* Active Source Utility Bar */}
              {activeSourceCvSummary || savedCv ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-hairline bg-canvas/70 px-3.5 py-2.5 text-xs">
                  <span className="min-w-0 font-semibold text-ink">
                    Sumber:{" "}
                    {activeSourceCvSummary
                      ? `${activeSourceCvSummary.label} (${activeSourceCvSummary.sourceType === "builder" ? "Builder" : "PDF"})`
                      : "Draf Baru"}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {freshPrefillFromActiveCvDoc ? (
                      <button
                        type="button"
                        onClick={handleResetToActiveSource}
                        className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-full border border-border bg-surface px-3 text-[11px] font-bold text-ink-secondary hover:border-crimson hover:text-crimson"
                      >
                        <RefreshCw className="h-3 w-3 text-crimson" aria-hidden="true" />
                        <span>Muat Data CV Aktif</span>
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={handleResetBlank}
                      className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-full border border-hairline bg-surface px-3 text-[11px] font-semibold text-ink-muted hover:text-ink"
                    >
                      <span>Mulai Kosong</span>
                    </button>
                  </div>
                </div>
              ) : null}

              {/* STEP 1: TEMPLATE, BAHASA, TATA LETAK & TARGET POSISI */}
              {activeStep === "template" ? (
                <section className="space-y-5" role="tabpanel" aria-label="Template dan Target">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-extrabold text-ink">
                        1. Pilih Template ATS, Bahasa &amp; Target Posisi
                      </h2>
                      <p className="mt-0.5 text-xs text-ink-secondary">
                        Semua tata letak 1-kolom terbaca mesin ATS HRD. Perubahan langsung muncul di
                        pratinjau kertas A4.
                      </p>
                    </div>

                    <fieldset
                      aria-label="Bahasa output CV"
                      className="inline-flex rounded-full border border-hairline bg-canvas p-1"
                    >
                      <button
                        type="button"
                        onClick={() => updateDoc((prev) => ({ ...prev, language: "id" }))}
                        className={cn(
                          "min-h-[36px] cursor-pointer rounded-full px-3 text-xs font-bold transition-colors",
                          doc.language === "id"
                            ? "bg-surface text-crimson shadow-card"
                            : "text-ink-muted hover:text-ink",
                        )}
                      >
                        Indonesia
                      </button>
                      <button
                        type="button"
                        onClick={() => updateDoc((prev) => ({ ...prev, language: "en" }))}
                        className={cn(
                          "min-h-[36px] cursor-pointer rounded-full px-3 text-xs font-bold transition-colors",
                          doc.language === "en"
                            ? "bg-surface text-crimson shadow-card"
                            : "text-ink-muted hover:text-ink",
                        )}
                      >
                        English
                      </button>
                    </fieldset>
                  </div>

                  {/* 3 ATS Templates Grid */}
                  <div
                    className="grid grid-cols-1 gap-2.5 sm:grid-cols-3"
                    role="radiogroup"
                    aria-label="Pilihan Template CV ATS"
                  >
                    {TEMPLATE_OPTIONS.map((tpl) => {
                      const selected = doc.templateKey === tpl.key;
                      return (
                        <button
                          key={tpl.key}
                          type="button"
                          onClick={() => updateDoc((prev) => ({ ...prev, templateKey: tpl.key }))}
                          className={cn(
                            "flex min-h-[72px] cursor-pointer flex-col justify-between rounded-2xl border p-3.5 text-left transition-all",
                            selected
                              ? "border-crimson bg-crimson-soft shadow-card"
                              : "border-border bg-canvas/55 hover:border-ink-muted",
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-extrabold text-ink">{tpl.title}</p>
                            {selected ? (
                              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-crimson text-white">
                                <Check className="h-2.5 w-2.5" aria-hidden="true" />
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-1 text-[11px] leading-snug text-ink-secondary">
                            {tpl.hint}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {/* Density & Section Order Controls */}
                  <div className="rounded-xl border border-hairline bg-canvas/50 p-3">
                    {renderLayoutControls()}
                  </div>

                  {/* Target Role Input + Quick Pills */}
                  <div>
                    <label
                      htmlFor="builder-target-role"
                      className="block text-xs font-bold text-ink"
                    >
                      Target Posisi yang Dilamar
                    </label>
                    <input
                      id="builder-target-role"
                      type="text"
                      maxLength={140}
                      value={doc.targetRole ?? ""}
                      onChange={(e) =>
                        updateDoc((prev) => ({
                          ...prev,
                          targetRole: e.target.value,
                        }))
                      }
                      placeholder="Contoh: Backend Engineer, Data Analyst, Staff Administrasi"
                      className="mt-1.5 h-11 w-full rounded-xl border border-input-border bg-surface px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-crimson focus:outline-none"
                    />
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      {quickRoles.map((role) => {
                        const isSelected =
                          (doc.targetRole ?? "").trim().toLowerCase() === role.toLowerCase();
                        return (
                          <button
                            key={role}
                            type="button"
                            onClick={() => updateDoc((prev) => ({ ...prev, targetRole: role }))}
                            className={cn(
                              "min-h-[34px] cursor-pointer rounded-full border px-3 text-[11px] font-bold transition-colors",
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
                </section>
              ) : null}

              {/* STEP 2: IDENTITAS & KONTAK */}
              {activeStep === "identity" ? (
                <section className="space-y-4" role="tabpanel" aria-label="Identitas dan Kontak">
                  <div>
                    <h2 className="text-base font-extrabold text-ink">
                      2. Identitas &amp; Kontak Profesional
                    </h2>
                    <p className="mt-0.5 text-xs text-ink-secondary">
                      Tanpa foto, tanggal lahir, maupun NIK agar lolos penyaringan ATS bebas bias.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="builder-full-name"
                        className="block text-xs font-bold text-ink"
                      >
                        Nama Lengkap *
                      </label>
                      <input
                        id="builder-full-name"
                        type="text"
                        maxLength={160}
                        value={doc.identity.fullName}
                        onChange={(e) =>
                          updateDoc((prev) => ({
                            ...prev,
                            identity: { ...prev.identity, fullName: e.target.value },
                          }))
                        }
                        placeholder="Nama sesuai ijazah/profesional"
                        className="mt-1 h-11 w-full rounded-xl border border-input-border bg-surface px-3.5 text-sm text-ink focus:border-crimson focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="builder-email" className="block text-xs font-bold text-ink">
                        Email Aktif *
                      </label>
                      <input
                        id="builder-email"
                        type="email"
                        maxLength={200}
                        value={doc.identity.email}
                        onChange={(e) =>
                          updateDoc((prev) => ({
                            ...prev,
                            identity: { ...prev.identity, email: e.target.value },
                          }))
                        }
                        placeholder="nama@email.com"
                        className="mt-1 h-11 w-full rounded-xl border border-input-border bg-surface px-3.5 text-sm text-ink focus:border-crimson focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="builder-phone" className="block text-xs font-bold text-ink">
                        No. HP / WhatsApp
                      </label>
                      <input
                        id="builder-phone"
                        type="tel"
                        maxLength={50}
                        value={doc.identity.phone}
                        onChange={(e) =>
                          updateDoc((prev) => ({
                            ...prev,
                            identity: { ...prev.identity, phone: e.target.value },
                          }))
                        }
                        placeholder="0812-3456-7890"
                        className="mt-1 h-11 w-full rounded-xl border border-input-border bg-surface px-3.5 text-sm text-ink focus:border-crimson focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="builder-city" className="block text-xs font-bold text-ink">
                        Kota Domisili
                      </label>
                      <input
                        id="builder-city"
                        type="text"
                        maxLength={120}
                        value={doc.identity.city}
                        onChange={(e) =>
                          updateDoc((prev) => ({
                            ...prev,
                            identity: { ...prev.identity, city: e.target.value },
                          }))
                        }
                        placeholder="Jakarta Selatan"
                        className="mt-1 h-11 w-full rounded-xl border border-input-border bg-surface px-3.5 text-sm text-ink focus:border-crimson focus:outline-none"
                      />
                    </div>
                  </div>

                  {!showSocialLinks ? (
                    <button
                      type="button"
                      onClick={() => setShowSocialLinks(true)}
                      className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 text-xs font-bold text-crimson hover:underline"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Tambah Tautan LinkedIn / Portofolio (Opsional)</span>
                    </button>
                  ) : (
                    <div className="grid grid-cols-1 gap-3.5 border-t border-hairline pt-3.5 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="builder-linkedin"
                          className="block text-xs font-bold text-ink"
                        >
                          URL / Handle LinkedIn
                        </label>
                        <input
                          id="builder-linkedin"
                          type="text"
                          maxLength={240}
                          value={doc.identity.linkedinUrl ?? ""}
                          onChange={(e) =>
                            updateDoc((prev) => ({
                              ...prev,
                              identity: { ...prev.identity, linkedinUrl: e.target.value || null },
                            }))
                          }
                          placeholder="linkedin.com/in/nama-kamu"
                          className="mt-1 h-11 w-full rounded-xl border border-input-border bg-surface px-3.5 text-sm text-ink focus:border-crimson focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="builder-portfolio"
                          className="block text-xs font-bold text-ink"
                        >
                          Portofolio / GitHub
                        </label>
                        <input
                          id="builder-portfolio"
                          type="text"
                          maxLength={240}
                          value={doc.identity.portfolioUrl ?? ""}
                          onChange={(e) =>
                            updateDoc((prev) => ({
                              ...prev,
                              identity: { ...prev.identity, portfolioUrl: e.target.value || null },
                            }))
                          }
                          placeholder="github.com/username atau domain.com"
                          className="mt-1 h-11 w-full rounded-xl border border-input-border bg-surface px-3.5 text-sm text-ink focus:border-crimson focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </section>
              ) : null}

              {/* STEP 3: PENGALAMAN KERJA / MAGANG / ORGANISASI + HITL BULLETS */}
              {activeStep === "experience" ? (
                <section className="space-y-4" role="tabpanel" aria-label="Pengalaman Kerja">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-extrabold text-ink">
                        3. Pengalaman Kerja, Magang &amp; Organisasi
                      </h2>
                      <p className="mt-0.5 text-xs text-ink-secondary">
                        Tulis kegiatan nyata di kolom catatan—AI akan merapikannya dengan kata kerja
                        aktif + hasil.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {doc.experiences.map((exp, idx) => {
                      const showExpTools = expandedToolsExpIds[exp.id] || exp.toolsUsed.length > 0;
                      const toolDraft = expToolInputs[exp.id] ?? "";

                      return (
                        <article
                          key={exp.id}
                          className="rounded-2xl border border-hairline bg-canvas/60 p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-extrabold text-ink">
                                Pengalaman #{idx + 1}
                              </span>
                              {(
                                [
                                  { value: "work", label: "Kerja" },
                                  { value: "internship", label: "Magang" },
                                  { value: "organization", label: "Organisasi" },
                                ] as const
                              ).map((opt) => (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() => updateExperience(exp.id, { entryType: opt.value })}
                                  className={cn(
                                    "min-h-[30px] cursor-pointer rounded-full border px-2.5 text-[11px] font-bold transition-colors",
                                    exp.entryType === opt.value
                                      ? "border-obsidian bg-obsidian text-cream"
                                      : "border-border bg-surface text-ink-secondary hover:text-ink",
                                  )}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>

                            {doc.experiences.length > 1 ? (
                              <button
                                type="button"
                                onClick={() => removeExperience(exp.id)}
                                aria-label={`Hapus pengalaman ${idx + 1}`}
                                className="inline-flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded-lg text-danger hover:bg-danger-soft"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            ) : null}
                          </div>

                          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                              <label
                                htmlFor={`exp-role-${exp.id}`}
                                className="block text-[11px] font-bold text-ink-secondary"
                              >
                                Jabatan / Peran
                              </label>
                              <input
                                id={`exp-role-${exp.id}`}
                                type="text"
                                maxLength={160}
                                value={exp.role}
                                onChange={(e) => updateExperience(exp.id, { role: e.target.value })}
                                placeholder="Contoh: Staff Operasional / Frontend Intern"
                                className="mt-1 h-10 w-full rounded-xl border border-input-border bg-surface px-3 text-sm text-ink focus:border-crimson focus:outline-none"
                              />
                            </div>

                            <div>
                              <label
                                htmlFor={`exp-company-${exp.id}`}
                                className="block text-[11px] font-bold text-ink-secondary"
                              >
                                Perusahaan / Organisasi
                              </label>
                              <input
                                id={`exp-company-${exp.id}`}
                                type="text"
                                maxLength={160}
                                value={exp.company}
                                onChange={(e) =>
                                  updateExperience(exp.id, { company: e.target.value })
                                }
                                placeholder="Contoh: PT Maju Bersama / Himpunan SI"
                                className="mt-1 h-10 w-full rounded-xl border border-input-border bg-surface px-3 text-sm text-ink focus:border-crimson focus:outline-none"
                              />
                            </div>

                            <div>
                              <label
                                htmlFor={`exp-start-${exp.id}`}
                                className="block text-[11px] font-bold text-ink-secondary"
                              >
                                Mulai
                              </label>
                              <input
                                id={`exp-start-${exp.id}`}
                                type="text"
                                maxLength={40}
                                value={exp.startDate}
                                onChange={(e) =>
                                  updateExperience(exp.id, { startDate: e.target.value })
                                }
                                placeholder="Jan 2025"
                                className="mt-1 h-10 w-full rounded-xl border border-input-border bg-surface px-3 text-sm text-ink focus:border-crimson focus:outline-none"
                              />
                            </div>

                            <div>
                              <div className="flex items-center justify-between">
                                <label
                                  htmlFor={`exp-end-${exp.id}`}
                                  className="block text-[11px] font-bold text-ink-secondary"
                                >
                                  Selesai
                                </label>
                                <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-crimson">
                                  <input
                                    type="checkbox"
                                    checked={exp.isCurrent}
                                    onChange={(e) =>
                                      updateExperience(exp.id, {
                                        isCurrent: e.target.checked,
                                        endDate: e.target.checked ? "Sekarang" : exp.endDate,
                                      })
                                    }
                                  />
                                  <span>Masih aktif</span>
                                </label>
                              </div>
                              <input
                                id={`exp-end-${exp.id}`}
                                type="text"
                                maxLength={40}
                                disabled={exp.isCurrent}
                                value={exp.isCurrent ? "Sekarang" : exp.endDate}
                                onChange={(e) =>
                                  updateExperience(exp.id, { endDate: e.target.value })
                                }
                                placeholder="Jun 2025"
                                className="mt-1 h-10 w-full rounded-xl border border-input-border bg-surface px-3 text-sm text-ink disabled:bg-canvas disabled:text-ink-muted focus:border-crimson focus:outline-none"
                              />
                            </div>
                          </div>

                          <div className="mt-3">
                            <label
                              htmlFor={`exp-notes-${exp.id}`}
                              className="block text-[11px] font-bold text-ink-secondary"
                            >
                              Catatan Kegiatan, Proyek &amp; Dampak Nyata (Masukan Untuk AI)
                            </label>
                            <textarea
                              id={`exp-notes-${exp.id}`}
                              rows={3}
                              maxLength={2500}
                              value={exp.rawNotes}
                              onChange={(e) =>
                                updateExperience(exp.id, { rawNotes: e.target.value })
                              }
                              placeholder="Ceritakan apa yang kamu kerjakan dengan bahasamu sendiri. Contoh: bikin dashboard stok barang pakai Excel & SQL supaya tim gudang cek barang lebih cepat."
                              className="mt-1 w-full rounded-xl border border-input-border bg-surface p-3 text-sm leading-relaxed text-ink focus:border-crimson focus:outline-none"
                            />
                            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedToolsExpIds((prev) => ({
                                    ...prev,
                                    [exp.id]: !showExpTools,
                                  }))
                                }
                                className="inline-flex cursor-pointer items-center gap-1 font-bold text-crimson hover:underline"
                              >
                                <Plus className="h-3 w-3" aria-hidden="true" />
                                <span>Alat / Skill yang dipakai ({exp.toolsUsed.length})</span>
                              </button>
                              <span>Tip: sertakan angka nyata bila ada</span>
                            </div>

                            {showExpTools ? (
                              <div className="mt-2 rounded-xl border border-hairline bg-surface p-2.5">
                                <div className="flex flex-wrap gap-1.5">
                                  {exp.toolsUsed.map((tool) => (
                                    <span
                                      key={tool}
                                      className="inline-flex items-center gap-1 rounded-full border border-crimson-border bg-crimson-soft px-2.5 py-0.5 text-[11px] font-bold text-crimson"
                                    >
                                      <span>{tool}</span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateExperience(exp.id, {
                                            toolsUsed: exp.toolsUsed.filter((t) => t !== tool),
                                          })
                                        }
                                        className="cursor-pointer hover:text-ink"
                                        aria-label={`Hapus ${tool}`}
                                      >
                                        ×
                                      </button>
                                    </span>
                                  ))}
                                </div>
                                <div className="mt-2 flex gap-2">
                                  <input
                                    type="text"
                                    value={toolDraft}
                                    onChange={(e) =>
                                      setExpToolInputs((prev) => ({
                                        ...prev,
                                        [exp.id]: e.target.value,
                                      }))
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter" || e.key === ",") {
                                        e.preventDefault();
                                        const clean = toolDraft.trim();
                                        if (clean && !exp.toolsUsed.includes(clean)) {
                                          updateExperience(exp.id, {
                                            toolsUsed: [...exp.toolsUsed, clean].slice(0, 20),
                                          });
                                        }
                                        setExpToolInputs((prev) => ({ ...prev, [exp.id]: "" }));
                                      }
                                    }}
                                    placeholder="Ketik alat lalu Enter (mis. PostgreSQL, Excel)"
                                    className="h-9 min-w-0 flex-1 rounded-lg border border-input-border px-2.5 text-xs focus:border-crimson focus:outline-none"
                                  />
                                </div>
                              </div>
                            ) : null}
                          </div>

                          {/* HITL Structured Bullets Editor */}
                          {exp.bullets.length > 0 ? (
                            <div className="mt-4 space-y-2 border-t border-hairline pt-3.5">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-[11px] font-extrabold uppercase tracking-wide text-crimson">
                                  Poin CV Tersusun ({exp.bullets.length})
                                </p>
                                <button
                                  type="button"
                                  onClick={() => addExperienceBullet(exp.id)}
                                  className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-bold text-crimson hover:underline"
                                >
                                  <Plus className="h-3 w-3" aria-hidden="true" />
                                  <span>Tambah Poin</span>
                                </button>
                              </div>

                              {exp.bullets.map((bullet) => {
                                const needsReview =
                                  bullet.provenance === "ai_needs_review" && !bullet.verifiedByUser;
                                const hasPlaceholder = PLACEHOLDER_REGEX.test(bullet.text);

                                let assignRef = false;
                                if (needsReview && !assignedFirstUnverifiedRef) {
                                  assignedFirstUnverifiedRef = true;
                                  assignRef = true;
                                }

                                return (
                                  <div
                                    key={bullet.id}
                                    ref={assignRef ? firstUnverifiedRef : undefined}
                                    className={cn(
                                      "rounded-xl border p-2.5",
                                      needsReview
                                        ? "border-accent-gap-border bg-accent-gap-soft"
                                        : "border-border bg-surface",
                                    )}
                                  >
                                    {needsReview ? (
                                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-accent-gap">
                                          <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                          {hasPlaceholder
                                            ? "Ganti [isi angka jika ada] atau hapus tanda kurung siku jika tanpa angka"
                                            : "AI menandai poin ini — cek kesesuaian faktanya"}
                                        </span>
                                        {!hasPlaceholder ? (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              updateBulletInExperience(exp.id, bullet.id, {
                                                verifiedByUser: true,
                                                provenance: "user",
                                              })
                                            }
                                            className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-full bg-surface px-2.5 text-[11px] font-bold text-match shadow-card hover:bg-match-soft"
                                          >
                                            <Check className="h-3 w-3" aria-hidden="true" />
                                            <span>Tandai Sesuai</span>
                                          </button>
                                        ) : null}
                                      </div>
                                    ) : null}

                                    <div className="flex items-start gap-2">
                                      <textarea
                                        rows={2}
                                        maxLength={400}
                                        value={bullet.text}
                                        onChange={(e) => {
                                          const nextText = e.target.value;
                                          const stillPlaceholder = PLACEHOLDER_REGEX.test(nextText);
                                          updateBulletInExperience(exp.id, bullet.id, {
                                            text: nextText,
                                            verifiedByUser: !stillPlaceholder,
                                            provenance: stillPlaceholder
                                              ? "ai_needs_review"
                                              : "user",
                                          });
                                        }}
                                        className="min-w-0 flex-1 rounded-lg border border-hairline bg-surface p-2 text-xs leading-relaxed text-ink focus:border-crimson focus:outline-none"
                                      />
                                      <button
                                        type="button"
                                        onClick={() =>
                                          removeBulletFromExperience(exp.id, bullet.id)
                                        }
                                        aria-label="Hapus poin CV"
                                        className="inline-flex min-h-[36px] min-w-[36px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-danger-soft hover:text-danger"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          ) : null}
                        </article>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={addExperience}
                    className="inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-input-border bg-canvas/60 px-4 text-xs font-bold text-crimson transition-colors hover:border-crimson hover:bg-crimson-soft"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Tambah Pengalaman Kerja / Magang / Organisasi</span>
                  </button>
                </section>
              ) : null}

              {/* STEP 4: PENDIDIKAN */}
              {activeStep === "education" ? (
                <section className="space-y-4" role="tabpanel" aria-label="Riwayat Pendidikan">
                  <div>
                    <h2 className="text-base font-extrabold text-ink">4. Riwayat Pendidikan</h2>
                    <p className="mt-0.5 text-xs text-ink-secondary">
                      Cantumkan kampus/sekolah terakhir beserta jurusan. IPK opsional.
                    </p>
                  </div>

                  <div className="space-y-4">
                    {doc.educations.map((edu, idx) => {
                      const showGpaBlock = Boolean(
                        expandedGpaEduIds[edu.id] || edu.gpa?.trim() || edu.achievements?.trim(),
                      );
                      return (
                        <article
                          key={edu.id}
                          className="rounded-2xl border border-hairline bg-canvas/60 p-4"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-ink">
                              Pendidikan #{idx + 1}
                            </span>
                            {doc.educations.length > 1 ? (
                              <button
                                type="button"
                                onClick={() => removeEducation(edu.id)}
                                aria-label={`Hapus pendidikan ${idx + 1}`}
                                className="inline-flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded-lg text-danger hover:bg-danger-soft"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            ) : null}
                          </div>

                          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                              <label
                                htmlFor={`edu-inst-${edu.id}`}
                                className="block text-[11px] font-bold text-ink-secondary"
                              >
                                Nama Institusi / Universitas
                              </label>
                              <input
                                id={`edu-inst-${edu.id}`}
                                type="text"
                                maxLength={160}
                                value={edu.institution}
                                onChange={(e) =>
                                  updateEducation(edu.id, { institution: e.target.value })
                                }
                                placeholder="Universitas Bina Sarana Informatika"
                                className="mt-1 h-10 w-full rounded-xl border border-input-border bg-surface px-3 text-sm text-ink focus:border-crimson focus:outline-none"
                              />
                            </div>

                            <div>
                              <label
                                htmlFor={`edu-degree-${edu.id}`}
                                className="block text-[11px] font-bold text-ink-secondary"
                              >
                                Jenjang &amp; Jurusan
                              </label>
                              <input
                                id={`edu-degree-${edu.id}`}
                                type="text"
                                maxLength={160}
                                value={edu.degreeMajor}
                                onChange={(e) =>
                                  updateEducation(edu.id, { degreeMajor: e.target.value })
                                }
                                placeholder="S1 Sistem Informasi"
                                className="mt-1 h-10 w-full rounded-xl border border-input-border bg-surface px-3 text-sm text-ink focus:border-crimson focus:outline-none"
                              />
                            </div>

                            <div>
                              <label
                                htmlFor={`edu-start-${edu.id}`}
                                className="block text-[11px] font-bold text-ink-secondary"
                              >
                                Tahun Masuk
                              </label>
                              <input
                                id={`edu-start-${edu.id}`}
                                type="text"
                                maxLength={24}
                                value={edu.startYear ?? ""}
                                onChange={(e) =>
                                  updateEducation(edu.id, { startYear: e.target.value || null })
                                }
                                placeholder="2023"
                                className="mt-1 h-10 w-full rounded-xl border border-input-border bg-surface px-3 text-sm text-ink focus:border-crimson focus:outline-none"
                              />
                            </div>

                            <div>
                              <label
                                htmlFor={`edu-end-${edu.id}`}
                                className="block text-[11px] font-bold text-ink-secondary"
                              >
                                Tahun Lulus / Perkiraan
                              </label>
                              <input
                                id={`edu-end-${edu.id}`}
                                type="text"
                                maxLength={24}
                                value={edu.endYear ?? ""}
                                onChange={(e) =>
                                  updateEducation(edu.id, { endYear: e.target.value || null })
                                }
                                placeholder="2027"
                                className="mt-1 h-10 w-full rounded-xl border border-input-border bg-surface px-3 text-sm text-ink focus:border-crimson focus:outline-none"
                              />
                            </div>
                          </div>

                          {!showGpaBlock ? (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedGpaEduIds((prev) => ({ ...prev, [edu.id]: true }))
                              }
                              className="mt-3 inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-crimson hover:underline"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Tambah IPK &amp; Prestasi Akademik (Opsional)</span>
                            </button>
                          ) : (
                            <div className="mt-3 grid grid-cols-1 gap-3 border-t border-hairline pt-3 sm:grid-cols-2">
                              <div>
                                <div className="flex items-center justify-between">
                                  <label
                                    htmlFor={`edu-gpa-${edu.id}`}
                                    className="block text-[11px] font-bold text-ink-secondary"
                                  >
                                    IPK / Nilai (Opsional)
                                  </label>
                                  <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-crimson">
                                    <input
                                      type="checkbox"
                                      checked={edu.showGpa}
                                      onChange={(e) =>
                                        updateEducation(edu.id, { showGpa: e.target.checked })
                                      }
                                    />
                                    <span>Tampilkan di PDF</span>
                                  </label>
                                </div>
                                <input
                                  id={`edu-gpa-${edu.id}`}
                                  type="text"
                                  maxLength={24}
                                  value={edu.gpa ?? ""}
                                  onChange={(e) =>
                                    updateEducation(edu.id, {
                                      gpa: e.target.value || null,
                                      showGpa: Boolean(e.target.value.trim()) && edu.showGpa,
                                    })
                                  }
                                  placeholder="3.82/4.00"
                                  className="mt-1 h-10 w-full rounded-xl border border-input-border bg-surface px-3 text-sm text-ink focus:border-crimson focus:outline-none"
                                />
                              </div>

                              <div>
                                <label
                                  htmlFor={`edu-ach-${edu.id}`}
                                  className="block text-[11px] font-bold text-ink-secondary"
                                >
                                  Prestasi / Mata Kuliah Relevan
                                </label>
                                <input
                                  id={`edu-ach-${edu.id}`}
                                  type="text"
                                  maxLength={600}
                                  value={edu.achievements ?? ""}
                                  onChange={(e) =>
                                    updateEducation(edu.id, {
                                      achievements: e.target.value || null,
                                    })
                                  }
                                  placeholder="Juara 2 Hackathon Kampus · Asisten Lab Basis Data"
                                  className="mt-1 h-10 w-full rounded-xl border border-input-border bg-surface px-3 text-sm text-ink focus:border-crimson focus:outline-none"
                                />
                              </div>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={addEducation}
                    className="inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-input-border bg-canvas/60 px-4 text-xs font-bold text-crimson transition-colors hover:border-crimson hover:bg-crimson-soft"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Tambah Riwayat Pendidikan Lain</span>
                  </button>
                </section>
              ) : null}

              {/* STEP 5: KEAHLIAN & SARAN OPT-IN AI */}
              {activeStep === "skills" ? (
                <section className="space-y-4" role="tabpanel" aria-label="Keahlian dan Bahasa">
                  <div>
                    <h2 className="text-base font-extrabold text-ink">
                      5. Keahlian Inti, Alat &amp; Bahasa
                    </h2>
                    <p className="mt-0.5 text-xs text-ink-secondary">
                      Ketik lalu tekan Enter atau tanda koma (,) untuk menambahkan item.
                    </p>
                  </div>

                  {/* Technical / Core Skills */}
                  <div>
                    <label
                      htmlFor="builder-skill-input"
                      className="block text-xs font-bold text-ink"
                    >
                      Keahlian Teknis &amp; Kompetensi Utama
                    </label>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {doc.skills.technical.map((skill) => (
                        <span
                          key={skill}
                          className="inline-flex items-center gap-1 rounded-full border border-crimson-border bg-crimson-soft px-2.5 py-1 text-xs font-bold text-crimson"
                        >
                          <span>{skill}</span>
                          <button
                            type="button"
                            onClick={() => removeSkillTag("technical", skill)}
                            aria-label={`Hapus ${skill}`}
                            className="cursor-pointer hover:text-ink"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                    <div className="mt-2 flex gap-2">
                      <input
                        id="builder-skill-input"
                        type="text"
                        value={skillInput}
                        onChange={(e) => setSkillInput(e.target.value)}
                        onKeyDown={(e) =>
                          handleTagInputKeyDown(e, "technical", skillInput, () => setSkillInput(""))
                        }
                        placeholder="Contoh: TypeScript, Analisis Data, Manajemen Inventaris"
                        className="h-10 min-w-0 flex-1 rounded-xl border border-input-border bg-surface px-3 text-sm text-ink focus:border-crimson focus:outline-none"
                      />
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          addSkillTag("technical", skillInput);
                          setSkillInput("");
                        }}
                        className="min-h-[40px]"
                      >
                        Tambah
                      </Button>
                    </div>
                  </div>

                  {/* Tools & Languages */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="builder-tool-input"
                        className="block text-xs font-bold text-ink"
                      >
                        Alat / Software / Framework
                      </label>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {doc.skills.tools.map((tool) => (
                          <span
                            key={tool}
                            className="inline-flex items-center gap-1 rounded-full border border-border bg-canvas px-2.5 py-1 text-xs font-semibold text-ink-secondary"
                          >
                            <span>{tool}</span>
                            <button
                              type="button"
                              onClick={() => removeSkillTag("tools", tool)}
                              aria-label={`Hapus ${tool}`}
                              className="cursor-pointer hover:text-ink"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                      <div className="mt-2 flex gap-2">
                        <input
                          id="builder-tool-input"
                          type="text"
                          value={toolInput}
                          onChange={(e) => setToolInput(e.target.value)}
                          onKeyDown={(e) =>
                            handleTagInputKeyDown(e, "tools", toolInput, () => setToolInput(""))
                          }
                          placeholder="Contoh: PostgreSQL, Excel, Figma"
                          className="h-10 min-w-0 flex-1 rounded-xl border border-input-border bg-surface px-3 text-sm text-ink focus:border-crimson focus:outline-none"
                        />
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            addSkillTag("tools", toolInput);
                            setToolInput("");
                          }}
                          className="min-h-[40px]"
                        >
                          +
                        </Button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="builder-language-input"
                        className="block text-xs font-bold text-ink"
                      >
                        Bahasa Dikuasai
                      </label>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {doc.skills.languages.map((lang) => (
                          <span
                            key={lang}
                            className="inline-flex items-center gap-1 rounded-full border border-border bg-canvas px-2.5 py-1 text-xs font-semibold text-ink-secondary"
                          >
                            <span>{lang}</span>
                            <button
                              type="button"
                              onClick={() => removeSkillTag("languages", lang)}
                              aria-label={`Hapus ${lang}`}
                              className="cursor-pointer hover:text-ink"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                      <div className="mt-2 flex gap-2">
                        <input
                          id="builder-language-input"
                          type="text"
                          value={languageInput}
                          onChange={(e) => setLanguageInput(e.target.value)}
                          onKeyDown={(e) =>
                            handleTagInputKeyDown(e, "languages", languageInput, () =>
                              setLanguageInput(""),
                            )
                          }
                          placeholder="Contoh: Bahasa Indonesia, English (TOEFL 550)"
                          className="h-10 min-w-0 flex-1 rounded-xl border border-input-border bg-surface px-3 text-sm text-ink focus:border-crimson focus:outline-none"
                        />
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            addSkillTag("languages", languageInput);
                            setLanguageInput("");
                          }}
                          className="min-h-[40px]"
                        >
                          +
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Suggested Skills from AI (Opt-in Career Changer Guardrail) */}
                  {doc.skills.suggestedFromAi.length > 0 ? (
                    <div className="rounded-2xl border border-crimson-border bg-crimson-soft p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-extrabold text-crimson">
                          Saran Skill AI untuk Target Posisi (Opsional)
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            updateDoc((prev) => ({
                              ...prev,
                              skills: { ...prev.skills, suggestedFromAi: [] },
                            }))
                          }
                          className="cursor-pointer text-[11px] font-semibold text-ink-muted hover:text-ink"
                        >
                          Abaikan semua
                        </button>
                      </div>
                      <p className="mt-1 text-[11px] text-ink-secondary">
                        Klik hanya jika kamu benar-benar menguasainya agar CV tetap jujur saat
                        wawancara.
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {doc.skills.suggestedFromAi.map((skill) => (
                          <button
                            key={skill}
                            type="button"
                            onClick={() => acceptSuggestedSkill(skill)}
                            className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-full border border-crimson-border bg-surface px-3 text-xs font-bold text-crimson hover:bg-crimson-tint"
                          >
                            <Plus className="h-3 w-3" aria-hidden="true" />
                            <span>{skill}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </section>
              ) : null}

              {/* STEP 6: BAGIAN TAMBAHAN (PROYEK, SERTIFIKASI & RINGKASAN) */}
              {activeStep === "extras" ? (
                <section className="space-y-4" role="tabpanel" aria-label="Bagian Tambahan">
                  <div>
                    <h2 className="text-base font-extrabold text-ink">
                      6. Ringkasan Profil, Proyek &amp; Sertifikasi
                    </h2>
                    <p className="mt-0.5 text-xs text-ink-secondary">
                      Buka bagian di bawah untuk menambahkan ringkasan profil, proyek portofolio,
                      atau sertifikat relevan.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setShowSummaryEditor((prev) => !prev)}
                      className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-border bg-canvas px-3.5 text-xs font-bold text-ink hover:border-crimson"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-crimson" aria-hidden="true" />
                      <span>Ringkasan Profil</span>
                      {showSummaryEditor ? (
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (!showProjectsSection && doc.projects.length === 0) {
                          addProject();
                        } else {
                          setShowProjectsSection((prev) => !prev);
                        }
                      }}
                      className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-border bg-canvas px-3.5 text-xs font-bold text-ink hover:border-crimson"
                    >
                      <FolderGit2 className="h-3.5 w-3.5 text-crimson" aria-hidden="true" />
                      <span>Proyek / Portofolio ({doc.projects.length})</span>
                      {showProjectsSection ? (
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (!showCertificationsSection && doc.certifications.length === 0) {
                          addCertification();
                        } else {
                          setShowCertificationsSection((prev) => !prev);
                        }
                      }}
                      className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-border bg-canvas px-3.5 text-xs font-bold text-ink hover:border-crimson"
                    >
                      <FileCheck2 className="h-3.5 w-3.5 text-crimson" aria-hidden="true" />
                      <span>Sertifikasi ({doc.certifications.length})</span>
                      {showCertificationsSection ? (
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  {/* Summary Drawer */}
                  {showSummaryEditor ? (
                    <div className="rounded-2xl border border-hairline bg-canvas/60 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label
                          htmlFor="builder-summary-text"
                          className="text-xs font-extrabold text-ink"
                        >
                          Ringkasan Profil (2–3 kalimat padat)
                        </label>
                        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-ink-secondary">
                          <input
                            type="checkbox"
                            checked={doc.summary.visible}
                            onChange={(e) =>
                              updateDoc((prev) => ({
                                ...prev,
                                summary: { ...prev.summary, visible: e.target.checked },
                              }))
                            }
                          />
                          <span>Tampilkan di CV</span>
                        </label>
                      </div>
                      <textarea
                        id="builder-summary-text"
                        rows={4}
                        maxLength={1200}
                        value={doc.summary.text}
                        onChange={(e) =>
                          updateDoc((prev) => ({
                            ...prev,
                            summary: {
                              ...prev.summary,
                              text: e.target.value,
                              provenance: "user",
                            },
                          }))
                        }
                        placeholder="Biarkan kosong jika ingin disusun otomatis oleh AI CV Builder dari data pengalaman & keahlianmu."
                        className="mt-2 w-full rounded-xl border border-input-border bg-surface p-3 text-sm leading-relaxed text-ink focus:border-crimson focus:outline-none"
                      />
                    </div>
                  ) : null}

                  {/* Projects Drawer */}
                  {showProjectsSection ? (
                    <div className="space-y-3 border-t border-hairline pt-4">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-extrabold text-ink">
                          Daftar Proyek / Portofolio
                        </p>
                        <button
                          type="button"
                          onClick={addProject}
                          className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-crimson hover:underline"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Tambah Proyek</span>
                        </button>
                      </div>

                      {doc.projects.map((proj, idx) => (
                        <div
                          key={proj.id}
                          className="rounded-2xl border border-hairline bg-canvas/60 p-3.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-extrabold text-ink">
                              Proyek #{idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeProject(proj.id)}
                              aria-label={`Hapus proyek ${idx + 1}`}
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-danger hover:bg-danger-soft"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                          <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            <input
                              type="text"
                              maxLength={160}
                              value={proj.name}
                              onChange={(e) => updateProject(proj.id, { name: e.target.value })}
                              placeholder="Nama Proyek (mis. Aplikasi Pelacak Lamaran)"
                              className="h-10 rounded-xl border border-input-border bg-surface px-3 text-sm text-ink focus:border-crimson focus:outline-none"
                            />
                            <input
                              type="text"
                              maxLength={120}
                              value={proj.role ?? ""}
                              onChange={(e) =>
                                updateProject(proj.id, { role: e.target.value || null })
                              }
                              placeholder="Peran (mis. Fullstack Developer)"
                              className="h-10 rounded-xl border border-input-border bg-surface px-3 text-sm text-ink focus:border-crimson focus:outline-none"
                            />
                          </div>
                          <textarea
                            rows={2}
                            maxLength={2000}
                            value={proj.rawNotes}
                            onChange={(e) => updateProject(proj.id, { rawNotes: e.target.value })}
                            placeholder="Apa masalahnya, teknologi/alat yang dipakai, dan hasilnya?"
                            className="mt-2.5 w-full rounded-xl border border-input-border bg-surface p-2.5 text-sm text-ink focus:border-crimson focus:outline-none"
                          />
                          {proj.bullets.length > 0 ? (
                            <div className="mt-2.5 space-y-2 border-t border-hairline pt-2.5">
                              {proj.bullets.map((b) => (
                                <div key={b.id} className="flex items-start gap-2">
                                  <textarea
                                    rows={2}
                                    maxLength={400}
                                    value={b.text}
                                    onChange={(e) =>
                                      updateProject(proj.id, {
                                        bullets: proj.bullets.map((item) =>
                                          item.id === b.id
                                            ? {
                                                ...item,
                                                text: e.target.value,
                                                verifiedByUser: !PLACEHOLDER_REGEX.test(
                                                  e.target.value,
                                                ),
                                                provenance: PLACEHOLDER_REGEX.test(e.target.value)
                                                  ? "ai_needs_review"
                                                  : "user",
                                              }
                                            : item,
                                        ),
                                      })
                                    }
                                    className="min-w-0 flex-1 rounded-lg border border-hairline bg-surface p-2 text-xs text-ink focus:border-crimson focus:outline-none"
                                  />
                                </div>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : null}

                  {/* Certifications Drawer */}
                  {showCertificationsSection ? (
                    <div className="space-y-3 border-t border-hairline pt-4">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-extrabold text-ink">
                          Sertifikasi &amp; Pelatihan
                        </p>
                        <button
                          type="button"
                          onClick={addCertification}
                          className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-crimson hover:underline"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Tambah Sertifikasi</span>
                        </button>
                      </div>

                      {doc.certifications.map((cert) => (
                        <div
                          key={cert.id}
                          className="grid grid-cols-1 gap-2 rounded-2xl border border-hairline bg-canvas/60 p-3 sm:grid-cols-12"
                        >
                          <input
                            type="text"
                            maxLength={180}
                            value={cert.name}
                            onChange={(e) => updateCertification(cert.id, { name: e.target.value })}
                            placeholder="Nama Sertifikat / Kursus"
                            className="h-10 rounded-xl border border-input-border bg-surface px-3 text-sm text-ink sm:col-span-6"
                          />
                          <input
                            type="text"
                            maxLength={140}
                            value={cert.issuer ?? ""}
                            onChange={(e) =>
                              updateCertification(cert.id, { issuer: e.target.value || null })
                            }
                            placeholder="Penerbit (Dicoding, BNSP)"
                            className="h-10 rounded-xl border border-input-border bg-surface px-3 text-sm text-ink sm:col-span-3"
                          />
                          <input
                            type="text"
                            maxLength={24}
                            value={cert.year ?? ""}
                            onChange={(e) =>
                              updateCertification(cert.id, { year: e.target.value || null })
                            }
                            placeholder="2025"
                            className="h-10 rounded-xl border border-input-border bg-surface px-3 text-sm text-ink sm:col-span-2"
                          />
                          <button
                            type="button"
                            onClick={() => removeCertification(cert.id)}
                            aria-label="Hapus sertifikasi"
                            className="inline-flex h-10 cursor-pointer items-center justify-center rounded-lg text-danger hover:bg-danger-soft sm:col-span-1"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </section>
              ) : null}

              {/* Step Navigation Row */}
              <div className="flex items-center justify-between gap-2 border-t border-hairline pt-4">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={activeStepIndex <= 0}
                  onClick={() => {
                    const prev = builderSteps[activeStepIndex - 1];
                    if (prev) setActiveStep(prev.id);
                  }}
                  className="min-h-[40px]"
                >
                  <span>&larr; Sebelumnya</span>
                </Button>
                <span className="text-xs font-bold text-ink-muted">
                  Langkah <span className="tnum-strict text-ink">{activeStepIndex + 1}</span> /{" "}
                  <span className="tnum-strict">{builderSteps.length}</span>
                </span>
                <Button
                  variant="dark"
                  size="sm"
                  disabled={activeStepIndex >= builderSteps.length - 1}
                  onClick={() => {
                    const next = builderSteps[activeStepIndex + 1];
                    if (next) setActiveStep(next.id);
                  }}
                  className="min-h-[40px]"
                >
                  <span>Lanjut &rarr;</span>
                </Button>
              </div>

              {/* Obsidian AI Generate CTA Card */}
              <section className="bg-obsidian-surface rounded-2xl border border-obsidian-700 p-4 text-white shadow-proof tablet:p-5">
                <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-extrabold uppercase tracking-wide text-crimson-border">
                      Langkah Utama AI CV Builder
                    </p>
                    <h3 className="mt-1 text-sm font-extrabold text-white tablet:text-base">
                      Sempurnakan Poin &amp; Ringkasan Bergaya Rekruter
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-cream/80">
                      AI memoles catatan mentahmu tanpa mengarang fakta. Jika gagal,{" "}
                      <strong className="text-white">{cvBuilderCost} kredit</strong> otomatis
                      kembali. Kapasitas:{" "}
                      <span className="tnum-strict font-bold text-cream">
                        {totalInputChars.toLocaleString("id-ID")}
                      </span>{" "}
                      / {MAX_BUILDER_INPUT_CHARS.toLocaleString("id-ID")} kar.
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-col gap-2 sm:items-end">
                    <Button
                      variant="primary"
                      size="lg"
                      disabled={Boolean(aiDisabledMessage) || isGeneratingAi || isSavingManual}
                      onClick={handleOpenGenerateConfirm}
                      className="min-h-[46px] w-full sm:w-auto"
                    >
                      {isGeneratingAi ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Wand2 className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>
                        {isGeneratingAi
                          ? "Menyusun CV dengan AI..."
                          : `Susun CV AI (-${cvBuilderCost} Kredit)`}
                      </span>
                    </Button>

                    <button
                      type="button"
                      disabled={isSavingManual || isGeneratingAi}
                      onClick={() => void handleSaveManual()}
                      className="inline-flex min-h-[32px] cursor-pointer items-center justify-center text-xs font-semibold text-cream/80 underline-offset-4 hover:text-white hover:underline"
                    >
                      <span>Atau Simpan Mode Manual (0 Kredit)</span>
                    </button>
                  </div>
                </div>
              </section>
            </div>
          </div>

          {/* ZONE 3: Right Live A4 Artboard Preview (desktop only) */}
          <aside
            aria-label="Live Preview Dokumen CV A4"
            className="hidden min-w-0 flex-col space-y-4 bg-[#EBEDF1] p-4 desktop:flex"
          >
            {renderHygieneMeter()}

            <CvBuilderAtsPreview
              document={doc}
              onHighlightUnverified={() => {
                setActiveStep("experience");
                window.setTimeout(() => {
                  firstUnverifiedRef.current?.scrollIntoView({
                    behavior: "smooth",
                    block: "center",
                  });
                }, 80);
              }}
            />

            {savedCv ? (
              <Link
                href="/jobs?sort=match_desc"
                className={buttonVariants({
                  variant: "soft",
                  size: "md",
                  className: "min-h-[44px] w-full justify-between",
                })}
              >
                <span>Lihat Lowongan Paling Cocok (45/35/20)</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
            ) : null}
          </aside>
        </div>

        {/* Unified Bottom Studio Footer Bar */}
        <div
          role="status"
          aria-label="Status Kanvas Dokumen CV"
          className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline bg-surface px-4 py-2.5 text-[11px] font-semibold text-ink-secondary tablet:px-5"
        >
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E6EB] bg-[#F3F4F6] px-2.5 py-0.5 font-bold text-ink">
              <span className="h-2 w-2 rounded-full bg-match-bright" aria-hidden="true" />
              <span>
                Est.{" "}
                {lintReport.estimatedPages <= 1
                  ? "1 halaman"
                  : `${Math.ceil(lintReport.estimatedPages)} halaman`}
              </span>
            </span>
            <span className="font-bold text-ink">A4 Portrait (210 &times; 297 mm)</span>
          </div>
          <div className="flex items-center gap-2">
            <span>1-Kolom ATS-Readable</span>
            <span aria-hidden="true">&middot;</span>
            <span>Hasil PDF Persis Pratinjau</span>
          </div>
        </div>
      </section>

      {/* Mobile Floating Obsidian Preview CV A4 FAB (< desktop) */}
      <button
        type="button"
        onClick={() => setPreviewSheetOpen(true)}
        aria-label="Buka pratinjau live CV A4"
        className="fixed right-4 bottom-20 z-40 inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full border border-obsidian-700 bg-obsidian px-4 py-2.5 text-xs font-extrabold text-cream shadow-fab transition-transform hover:bg-obsidian-800 active:scale-95 desktop:hidden"
      >
        <Eye className="h-4 w-4 text-crimson-border" aria-hidden="true" />
        <span>Preview CV A4</span>
        <span className="rounded-full bg-crimson px-2 py-0.5 text-[10px] font-extrabold text-white">
          <span className="tnum-strict">{lintReport.overallScore}</span>/100
        </span>
      </button>

      {/* Mobile Live A4 Preview BottomSheet */}
      <BottomSheet
        open={previewSheetOpen}
        onClose={() => setPreviewSheetOpen(false)}
        title="Pratinjau Live CV A4"
        subtitle={`${activeTemplateLabel} · 1-Kolom ATS (210 × 297 mm)`}
        footer={
          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              size="md"
              disabled={isDownloadingPdf}
              onClick={() => void handleDownloadPdf()}
              className="min-h-[44px] flex-1"
            >
              {isDownloadingPdf ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Unduh PDF A4 (0 Kredit)</span>
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {renderHygieneMeter()}
          <div className="rounded-xl border border-hairline bg-canvas p-2.5">
            {renderLayoutControls()}
          </div>
          <CvBuilderAtsPreview
            document={doc}
            onHighlightUnverified={() => {
              setPreviewSheetOpen(false);
              setActiveStep("experience");
              window.setTimeout(() => {
                firstUnverifiedRef.current?.scrollIntoView({
                  behavior: "smooth",
                  block: "center",
                });
              }, 80);
            }}
          />
        </div>
      </BottomSheet>

      {/* Credit Confirmation Dialog */}
      <CreditConfirmDialog
        open={confirmOpen}
        title="Konfirmasi AI CV Builder ATS"
        description={`AI akan menyusun ringkasan profil & poin pengalaman bergaya ATS tanpa mengarang fakta (${doc.language === "en" ? "Bahasa Inggris" : "Bahasa Indonesia"}). Edit manual, ganti 3 template, dan unduh PDF berikutnya 0 kredit. Jika layanan AI error, kredit dikembalikan otomatis.`}
        costCredits={cvBuilderCost}
        currentBalance={creditBalance}
        confirmLabel={
          cvBuilderCost > 0 ? `Susun Sekarang (-${cvBuilderCost} Kredit)` : "Susun Sekarang"
        }
        isSubmitting={isGeneratingAi}
        onConfirm={() => void executeAiGenerate()}
        onClose={() => {
          if (!isGeneratingAi) {
            setConfirmOpen(false);
          }
        }}
      />
    </div>
  );
}
