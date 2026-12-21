"use client";

import type { CategoryCluster, EmploymentType, ExperienceLevel, WorkMode } from "@lamarin/db";
import { CREDIT_COSTS } from "@lamarin/db/credits";
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle2,
  Coins,
  Compass,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  KeyRound,
  Laptop,
  Lock,
  Mail,
  MapPin,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  Wallet,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type KeyboardEvent, type SyntheticEvent, useEffect, useMemo, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { cn } from "@/components/ui/cn";
import { Monogram } from "@/components/ui/Monogram";
import { SignOutButton } from "@/components/ui/SignOutButton";
import { SmartScrollRail } from "@/components/ui/SmartScrollRail";
import {
  buildCatalogQueryString,
  buildPreferenceCatalogQuery,
  CATEGORY_CLUSTERS,
  CLUSTER_META,
  EMPLOYMENT_TYPE_LABELS,
  EMPLOYMENT_TYPES,
  EXPERIENCE_LEVEL_LABELS,
  normalizeSelectableExperienceLevels,
  SELECTABLE_EXPERIENCE_LEVELS,
  WORK_MODE_LABELS,
  WORK_MODES,
} from "@/lib/catalog/format";
import { CREDITS_UPDATED_EVENT, dispatchCreditsUpdated } from "@/lib/credits/client";
import type { ProfileOverviewDto, ProfileSettingsClientDto } from "@/lib/profile/overview";
import { isValidEmail, MIN_PASSWORD_LENGTH } from "@/lib/validation/auth";
import {
  MAX_PREFERRED_ROLES,
  MAX_PREFERRED_SALARY_IDR,
  MIN_PREFERRED_SALARY_IDR,
} from "@/lib/validation/profile";

export type ProfileTab = "profil" | "preferensi" | "keamanan" | "privasi";

export type EmailChangeQueryStatus = "step1" | "updated" | "error" | null;

export interface ProfileWorkspaceProps {
  initialOverview: ProfileOverviewDto;
  initialTab?: ProfileTab;
  initialEmailChangeStatus?: EmailChangeQueryStatus;
  costs?: {
    CV_REVIEW: number;
    CV_BUILDER?: number;
    NL_SEARCH: number;
    DEEP_MATCH: number;
  };
}

interface ApiErrorPayload {
  error?: {
    message?: unknown;
  };
}

interface PatchProfileApiResponse extends ApiErrorPayload {
  data?: {
    profile?: ProfileSettingsClientDto;
    matchesRecalculated?: boolean;
    profileMissionBonus?: number;
    creditBalance?: number;
  };
}

interface PasswordChangeApiResponse extends ApiErrorPayload {
  data?: {
    updated?: boolean;
    hadPasswordProvider?: boolean;
    hasPasswordProvider?: boolean;
    otherSessionsRevoked?: boolean;
  };
}

interface EmailChangeApiResponse extends ApiErrorPayload {
  data?: {
    pendingEmail?: string;
    message?: string;
  };
}

interface RevokeSessionsApiResponse extends ApiErrorPayload {
  data?: {
    revoked?: boolean;
  };
}

interface DeleteCvApiResponse extends ApiErrorPayload {
  data?: {
    deletedCvCount?: number;
    deletedStorageFilesCount?: number;
  };
}

const POPULAR_CITIES = [
  "Jakarta",
  "Bandung",
  "Surabaya",
  "Yogyakarta",
  "Tangerang",
  "Semarang",
] as const;

const ROLE_SUGGESTIONS_BY_CLUSTER: Readonly<Record<CategoryCluster, readonly string[]>> = {
  "software-it": [
    "Backend Engineer",
    "Frontend Developer",
    "Fullstack Developer",
    "QA Engineer",
    "Mobile Developer",
  ],
  "data-analytics": ["Data Analyst", "Business Intelligence", "Data Scientist", "Data Engineer"],
  "uiux-design": ["UI/UX Designer", "Product Designer", "UX Researcher", "Graphic Designer"],
  "digital-marketing": [
    "Digital Marketing",
    "Social Media Specialist",
    "SEO Specialist",
    "Content Creator",
  ],
  "product-ops": [
    "Product Manager",
    "Business Operations",
    "Project Coordinator",
    "Business Analyst",
  ],
  "finance-admin": ["Accounting Staff", "Finance & Tax", "Financial Analyst", "Admin Operasional"],
};

const DEFAULT_ROLE_SUGGESTIONS = [
  "Backend Engineer",
  "Frontend Developer",
  "UI/UX Designer",
  "Data Analyst",
  "Digital Marketing",
  "Product Manager",
  "Finance & Accounting",
] as const;

const SALARY_QUICK_PRESETS = [
  { label: "Rp 3 jt", value: 3_000_000 },
  { label: "Rp 5 jt", value: 5_000_000 },
  { label: "Rp 7 jt", value: 7_000_000 },
  { label: "Rp 10 jt", value: 10_000_000 },
  { label: "Rp 15 jt", value: 15_000_000 },
] as const;

function formatRupiahDisplay(amount: number): string {
  return `Rp ${new Intl.NumberFormat("id-ID").format(amount)}`;
}

const SECTION_TABS: ReadonlyArray<{
  id: ProfileTab;
  label: string;
  description: string;
  icon: typeof User;
}> = [
  {
    id: "profil",
    label: "Profil & Akun",
    description: "Nama tampilan dan email masuk",
    icon: User,
  },
  {
    id: "preferensi",
    label: "Preferensi Lowongan",
    description: "Posisi, tipe kerja, kota, gaji, dan bidang",
    icon: Briefcase,
  },
  {
    id: "keamanan",
    label: "Keamanan & Kata Sandi",
    description: "Ubah kata sandi dan kelola sesi",
    icon: KeyRound,
  },
  {
    id: "privasi",
    label: "Privasi & Data CV",
    description: "Arsip CV tersimpan dan kontrol hapus",
    icon: ShieldCheck,
  },
];

function extractApiErrorMessage(payload: unknown, fallback: string): string {
  if (
    payload &&
    typeof payload === "object" &&
    "error" in payload &&
    payload.error &&
    typeof payload.error === "object" &&
    "message" in payload.error &&
    typeof payload.error.message === "string" &&
    payload.error.message.trim().length > 0
  ) {
    return payload.error.message;
  }
  return fallback;
}

function formatDateId(isoString: string): string {
  const parsed = Date.parse(isoString);
  if (Number.isNaN(parsed)) {
    return "Baru saja";
  }
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(parsed));
}

function buildEmailChangeBannerFromStatus(
  status: EmailChangeQueryStatus,
): { tone: "amber" | "match" | "danger"; message: string } | null {
  if (status === "step1") {
    return {
      tone: "amber",
      message:
        "Konfirmasi tahap pertama diterima. Sekarang klik tautan konfirmasi di inbox email barumu untuk menyelesaikan perubahan.",
    };
  }
  if (status === "updated") {
    return {
      tone: "match",
      message: "Alamat email akunmu berhasil diperbarui dan sudah aktif digunakan.",
    };
  }
  if (status === "error") {
    return {
      tone: "danger",
      message:
        "Tautan konfirmasi perubahan email sudah kedaluwarsa atau tidak valid. Silakan kirim ulang permintaan ganti email.",
    };
  }
  return null;
}

export function ProfileWorkspace({
  initialOverview,
  initialTab = "profil",
  initialEmailChangeStatus = null,
  costs = CREDIT_COSTS,
}: ProfileWorkspaceProps) {
  const router = useRouter();
  const [overview, setOverview] = useState<ProfileOverviewDto>(initialOverview);
  const [activeTab, setActiveTab] = useState<ProfileTab>(initialTab);

  // Profile identity state
  const [fullNameInput, setFullNameInput] = useState<string>(
    initialOverview.profile.fullName ?? "",
  );
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{
    tone: "match" | "danger";
    message: string;
  } | null>(null);

  // Email change state
  const [newEmailInput, setNewEmailInput] = useState("");
  const [emailCurrentPassword, setEmailCurrentPassword] = useState("");
  const [showEmailCurrentPassword, setShowEmailCurrentPassword] = useState(false);
  const [isChangingEmail, setIsChangingEmail] = useState(false);
  const [emailFeedback, setEmailFeedback] = useState<{
    tone: "match" | "amber" | "danger";
    message: string;
  } | null>(() => buildEmailChangeBannerFromStatus(initialEmailChangeStatus));

  // Job preferences state
  const [preferredRolesInput, setPreferredRolesInput] = useState<string[]>(
    initialOverview.profile.preferredRoles,
  );
  const [roleDraftInput, setRoleDraftInput] = useState<string>("");
  const [roleDraftError, setRoleDraftError] = useState<string | null>(null);
  const [preferredEmploymentTypesInput, setPreferredEmploymentTypesInput] = useState<
    EmploymentType[]
  >(initialOverview.profile.preferredEmploymentTypes);
  const [preferredExperienceLevelsInput, setPreferredExperienceLevelsInput] = useState<
    ExperienceLevel[]
  >(() => normalizeSelectableExperienceLevels(initialOverview.profile.preferredExperienceLevels));
  const [preferredCityInput, setPreferredCityInput] = useState<string>(
    initialOverview.profile.preferredCity ?? "",
  );
  const [preferredWorkModeInput, setPreferredWorkModeInput] = useState<WorkMode | null>(
    initialOverview.profile.preferredWorkMode,
  );
  const [preferredClustersInput, setPreferredClustersInput] = useState<CategoryCluster[]>(
    initialOverview.profile.preferredClusters,
  );
  const [preferredSalaryMinInput, setPreferredSalaryMinInput] = useState<string>(
    initialOverview.profile.preferredSalaryMin !== null
      ? String(initialOverview.profile.preferredSalaryMin)
      : "",
  );
  const [preferSalaryDisclosedInput, setPreferSalaryDisclosedInput] = useState<boolean>(
    initialOverview.profile.preferSalaryDisclosed,
  );
  const [isSavingPrefs, setIsSavingPrefs] = useState(false);
  const [prefsFeedback, setPrefsFeedback] = useState<{
    tone: "match" | "danger";
    message: string;
  } | null>(null);

  // Password change state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{
    tone: "match" | "danger";
    message: string;
  } | null>(null);

  // Session revocation state
  const [isRevokingSessions, setIsRevokingSessions] = useState(false);
  const [sessionFeedback, setSessionFeedback] = useState<{
    tone: "match" | "danger";
    message: string;
  } | null>(null);

  // CV privacy delete state
  const [confirmDeleteCvOpen, setConfirmDeleteCvOpen] = useState(false);
  const [isDeletingCv, setIsDeletingCv] = useState(false);
  const [cvDeleteFeedback, setCvDeleteFeedback] = useState<{
    tone: "match" | "danger";
    message: string;
  } | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const rawHash = window.location.hash;
    if (!rawHash || rawHash.length <= 1) {
      return;
    }
    const hashParams = new URLSearchParams(rawHash.slice(1));
    const hashMessage = hashParams.get("message");
    const hashError = hashParams.get("error_description") ?? hashParams.get("error");
    if (hashMessage) {
      setEmailFeedback({
        tone: "amber",
        message:
          "Konfirmasi tahap pertama diterima. Sekarang klik tautan konfirmasi di inbox email barumu untuk menyelesaikan perubahan.",
      });
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
    } else if (hashError) {
      setEmailFeedback({
        tone: "danger",
        message:
          "Tautan konfirmasi perubahan email sudah kedaluwarsa atau tidak valid. Silakan coba kirim ulang.",
      });
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
    }
  }, []);

  const displayName = useMemo(() => {
    const trimmed = overview.profile.fullName?.trim();
    return trimmed && trimmed.length > 0 ? trimmed : overview.profile.email;
  }, [overview.profile.fullName, overview.profile.email]);

  const normalizedSavedExperienceLevels = useMemo(
    () => normalizeSelectableExperienceLevels(overview.profile.preferredExperienceLevels),
    [overview.profile.preferredExperienceLevels],
  );

  const hasSavedPreferences = Boolean(
    overview.profile.preferredCity ||
      overview.profile.preferredWorkMode ||
      overview.profile.preferredClusters.length > 0 ||
      overview.profile.preferredRoles.length > 0 ||
      overview.profile.preferredEmploymentTypes.length > 0 ||
      normalizedSavedExperienceLevels.length > 0 ||
      overview.profile.preferredSalaryMin !== null ||
      overview.profile.preferSalaryDisclosed,
  );

  const savedPreferencesCatalogHref = useMemo(() => {
    if (!hasSavedPreferences) {
      return "/jobs";
    }
    const { query: prefQuery } = buildPreferenceCatalogQuery({
      preferredCity: overview.profile.preferredCity,
      preferredWorkMode: overview.profile.preferredWorkMode,
      preferredClusters: overview.profile.preferredClusters,
      preferredRoles: overview.profile.preferredRoles,
      preferredEmploymentTypes: overview.profile.preferredEmploymentTypes,
      preferredExperienceLevels: normalizedSavedExperienceLevels,
      preferSalaryDisclosed: overview.profile.preferSalaryDisclosed,
    });
    const qs = buildCatalogQueryString(prefQuery, { includeCursor: false });
    return qs ? `/jobs?${qs}` : "/jobs";
  }, [hasSavedPreferences, normalizedSavedExperienceLevels, overview.profile]);

  const roleSuggestions = useMemo(() => {
    const selectedLower = new Set(preferredRolesInput.map((item) => item.toLowerCase()));
    const pool =
      preferredClustersInput.length > 0
        ? preferredClustersInput.flatMap((cluster) => ROLE_SUGGESTIONS_BY_CLUSTER[cluster] ?? [])
        : [...DEFAULT_ROLE_SUGGESTIONS];

    const seen = new Set<string>();
    const available: string[] = [];
    for (const candidate of pool) {
      const lower = candidate.toLowerCase();
      if (selectedLower.has(lower) || seen.has(lower)) {
        continue;
      }
      seen.add(lower);
      available.push(candidate);
      if (available.length >= 6) {
        break;
      }
    }
    return available;
  }, [preferredClustersInput, preferredRolesInput]);

  const parsedSalaryPreview = useMemo(() => {
    const digitsOnly = preferredSalaryMinInput.replace(/[^0-9]/g, "");
    if (!digitsOnly) {
      return null;
    }
    const num = Number(digitsOnly);
    return Number.isSafeInteger(num) && num > 0 ? num : null;
  }, [preferredSalaryMinInput]);

  const hasPasswordProvider = overview.auth.hasPasswordProvider;
  const hasGoogleProvider = overview.auth.providers.includes("google");
  const pendingEmail = overview.auth.pendingEmail ?? null;

  function handleTabChange(nextTab: ProfileTab) {
    setActiveTab(nextTab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (nextTab === "profil") {
        url.searchParams.delete("tab");
      } else {
        url.searchParams.set("tab", nextTab);
      }
      url.searchParams.delete("email_change");
      const nextSearch = url.searchParams.toString();
      window.history.replaceState(
        null,
        "",
        nextSearch ? `${url.pathname}?${nextSearch}` : url.pathname,
      );
    }
  }

  async function handleSaveProfileIdentity(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSavingProfile) {
      return;
    }

    const trimmedName = fullNameInput.trim();
    if (trimmedName.length > 120) {
      setProfileFeedback({
        tone: "danger",
        message: "Nama lengkap maksimal 120 karakter.",
      });
      return;
    }

    setIsSavingProfile(true);
    setProfileFeedback(null);

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: trimmedName.length > 0 ? trimmedName : null,
        }),
      });
      const json = (await res.json().catch(() => null)) as PatchProfileApiResponse | null;
      if (!res.ok || !json?.data?.profile) {
        setProfileFeedback({
          tone: "danger",
          message: extractApiErrorMessage(json, "Gagal menyimpan perubahan profil akun."),
        });
        return;
      }

      const updatedProfile = json.data.profile;
      const nextBalance =
        typeof json.data.creditBalance === "number" ? json.data.creditBalance : undefined;
      if (nextBalance !== undefined) {
        dispatchCreditsUpdated(nextBalance);
      }
      setOverview((prev) => ({
        ...prev,
        profile: updatedProfile,
        ...(nextBalance !== undefined ? { creditBalance: nextBalance } : {}),
      }));
      setFullNameInput(updatedProfile.fullName ?? "");
      const bonusNote =
        json.data.profileMissionBonus && json.data.profileMissionBonus > 0
          ? ` Selamat! Misi Lengkapi Profil selesai (+${json.data.profileMissionBonus} kredit).`
          : "";
      setProfileFeedback({
        tone: "match",
        message: `Nama tampilan akun berhasil diperbarui.${bonusNote}`,
      });
      router.refresh();
    } catch {
      setProfileFeedback({
        tone: "danger",
        message: "Koneksi terputus saat menyimpan perubahan profil.",
      });
    } finally {
      setIsSavingProfile(false);
    }
  }

  async function handleRequestEmailChange(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isChangingEmail) {
      return;
    }

    const normalizedEmail = newEmailInput.trim().toLowerCase();
    if (!isValidEmail(normalizedEmail)) {
      setEmailFeedback({
        tone: "danger",
        message: "Masukkan alamat email baru dengan format yang valid.",
      });
      return;
    }

    if (normalizedEmail === overview.profile.email.trim().toLowerCase()) {
      setEmailFeedback({
        tone: "danger",
        message: "Alamat email baru harus berbeda dari alamat email saat ini.",
      });
      return;
    }

    if (hasPasswordProvider && emailCurrentPassword.length === 0) {
      setEmailFeedback({
        tone: "danger",
        message: "Masukkan kata sandi saat ini untuk memverifikasi perubahan email.",
      });
      return;
    }

    setIsChangingEmail(true);
    setEmailFeedback(null);

    try {
      const res = await fetch("/api/profile/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          newEmail: normalizedEmail,
          ...(hasPasswordProvider ? { currentPassword: emailCurrentPassword } : {}),
        }),
      });
      const json = (await res.json().catch(() => null)) as EmailChangeApiResponse | null;

      if (!res.ok || !json?.data) {
        setEmailFeedback({
          tone: "danger",
          message: extractApiErrorMessage(json, "Gagal mengirim tautan konfirmasi ganti email."),
        });
        return;
      }

      const nextPending = json.data.pendingEmail ?? normalizedEmail;
      setOverview((prev) => ({
        ...prev,
        auth: {
          ...prev.auth,
          pendingEmail: nextPending,
        },
      }));
      setNewEmailInput("");
      setEmailCurrentPassword("");
      setEmailFeedback({
        tone: "amber",
        message:
          json.data.message ??
          "Tautan konfirmasi telah dikirim. Periksa inbox email lama dan email barumu.",
      });
    } catch {
      setEmailFeedback({
        tone: "danger",
        message: "Koneksi terputus saat mengirim permintaan ganti email.",
      });
    } finally {
      setIsChangingEmail(false);
    }
  }

  async function savePreferencesPayload(payload: {
    preferredCity: string | null;
    preferredWorkMode: WorkMode | null;
    preferredClusters: CategoryCluster[];
    preferredRoles: string[];
    preferredEmploymentTypes: EmploymentType[];
    preferredExperienceLevels: ExperienceLevel[];
    preferredSalaryMin: number | null;
    preferSalaryDisclosed: boolean;
  }) {
    setIsSavingPrefs(true);
    setPrefsFeedback(null);

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => null)) as PatchProfileApiResponse | null;

      if (!res.ok || !json?.data?.profile) {
        setPrefsFeedback({
          tone: "danger",
          message: extractApiErrorMessage(json, "Gagal menyimpan preferensi lowongan."),
        });
        return;
      }

      const updatedProfile = json.data.profile;
      const nextBalance =
        typeof json.data.creditBalance === "number" ? json.data.creditBalance : undefined;
      if (nextBalance !== undefined) {
        dispatchCreditsUpdated(nextBalance);
      }
      setOverview((prev) => ({
        ...prev,
        profile: updatedProfile,
        ...(nextBalance !== undefined ? { creditBalance: nextBalance } : {}),
      }));
      setPreferredCityInput(updatedProfile.preferredCity ?? "");
      setPreferredWorkModeInput(updatedProfile.preferredWorkMode);
      setPreferredClustersInput(updatedProfile.preferredClusters);
      setPreferredRolesInput(updatedProfile.preferredRoles);
      setPreferredEmploymentTypesInput(updatedProfile.preferredEmploymentTypes);
      setPreferredExperienceLevelsInput(
        normalizeSelectableExperienceLevels(updatedProfile.preferredExperienceLevels),
      );
      setPreferredSalaryMinInput(
        updatedProfile.preferredSalaryMin !== null ? String(updatedProfile.preferredSalaryMin) : "",
      );
      setPreferSalaryDisclosedInput(updatedProfile.preferSalaryDisclosed);

      const recalculatedNote = json.data.matchesRecalculated
        ? " Skor kecocokan CV aktifmu sudah diperbarui otomatis."
        : "";
      const bonusNote =
        json.data.profileMissionBonus && json.data.profileMissionBonus > 0
          ? ` Bonus misi Lengkapi Profil +${json.data.profileMissionBonus} kredit masuk ke dompetmu!`
          : "";
      setPrefsFeedback({
        tone: "match",
        message: `Preferensi lowongan tersimpan.${recalculatedNote}${bonusNote}`,
      });
    } catch {
      setPrefsFeedback({
        tone: "danger",
        message: "Koneksi terputus saat menyimpan preferensi lowongan.",
      });
    } finally {
      setIsSavingPrefs(false);
    }
  }

  function tryAddPreferredRole(rawRole: string): boolean {
    const cleaned = rawRole.replace(/\s+/g, " ").trim().slice(0, 60);
    if (cleaned.length < 2) {
      setRoleDraftError("Nama posisi minimal 2 karakter.");
      return false;
    }
    if (preferredRolesInput.some((item) => item.toLowerCase() === cleaned.toLowerCase())) {
      setRoleDraftError("Posisi tersebut sudah ada di daftar targetmu.");
      return false;
    }
    if (preferredRolesInput.length >= MAX_PREFERRED_ROLES) {
      setRoleDraftError(`Maksimal ${MAX_PREFERRED_ROLES} target posisi dapat disimpan.`);
      return false;
    }
    setPreferredRolesInput((prev) => [...prev, cleaned]);
    setRoleDraftInput("");
    setRoleDraftError(null);
    return true;
  }

  function handleRoleDraftKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      if (roleDraftInput.trim().length > 0) {
        tryAddPreferredRole(roleDraftInput);
      }
    }
  }

  function handleRemovePreferredRole(roleToRemove: string) {
    setPreferredRolesInput((prev) => prev.filter((item) => item !== roleToRemove));
    setRoleDraftError(null);
  }

  function handleToggleEmploymentType(type: EmploymentType) {
    setPreferredEmploymentTypesInput((prev) =>
      prev.includes(type) ? prev.filter((item) => item !== type) : [...prev, type],
    );
  }

  function handleToggleExperienceLevel(level: ExperienceLevel) {
    setPreferredExperienceLevelsInput((prev) =>
      prev.includes(level) ? prev.filter((item) => item !== level) : [...prev, level],
    );
  }

  async function handleSavePreferences(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSavingPrefs) {
      return;
    }

    const trimmedDraft = roleDraftInput.replace(/\s+/g, " ").trim();
    let effectiveRoles = [...preferredRolesInput];

    if (trimmedDraft.length > 0) {
      if (trimmedDraft.length < 2) {
        setRoleDraftError("Nama posisi minimal 2 karakter.");
        return;
      }
      if (!effectiveRoles.some((item) => item.toLowerCase() === trimmedDraft.toLowerCase())) {
        if (effectiveRoles.length >= MAX_PREFERRED_ROLES) {
          setRoleDraftError(`Maksimal ${MAX_PREFERRED_ROLES} target posisi dapat disimpan.`);
          return;
        }
        effectiveRoles = [...effectiveRoles, trimmedDraft.slice(0, 60)];
        setPreferredRolesInput(effectiveRoles);
      }
      setRoleDraftInput("");
      setRoleDraftError(null);
    }

    const trimmedCity = preferredCityInput.trim();
    if (trimmedCity.length > 80) {
      setPrefsFeedback({
        tone: "danger",
        message: "Nama kota preferensi maksimal 80 karakter.",
      });
      return;
    }

    const salaryRaw = preferredSalaryMinInput.trim();
    let salaryMinValue: number | null = null;
    if (salaryRaw.length > 0) {
      const parsedSalary = Number(salaryRaw.replace(/[^0-9]/g, ""));
      if (
        !Number.isInteger(parsedSalary) ||
        parsedSalary < MIN_PREFERRED_SALARY_IDR ||
        parsedSalary > MAX_PREFERRED_SALARY_IDR
      ) {
        setPrefsFeedback({
          tone: "danger",
          message: `Target gaji bulanan harus antara ${formatRupiahDisplay(MIN_PREFERRED_SALARY_IDR)} dan ${formatRupiahDisplay(MAX_PREFERRED_SALARY_IDR)}.`,
        });
        return;
      }
      salaryMinValue = parsedSalary;
    }

    await savePreferencesPayload({
      preferredCity: trimmedCity.length > 0 ? trimmedCity : null,
      preferredWorkMode: preferredWorkModeInput,
      preferredClusters: preferredClustersInput,
      preferredRoles: effectiveRoles,
      preferredEmploymentTypes: preferredEmploymentTypesInput,
      preferredExperienceLevels: normalizeSelectableExperienceLevels(
        preferredExperienceLevelsInput,
      ),
      preferredSalaryMin: salaryMinValue,
      preferSalaryDisclosed: preferSalaryDisclosedInput,
    });
  }

  async function handleResetPreferences() {
    if (isSavingPrefs) {
      return;
    }
    setPreferredCityInput("");
    setPreferredWorkModeInput(null);
    setPreferredClustersInput([]);
    setPreferredRolesInput([]);
    setRoleDraftInput("");
    setRoleDraftError(null);
    setPreferredEmploymentTypesInput([]);
    setPreferredExperienceLevelsInput([]);
    setPreferredSalaryMinInput("");
    setPreferSalaryDisclosedInput(false);
    await savePreferencesPayload({
      preferredCity: null,
      preferredWorkMode: null,
      preferredClusters: [],
      preferredRoles: [],
      preferredEmploymentTypes: [],
      preferredExperienceLevels: [],
      preferredSalaryMin: null,
      preferSalaryDisclosed: false,
    });
  }

  function handleToggleCluster(cluster: CategoryCluster) {
    setPreferredClustersInput((prev) =>
      prev.includes(cluster) ? prev.filter((item) => item !== cluster) : [...prev, cluster],
    );
  }

  async function handleSubmitPassword(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isChangingPassword) {
      return;
    }

    if (hasPasswordProvider && currentPassword.length === 0) {
      setPasswordFeedback({
        tone: "danger",
        message: "Kata sandi saat ini wajib diisi.",
      });
      return;
    }

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setPasswordFeedback({
        tone: "danger",
        message: `Kata sandi baru minimal harus terdiri dari ${MIN_PASSWORD_LENGTH} karakter.`,
      });
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setPasswordFeedback({
        tone: "danger",
        message: "Konfirmasi kata sandi baru belum cocok.",
      });
      return;
    }

    if (hasPasswordProvider && currentPassword === newPassword) {
      setPasswordFeedback({
        tone: "danger",
        message: "Kata sandi baru harus berbeda dari kata sandi saat ini.",
      });
      return;
    }

    setIsChangingPassword(true);
    setPasswordFeedback(null);

    try {
      const res = await fetch("/api/profile/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(hasPasswordProvider ? { currentPassword } : {}),
          newPassword,
        }),
      });
      const json = (await res.json().catch(() => null)) as PasswordChangeApiResponse | null;

      if (!res.ok || !json?.data?.updated) {
        setPasswordFeedback({
          tone: "danger",
          message: extractApiErrorMessage(json, "Gagal memperbarui kata sandi."),
        });
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");

      setOverview((prev) => ({
        ...prev,
        auth: {
          ...prev.auth,
          hasPasswordProvider: true,
          providers: prev.auth.providers.includes("email")
            ? prev.auth.providers
            : [...prev.auth.providers, "email"],
        },
      }));

      setPasswordFeedback({
        tone: "match",
        message: json.data.otherSessionsRevoked
          ? "Kata sandi berhasil diperbarui dan sesi di perangkat lain sudah dikeluarkan."
          : "Kata sandi berhasil diperbarui.",
      });
    } catch {
      setPasswordFeedback({
        tone: "danger",
        message: "Koneksi terputus saat memperbarui kata sandi.",
      });
    } finally {
      setIsChangingPassword(false);
    }
  }

  async function handleRevokeOtherSessions() {
    if (isRevokingSessions) {
      return;
    }
    setIsRevokingSessions(true);
    setSessionFeedback(null);

    try {
      const res = await fetch("/api/profile/sessions/revoke", {
        method: "POST",
      });
      const json = (await res.json().catch(() => null)) as RevokeSessionsApiResponse | null;

      if (!res.ok || !json?.data?.revoked) {
        setSessionFeedback({
          tone: "danger",
          message: extractApiErrorMessage(json, "Gagal mengeluarkan sesi di perangkat lain."),
        });
        return;
      }

      setSessionFeedback({
        tone: "match",
        message: "Seluruh sesi masuk di perangkat lain berhasil dikeluarkan.",
      });
    } catch {
      setSessionFeedback({
        tone: "danger",
        message: "Koneksi terputus saat mengeluarkan sesi perangkat lain.",
      });
    } finally {
      setIsRevokingSessions(false);
    }
  }

  async function handleDeleteAllCvData() {
    if (isDeletingCv) {
      return;
    }
    setIsDeletingCv(true);
    setCvDeleteFeedback(null);

    try {
      const res = await fetch("/api/account/cv-data", {
        method: "DELETE",
      });
      const json = (await res.json().catch(() => null)) as DeleteCvApiResponse | null;

      if (!res.ok || !json?.data) {
        setCvDeleteFeedback({
          tone: "danger",
          message: extractApiErrorMessage(json, "Gagal menghapus data CV dari akun."),
        });
        return;
      }

      setConfirmDeleteCvOpen(false);
      setOverview((prev) => ({
        ...prev,
        activeCvSummary: null,
        storedCvFileCount: 0,
      }));
      setCvDeleteFeedback({
        tone: "match",
        message:
          "Seluruh file PDF, profil CV, dan riwayat skor kecocokan telah dihapus permanen dari akunmu.",
      });
      router.refresh();
    } catch {
      setCvDeleteFeedback({
        tone: "danger",
        message: "Koneksi terputus saat menghapus data CV.",
      });
    } finally {
      setIsDeletingCv(false);
    }
  }

  const [liveCreditBalance, setLiveCreditBalance] = useState<number>(overview.creditBalance ?? 0);

  useEffect(() => {
    setLiveCreditBalance(overview.creditBalance ?? 0);
  }, [overview.creditBalance]);

  useEffect(() => {
    function handleCreditsUpdated(event: Event) {
      const custom = event as CustomEvent<{ balance?: number }>;
      if (typeof custom.detail?.balance === "number" && Number.isFinite(custom.detail.balance)) {
        setLiveCreditBalance(custom.detail.balance);
      }
    }
    window.addEventListener(CREDITS_UPDATED_EVENT, handleCreditsUpdated);
    return () => window.removeEventListener(CREDITS_UPDATED_EVENT, handleCreditsUpdated);
  }, []);

  return (
    <div className="min-h-[calc(100vh-144px)] bg-canvas pb-14">
      <div className="mx-auto w-full max-w-[1440px] space-y-5 px-4 pt-5 tablet:px-6">
        {/* Profile Hero Header */}
        <section className="rounded-[24px] border border-hairline bg-surface p-5 shadow-card tablet:p-6">
          <div className="flex flex-col justify-between gap-4 tablet:flex-row tablet:items-center">
            <div className="flex min-w-0 items-center gap-4">
              <Monogram
                name={displayName}
                size="lg"
                className="border-crimson/15 bg-crimson text-white"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-2xl font-extrabold tracking-tight text-ink">
                    {displayName}
                  </h1>
                  <Chip variant="match">Email Terverifikasi</Chip>
                  {overview.profile.role === "admin" ? (
                    <Link
                      href="/admin"
                      className="inline-flex min-h-[32px] items-center rounded-full border border-crimson-border bg-crimson-soft px-3 py-1 text-[11px] font-bold text-crimson transition-colors hover:bg-crimson-tint"
                    >
                      Panel Admin
                    </Link>
                  ) : null}
                </div>

                <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-ink-muted">
                  <span className="truncate font-semibold text-ink-secondary">
                    {overview.profile.email}
                  </span>
                  <span aria-hidden="true" className="hidden tablet:inline">
                    &middot;
                  </span>
                  <span>Bergabung {formatDateId(overview.profile.createdAt)}</span>
                  <span aria-hidden="true" className="hidden tablet:inline">
                    &middot;
                  </span>
                  <Link
                    href="/credits"
                    className="inline-flex items-center gap-1 font-bold text-crimson hover:underline"
                  >
                    <Coins className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="tnum-strict">{liveCreditBalance}</span>
                    <span>Kredit</span>
                  </Link>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/cv"
                className={buttonVariants({
                  variant: "secondary",
                  size: "sm",
                  className: "min-h-[44px] tablet:min-h-[38px]",
                })}
              >
                <FileText className="h-4 w-4 text-crimson" aria-hidden="true" />
                <span>AI CV Review</span>
              </Link>
              <Link
                href={savedPreferencesCatalogHref}
                className={buttonVariants({
                  variant: "primary",
                  size: "sm",
                  className: "min-h-[44px] tablet:min-h-[38px]",
                })}
              >
                <span>{hasSavedPreferences ? "Loker Sesuai Preferensi" : "Jelajahi Lowongan"}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        {/* Mobile Sticky Pill SmartScrollRail Tabs (< desktop) */}
        <div className="sticky top-[68px] z-30 -mx-4 bg-canvas/95 px-4 py-2 backdrop-blur-sm tablet:-mx-6 tablet:px-6 desktop:hidden">
          <SmartScrollRail surface="canvas" ariaLabel="Menu pengaturan akun">
            <div
              role="tablist"
              aria-label="Bagian pengaturan akun"
              className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-surface p-1.5 shadow-card"
            >
              {SECTION_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleTabChange(tab.id)}
                    className={cn(
                      "inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-2 rounded-full px-3.5 text-xs font-bold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson",
                      active
                        ? "bg-obsidian text-white shadow-xs"
                        : "text-ink-secondary hover:bg-canvas hover:text-ink",
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </SmartScrollRail>
        </div>

        {/* 2-Column Master-Detail Layout */}
        <div className="grid grid-cols-1 items-start gap-6 desktop:grid-cols-12 desktop:grid-rows-[auto_1fr]">
          {/* Desktop Left Sticky Navigation Rail */}
          <nav
            aria-label="Navigasi pengaturan akun"
            className="hidden rounded-[22px] border border-hairline bg-surface p-2.5 shadow-card desktop:sticky desktop:top-24 desktop:col-span-4 desktop:col-start-1 desktop:row-start-1 desktop:block"
          >
            <div
              role="tablist"
              aria-label="Bagian pengaturan akun"
              className="grid grid-cols-1 gap-1"
            >
              {SECTION_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleTabChange(tab.id)}
                    className={cn(
                      "flex min-h-[48px] w-full cursor-pointer items-center gap-3 rounded-[14px] px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson",
                      active
                        ? "bg-crimson-soft text-crimson"
                        : "text-ink-secondary hover:bg-canvas hover:text-ink",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border",
                        active
                          ? "border-crimson-border bg-surface text-crimson"
                          : "border-hairline bg-canvas text-ink-muted",
                      )}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-extrabold">{tab.label}</span>
                      <span
                        className={cn(
                          "block truncate text-xs",
                          active ? "text-crimson-dark/80" : "text-ink-muted",
                        )}
                      >
                        {tab.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </nav>

          {/* Right Main Content Area */}
          <div className="space-y-5 desktop:col-span-8 desktop:col-start-5 desktop:row-span-2 desktop:row-start-1">
            {activeTab === "profil" ? (
              <div className="space-y-5" role="tabpanel" aria-label="Profil dan Akun">
                {/* Identity Form Card */}
                <section className="rounded-[22px] border border-hairline bg-surface p-5 shadow-card tablet:p-6">
                  <div>
                    <h2 className="text-lg font-extrabold tracking-tight text-ink">
                      Informasi Profil
                    </h2>
                    <p className="mt-1 text-sm text-ink-secondary">
                      Atur nama tampilan yang muncul di bilah navigasi dan ringkasan akunmu.
                    </p>
                  </div>

                  <form onSubmit={handleSaveProfileIdentity} className="mt-5 space-y-4">
                    <div>
                      <label
                        htmlFor="profile-full-name"
                        className="block text-xs font-bold text-ink"
                      >
                        Nama Lengkap
                      </label>
                      <input
                        id="profile-full-name"
                        type="text"
                        autoComplete="name"
                        maxLength={120}
                        value={fullNameInput}
                        onChange={(event) => setFullNameInput(event.target.value)}
                        placeholder="Contoh: Budi Santoso"
                        className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-input-border bg-surface-input px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-crimson focus:bg-surface focus:outline-none focus:ring-2 focus:ring-crimson/20"
                      />
                      <p className="mt-1.5 text-xs text-ink-muted">
                        Kosongkan jika ingin menampilkan alamat email sebagai nama profil.
                      </p>
                    </div>

                    {profileFeedback ? (
                      <div
                        role="status"
                        aria-live="polite"
                        className={cn(
                          "flex items-start gap-2.5 rounded-[12px] border px-3.5 py-2.5 text-xs font-medium",
                          profileFeedback.tone === "match"
                            ? "border-match-border bg-match-soft text-match"
                            : "border-danger-border bg-danger-soft text-danger",
                        )}
                      >
                        {profileFeedback.tone === "match" ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        ) : (
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        )}
                        <span>{profileFeedback.message}</span>
                      </div>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-3">
                      <Button
                        type="submit"
                        variant="primary"
                        size="md"
                        disabled={isSavingProfile}
                        className="min-h-[44px]"
                      >
                        <span>{isSavingProfile ? "Menyimpan..." : "Simpan Profil"}</span>
                      </Button>
                    </div>
                  </form>
                </section>

                {/* Account Email Form Card */}
                <section className="rounded-[22px] border border-hairline bg-surface p-5 shadow-card tablet:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-extrabold tracking-tight text-ink">
                        Alamat Email Akun
                      </h2>
                      <p className="mt-1 text-sm text-ink-secondary">
                        Digunakan untuk masuk, notifikasi verifikasi, dan pemulihan kata sandi.
                      </p>
                    </div>
                    <Chip variant="match">Terverifikasi</Chip>
                  </div>

                  <div className="mt-4 flex items-center gap-3 rounded-[14px] border border-hairline bg-canvas px-4 py-3">
                    <Mail className="h-4 w-4 shrink-0 text-crimson" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold text-ink-muted">Email Aktif</p>
                      <p className="truncate text-sm font-bold text-ink">
                        {overview.profile.email}
                      </p>
                    </div>
                  </div>

                  {pendingEmail ? (
                    <div className="mt-3 flex items-start gap-2.5 rounded-[12px] border border-accent-gap-border bg-accent-gap-soft px-3.5 py-2.5 text-xs text-accent-gap">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="font-semibold">
                          Menunggu konfirmasi perubahan ke{" "}
                          <span className="break-all font-bold">{pendingEmail}</span>
                        </p>
                        <p className="mt-0.5">
                          Cek inbox email lama dan email barumu untuk menyelesaikan proses ini.
                        </p>
                      </div>
                    </div>
                  ) : null}

                  <form onSubmit={handleRequestEmailChange} className="mt-5 space-y-4">
                    <div>
                      <label
                        htmlFor="profile-new-email"
                        className="block text-xs font-bold text-ink"
                      >
                        Alamat Email Baru
                      </label>
                      <input
                        id="profile-new-email"
                        type="email"
                        autoComplete="email"
                        maxLength={254}
                        value={newEmailInput}
                        onChange={(event) => setNewEmailInput(event.target.value)}
                        placeholder="nama.baru@email.com"
                        className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-input-border bg-surface-input px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-crimson focus:bg-surface focus:outline-none focus:ring-2 focus:ring-crimson/20"
                      />
                    </div>

                    {hasPasswordProvider ? (
                      <div>
                        <label
                          htmlFor="profile-email-current-password"
                          className="block text-xs font-bold text-ink"
                        >
                          Kata Sandi Saat Ini (Verifikasi Keamanan)
                        </label>
                        <div className="relative mt-1.5">
                          <input
                            id="profile-email-current-password"
                            type={showEmailCurrentPassword ? "text" : "password"}
                            autoComplete="current-password"
                            maxLength={128}
                            value={emailCurrentPassword}
                            onChange={(event) => setEmailCurrentPassword(event.target.value)}
                            placeholder="Masukkan kata sandi saat ini"
                            className="min-h-[44px] w-full rounded-[12px] border border-input-border bg-surface-input pl-3.5 pr-12 text-sm text-ink placeholder:text-ink-muted focus:border-crimson focus:bg-surface focus:outline-none focus:ring-2 focus:ring-crimson/20"
                          />
                          <button
                            type="button"
                            onClick={() => setShowEmailCurrentPassword((prev) => !prev)}
                            aria-label={
                              showEmailCurrentPassword
                                ? "Sembunyikan kata sandi"
                                : "Tampilkan kata sandi"
                            }
                            className="absolute top-0 right-0 inline-flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-r-[12px] text-ink-muted hover:text-ink"
                          >
                            {showEmailCurrentPassword ? (
                              <EyeOff className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="rounded-[12px] border border-hairline bg-canvas px-3.5 py-2.5 text-xs text-ink-secondary">
                        Akunmu saat ini terhubung melalui Google. Setelah mengirim permintaan, klik
                        tautan konfirmasi di inbox email untuk mengaktifkan email baru.
                      </p>
                    )}

                    {emailFeedback ? (
                      <div
                        role="status"
                        aria-live="polite"
                        className={cn(
                          "flex items-start gap-2.5 rounded-[12px] border px-3.5 py-2.5 text-xs font-medium",
                          emailFeedback.tone === "match"
                            ? "border-match-border bg-match-soft text-match"
                            : emailFeedback.tone === "amber"
                              ? "border-accent-gap-border bg-accent-gap-soft text-accent-gap"
                              : "border-danger-border bg-danger-soft text-danger",
                        )}
                      >
                        {emailFeedback.tone === "match" ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        ) : (
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        )}
                        <span>{emailFeedback.message}</span>
                      </div>
                    ) : null}

                    <Button
                      type="submit"
                      variant="secondary"
                      size="md"
                      disabled={isChangingEmail}
                      className="min-h-[44px]"
                    >
                      <span>
                        {isChangingEmail ? "Mengirim Tautan..." : "Kirim Konfirmasi Ganti Email"}
                      </span>
                    </Button>
                  </form>
                </section>
              </div>
            ) : null}

            {activeTab === "preferensi" ? (
              <section
                role="tabpanel"
                aria-label="Preferensi Lowongan"
                className="rounded-[22px] border border-hairline bg-surface p-5 shadow-card tablet:p-6"
              >
                <div>
                  <h2 className="text-lg font-extrabold tracking-tight text-ink">
                    Preferensi Lowongan &amp; Pencocokan AI
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
                    Preferensi ini ikut menghitung skor kecocokan lowongan dan menyediakan filter
                    cepat satu klik di halaman Lowongan, tetap tersimpan meski kamu mengganti file
                    CV.
                  </p>
                </div>

                <form onSubmit={handleSavePreferences} className="mt-6 space-y-6">
                  {/* Preferred Roles (Multiple, max 5) */}
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="profile-preferred-role-input"
                        className="flex items-center gap-1.5 text-xs font-bold text-ink"
                      >
                        <Compass className="h-3.5 w-3.5 text-crimson" aria-hidden="true" />
                        <span>Target Posisi / Role (Maks. 5)</span>
                      </label>
                      <span className="text-xs font-medium text-ink-muted">
                        <span className="tnum-strict font-bold text-ink">
                          {preferredRolesInput.length}
                        </span>{" "}
                        dari <span className="tnum-strict">{MAX_PREFERRED_ROLES}</span> dipilih
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-ink-secondary">
                      Digunakan untuk menyarankan target posisi saat unggah CV, filter cepat di
                      Katalog, dan penyesuaian relevansi skor.
                    </p>

                    <div className="mt-2.5 flex flex-col gap-2 tablet:flex-row">
                      <input
                        id="profile-preferred-role-input"
                        type="text"
                        maxLength={60}
                        value={roleDraftInput}
                        onChange={(event) => {
                          setRoleDraftInput(event.target.value);
                          if (roleDraftError) {
                            setRoleDraftError(null);
                          }
                        }}
                        onKeyDown={handleRoleDraftKeyDown}
                        placeholder="Contoh: Backend Engineer, UI/UX Designer..."
                        disabled={preferredRolesInput.length >= MAX_PREFERRED_ROLES}
                        className="min-h-[44px] w-full flex-1 rounded-[12px] border border-input-border bg-surface-input px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-crimson focus:bg-surface focus:outline-none focus:ring-2 focus:ring-crimson/20 disabled:bg-canvas disabled:text-ink-muted"
                      />
                      <Button
                        type="button"
                        variant="secondary"
                        size="md"
                        disabled={
                          preferredRolesInput.length >= MAX_PREFERRED_ROLES ||
                          roleDraftInput.trim().length === 0
                        }
                        onClick={() => {
                          tryAddPreferredRole(roleDraftInput);
                        }}
                        className="min-h-[44px] shrink-0"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        <span>Tambah Posisi</span>
                      </Button>
                    </div>

                    {roleDraftError ? (
                      <p className="mt-1.5 text-xs font-medium text-danger">{roleDraftError}</p>
                    ) : null}

                    {preferredRolesInput.length > 0 ? (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {preferredRolesInput.map((role) => (
                          <span
                            key={role}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-crimson-border bg-crimson-soft pr-1.5 pl-3 text-xs font-bold text-crimson"
                          >
                            <span>{role}</span>
                            <button
                              type="button"
                              onClick={() => handleRemovePreferredRole(role)}
                              aria-label={`Hapus posisi ${role}`}
                              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-crimson transition-colors hover:bg-crimson-tint focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-crimson"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </span>
                        ))}
                      </div>
                    ) : null}

                    {roleSuggestions.length > 0 &&
                    preferredRolesInput.length < MAX_PREFERRED_ROLES ? (
                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-medium text-ink-muted">Saran cepat:</span>
                        {roleSuggestions.map((suggestion) => (
                          <button
                            key={suggestion}
                            type="button"
                            onClick={() => tryAddPreferredRole(suggestion)}
                            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-full border border-hairline bg-canvas px-3 text-xs font-semibold text-ink-secondary transition-colors hover:border-crimson-border hover:bg-crimson-soft hover:text-crimson desktop:min-h-[32px]"
                          >
                            <Plus className="h-3 w-3" aria-hidden="true" />
                            <span>{suggestion}</span>
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  {/* Preferred Employment Types (Multiple) */}
                  <div className="border-t border-hairline pt-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="flex items-center gap-1.5 text-xs font-bold text-ink">
                          <Briefcase className="h-3.5 w-3.5 text-crimson" aria-hidden="true" />
                          <span>Tipe Pekerjaan Diminati</span>
                        </p>
                        <p className="mt-1 text-xs text-ink-secondary">
                          Pilih satu atau lebih tipe kontrak kerja. Jika kosong, semua tipe dianggap
                          fleksibel.
                        </p>
                      </div>
                      {preferredEmploymentTypesInput.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setPreferredEmploymentTypesInput([])}
                          className="min-h-[44px] cursor-pointer px-1 text-xs font-semibold text-ink-muted hover:text-ink hover:underline desktop:min-h-[28px]"
                        >
                          Semua Fleksibel
                        </button>
                      ) : null}
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {EMPLOYMENT_TYPES.map((type) => {
                        const selected = preferredEmploymentTypesInput.includes(type);
                        return (
                          <button
                            key={type}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => handleToggleEmploymentType(type)}
                            className={cn(
                              "inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-colors desktop:min-h-[36px]",
                              selected
                                ? "border-obsidian bg-obsidian text-white"
                                : "border-hairline bg-canvas text-ink-secondary hover:border-crimson-border hover:bg-crimson-soft hover:text-crimson",
                            )}
                          >
                            {selected ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                            <span>{EMPLOYMENT_TYPE_LABELS[type]}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Preferred Experience Levels (Multiple) */}
                  <div className="border-t border-hairline pt-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="flex items-center gap-1.5 text-xs font-bold text-ink">
                          <GraduationCap className="h-3.5 w-3.5 text-crimson" aria-hidden="true" />
                          <span>Level Pengalaman</span>
                        </p>
                        <p className="mt-1 text-xs text-ink-secondary">
                          Pilih jenjang pengalaman yang diincar (Fresh Graduate hingga Senior).
                          Untuk magang, pilih Magang / Intern di Tipe Pekerjaan.
                        </p>
                      </div>
                      {preferredExperienceLevelsInput.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setPreferredExperienceLevelsInput([])}
                          className="min-h-[44px] cursor-pointer px-1 text-xs font-semibold text-ink-muted hover:text-ink hover:underline desktop:min-h-[28px]"
                        >
                          Semua Fleksibel
                        </button>
                      ) : null}
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {SELECTABLE_EXPERIENCE_LEVELS.map((level) => {
                        const selected = preferredExperienceLevelsInput.includes(level);
                        return (
                          <button
                            key={level}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => handleToggleExperienceLevel(level)}
                            className={cn(
                              "inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-colors desktop:min-h-[36px]",
                              selected
                                ? "border-obsidian bg-obsidian text-white"
                                : "border-hairline bg-canvas text-ink-secondary hover:border-crimson-border hover:bg-crimson-soft hover:text-crimson",
                            )}
                          >
                            {selected ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                            <span>{EXPERIENCE_LEVEL_LABELS[level] ?? level}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Preferred City */}
                  <div className="border-t border-hairline pt-5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="profile-preferred-city"
                        className="flex items-center gap-1.5 text-xs font-bold text-ink"
                      >
                        <MapPin className="h-3.5 w-3.5 text-crimson" aria-hidden="true" />
                        <span>Kota atau Wilayah Target</span>
                      </label>
                      {preferredCityInput.trim().length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setPreferredCityInput("")}
                          className="min-h-[44px] cursor-pointer px-1 text-xs font-semibold text-ink-muted hover:text-ink hover:underline desktop:min-h-[28px]"
                        >
                          Kosongkan
                        </button>
                      ) : null}
                    </div>

                    <input
                      id="profile-preferred-city"
                      type="text"
                      maxLength={80}
                      value={preferredCityInput}
                      onChange={(event) => setPreferredCityInput(event.target.value)}
                      placeholder="Contoh: Jakarta Selatan, Bandung, Yogyakarta"
                      className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-input-border bg-surface-input px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-crimson focus:bg-surface focus:outline-none focus:ring-2 focus:ring-crimson/20"
                    />

                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {POPULAR_CITIES.map((city) => {
                        const selected =
                          preferredCityInput.trim().toLowerCase() === city.toLowerCase();
                        return (
                          <button
                            key={city}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => setPreferredCityInput(selected ? "" : city)}
                            className={cn(
                              "inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition-colors desktop:min-h-[34px]",
                              selected
                                ? "border-obsidian bg-obsidian text-white"
                                : "border-hairline bg-canvas text-ink-secondary hover:border-crimson-border hover:bg-crimson-soft hover:text-crimson",
                            )}
                          >
                            {selected ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                            <span>{city}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Preferred Work Mode */}
                  <div className="border-t border-hairline pt-5">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-ink">
                      <Laptop className="h-3.5 w-3.5 text-crimson" aria-hidden="true" />
                      <span>Sistem Kerja Pilihan</span>
                    </p>
                    <p className="mt-1 text-xs text-ink-secondary">
                      Pilih satu sistem kerja utama atau biarkan fleksibel untuk semua opsi.
                    </p>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        aria-pressed={preferredWorkModeInput === null}
                        onClick={() => setPreferredWorkModeInput(null)}
                        className={cn(
                          "inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-colors desktop:min-h-[36px]",
                          preferredWorkModeInput === null
                            ? "border-obsidian bg-obsidian text-white"
                            : "border-hairline bg-canvas text-ink-secondary hover:border-crimson-border hover:bg-crimson-soft hover:text-crimson",
                        )}
                      >
                        {preferredWorkModeInput === null ? (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : null}
                        <span>Semua / Fleksibel</span>
                      </button>

                      {WORK_MODES.map((mode) => {
                        const selected = preferredWorkModeInput === mode;
                        return (
                          <button
                            key={mode}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => setPreferredWorkModeInput(selected ? null : mode)}
                            className={cn(
                              "inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-colors desktop:min-h-[36px]",
                              selected
                                ? "border-obsidian bg-obsidian text-white"
                                : "border-hairline bg-canvas text-ink-secondary hover:border-crimson-border hover:bg-crimson-soft hover:text-crimson",
                            )}
                          >
                            {selected ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                            <span>{WORK_MODE_LABELS[mode]}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Preferred Clusters */}
                  <div className="border-t border-hairline pt-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-ink">Bidang Karier Diminati</p>
                        <p className="mt-1 text-xs text-ink-secondary">
                          Pilih satu atau lebih bidang karier yang paling sesuai dengan rencanamu.
                        </p>
                      </div>
                      <span className="text-xs font-medium text-ink-muted">
                        <span className="tnum-strict font-bold text-ink">
                          {preferredClustersInput.length}
                        </span>{" "}
                        dari <span className="tnum-strict">6</span> dipilih
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-2.5 tablet:grid-cols-2">
                      {CATEGORY_CLUSTERS.map((cluster) => {
                        const selected = preferredClustersInput.includes(cluster);
                        return (
                          <button
                            key={cluster}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => handleToggleCluster(cluster)}
                            className={cn(
                              "flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-[14px] border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson",
                              selected
                                ? "border-crimson bg-crimson-soft text-crimson"
                                : "border-hairline bg-canvas text-ink-secondary hover:border-crimson-border hover:bg-surface",
                            )}
                          >
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-bold">
                                {CLUSTER_META[cluster].label}
                              </span>
                            </span>
                            <span
                              className={cn(
                                "flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border",
                                selected
                                  ? "border-crimson bg-crimson text-white"
                                  : "border-input-border bg-surface",
                              )}
                            >
                              {selected ? (
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : null}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Salary Preferences */}
                  <div className="border-t border-hairline pt-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="profile-preferred-salary-min"
                        className="flex items-center gap-1.5 text-xs font-bold text-ink"
                      >
                        <Wallet className="h-3.5 w-3.5 text-crimson" aria-hidden="true" />
                        <span>Target Gaji Bulanan Minimum (Opsional)</span>
                      </label>
                      {preferredSalaryMinInput.trim().length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setPreferredSalaryMinInput("")}
                          className="min-h-[44px] cursor-pointer px-1 text-xs font-semibold text-ink-muted hover:text-ink hover:underline desktop:min-h-[28px]"
                        >
                          Tidak Diatur
                        </button>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs text-ink-secondary">
                      Hanya tampil sebagai penanda visual di kartu lowongan yang mencantumkan gaji.
                      Lowongan tanpa nominal gaji tetap ditampilkan.
                    </p>

                    <div className="mt-2.5 flex flex-col gap-2 tablet:flex-row tablet:items-center">
                      <div className="relative flex-1">
                        <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-semibold text-ink-muted">
                          Rp
                        </span>
                        <input
                          id="profile-preferred-salary-min"
                          type="number"
                          inputMode="numeric"
                          min={MIN_PREFERRED_SALARY_IDR}
                          max={MAX_PREFERRED_SALARY_IDR}
                          step={500_000}
                          value={preferredSalaryMinInput}
                          onChange={(event) => setPreferredSalaryMinInput(event.target.value)}
                          placeholder="5000000"
                          className="min-h-[44px] w-full rounded-[12px] border border-input-border bg-surface-input pr-14 pl-10 text-sm text-ink placeholder:text-ink-muted focus:border-crimson focus:bg-surface focus:outline-none focus:ring-2 focus:ring-crimson/20"
                        />
                        <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-xs font-medium text-ink-muted">
                          / bln
                        </span>
                      </div>
                      {parsedSalaryPreview !== null ? (
                        <span className="text-xs font-bold text-crimson">
                          {formatRupiahDisplay(parsedSalaryPreview)} / bulan
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {SALARY_QUICK_PRESETS.map((preset) => {
                        const selected =
                          parsedSalaryPreview !== null && parsedSalaryPreview === preset.value;
                        return (
                          <button
                            key={preset.value}
                            type="button"
                            aria-pressed={selected}
                            onClick={() =>
                              setPreferredSalaryMinInput(selected ? "" : String(preset.value))
                            }
                            className={cn(
                              "inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition-colors desktop:min-h-[34px]",
                              selected
                                ? "border-obsidian bg-obsidian text-white"
                                : "border-hairline bg-canvas text-ink-secondary hover:border-crimson-border hover:bg-crimson-soft hover:text-crimson",
                            )}
                          >
                            {selected ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                            <span>{preset.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <label
                      htmlFor="profile-prefer-salary-disclosed"
                      className={cn(
                        "mt-4 flex min-h-[44px] cursor-pointer items-start gap-3 rounded-[14px] border p-3.5 transition-colors",
                        preferSalaryDisclosedInput
                          ? "border-crimson-border bg-crimson-soft"
                          : "border-hairline bg-canvas hover:border-input-border",
                      )}
                    >
                      <input
                        id="profile-prefer-salary-disclosed"
                        type="checkbox"
                        checked={preferSalaryDisclosedInput}
                        onChange={(event) => setPreferSalaryDisclosedInput(event.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded border-input-border accent-crimson"
                      />
                      <span className="min-w-0">
                        <span className="block text-xs font-bold text-ink">
                          Utamakan lowongan dengan info gaji saat memakai shortcut Katalog
                        </span>
                        <span className="mt-0.5 block text-xs text-ink-secondary">
                          Saat kamu menekan &ldquo;Terapkan Preferensi&rdquo; di halaman Lowongan,
                          filter Gaji Ditampilkan akan ikut diaktifkan otomatis.
                        </span>
                      </span>
                    </label>
                  </div>

                  {prefsFeedback ? (
                    <div
                      role="status"
                      aria-live="polite"
                      className={cn(
                        "flex items-start gap-2.5 rounded-[12px] border px-3.5 py-2.5 text-xs font-medium",
                        prefsFeedback.tone === "match"
                          ? "border-match-border bg-match-soft text-match"
                          : "border-danger-border bg-danger-soft text-danger",
                      )}
                    >
                      {prefsFeedback.tone === "match" ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      ) : (
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>{prefsFeedback.message}</span>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Button
                        type="submit"
                        variant="primary"
                        size="md"
                        disabled={isSavingPrefs}
                        className="min-h-[44px]"
                      >
                        <span>{isSavingPrefs ? "Menyimpan..." : "Simpan Preferensi"}</span>
                      </Button>

                      {hasSavedPreferences ||
                      preferredCityInput.trim().length > 0 ||
                      preferredWorkModeInput !== null ||
                      preferredClustersInput.length > 0 ||
                      preferredRolesInput.length > 0 ||
                      preferredEmploymentTypesInput.length > 0 ||
                      preferredExperienceLevelsInput.length > 0 ||
                      preferredSalaryMinInput.trim().length > 0 ||
                      preferSalaryDisclosedInput ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="md"
                          disabled={isSavingPrefs}
                          onClick={handleResetPreferences}
                          className="min-h-[44px]"
                        >
                          Reset Preferensi
                        </Button>
                      ) : null}
                    </div>

                    {hasSavedPreferences ? (
                      <Link
                        href={savedPreferencesCatalogHref}
                        className={buttonVariants({
                          variant: "soft",
                          size: "sm",
                          className: "min-h-[44px] tablet:min-h-[38px]",
                        })}
                      >
                        <span>Lihat Lowongan Sesuai Preferensi</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    ) : null}
                  </div>
                </form>
              </section>
            ) : null}

            {activeTab === "keamanan" ? (
              <div className="space-y-5" role="tabpanel" aria-label="Keamanan dan Kata Sandi">
                {/* Sign-in Providers Card */}
                <section className="rounded-[22px] border border-hairline bg-surface p-5 shadow-card tablet:p-6">
                  <h2 className="text-lg font-extrabold tracking-tight text-ink">
                    Metode Masuk Akun
                  </h2>
                  <p className="mt-1 text-sm text-ink-secondary">
                    Metode autentikasi yang saat ini aktif terhubung dengan akun Latih Karir kamu.
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2.5">
                    {hasPasswordProvider ? (
                      <div className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-match-border bg-match-soft px-3.5 py-2 text-xs font-bold text-match">
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Email &amp; Kata Sandi Aktif</span>
                      </div>
                    ) : null}

                    {hasGoogleProvider ? (
                      <div className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-crimson-border bg-crimson-soft px-3.5 py-2 text-xs font-bold text-crimson">
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Akun Google Terhubung</span>
                      </div>
                    ) : null}

                    {!hasPasswordProvider && !hasGoogleProvider ? (
                      <div className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-hairline bg-canvas px-3.5 py-2 text-xs font-semibold text-ink-secondary">
                        <span>Sesi Terverifikasi</span>
                      </div>
                    ) : null}
                  </div>
                </section>

                {/* Change or Create Password Card */}
                <section className="rounded-[22px] border border-hairline bg-surface p-5 shadow-card tablet:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-extrabold tracking-tight text-ink">
                        {hasPasswordProvider ? "Ubah Kata Sandi" : "Buat Kata Sandi Akun"}
                      </h2>
                      <p className="mt-1 text-sm text-ink-secondary">
                        {hasPasswordProvider
                          ? "Masukkan kata sandi saat ini untuk mengatur kata sandi baru yang lebih aman."
                          : "Akunmu dibuat lewat Google. Tambahkan kata sandi agar kamu juga bisa masuk dengan email dan kata sandi."}
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleSubmitPassword} className="mt-5 space-y-4">
                    {hasPasswordProvider ? (
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor="profile-current-password"
                            className="block text-xs font-bold text-ink"
                          >
                            Kata Sandi Saat Ini
                          </label>
                          <Link
                            href="/forgot-password"
                            className="text-xs font-bold text-crimson hover:underline"
                          >
                            Lupa kata sandi?
                          </Link>
                        </div>
                        <div className="relative mt-1.5">
                          <input
                            id="profile-current-password"
                            type={showCurrentPassword ? "text" : "password"}
                            autoComplete="current-password"
                            maxLength={128}
                            value={currentPassword}
                            onChange={(event) => setCurrentPassword(event.target.value)}
                            placeholder="Masukkan kata sandi saat ini"
                            className="min-h-[44px] w-full rounded-[12px] border border-input-border bg-surface-input pl-3.5 pr-12 text-sm text-ink placeholder:text-ink-muted focus:border-crimson focus:bg-surface focus:outline-none focus:ring-2 focus:ring-crimson/20"
                          />
                          <button
                            type="button"
                            onClick={() => setShowCurrentPassword((prev) => !prev)}
                            aria-label={
                              showCurrentPassword
                                ? "Sembunyikan kata sandi saat ini"
                                : "Tampilkan kata sandi saat ini"
                            }
                            className="absolute top-0 right-0 inline-flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-r-[12px] text-ink-muted hover:text-ink"
                          >
                            {showCurrentPassword ? (
                              <EyeOff className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </div>
                    ) : null}

                    <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2">
                      <div>
                        <label
                          htmlFor="profile-new-password"
                          className="block text-xs font-bold text-ink"
                        >
                          Kata Sandi Baru
                        </label>
                        <div className="relative mt-1.5">
                          <input
                            id="profile-new-password"
                            type={showNewPassword ? "text" : "password"}
                            autoComplete="new-password"
                            minLength={MIN_PASSWORD_LENGTH}
                            maxLength={128}
                            value={newPassword}
                            onChange={(event) => setNewPassword(event.target.value)}
                            placeholder={`Minimal ${MIN_PASSWORD_LENGTH} karakter`}
                            className="min-h-[44px] w-full rounded-[12px] border border-input-border bg-surface-input pl-3.5 pr-12 text-sm text-ink placeholder:text-ink-muted focus:border-crimson focus:bg-surface focus:outline-none focus:ring-2 focus:ring-crimson/20"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPassword((prev) => !prev)}
                            aria-label={
                              showNewPassword
                                ? "Sembunyikan kata sandi baru"
                                : "Tampilkan kata sandi baru"
                            }
                            className="absolute top-0 right-0 inline-flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-r-[12px] text-ink-muted hover:text-ink"
                          >
                            {showNewPassword ? (
                              <EyeOff className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="profile-confirm-new-password"
                          className="block text-xs font-bold text-ink"
                        >
                          Konfirmasi Kata Sandi Baru
                        </label>
                        <div className="relative mt-1.5">
                          <input
                            id="profile-confirm-new-password"
                            type={showConfirmNewPassword ? "text" : "password"}
                            autoComplete="new-password"
                            minLength={MIN_PASSWORD_LENGTH}
                            maxLength={128}
                            value={confirmNewPassword}
                            onChange={(event) => setConfirmNewPassword(event.target.value)}
                            placeholder="Ulangi kata sandi baru"
                            className="min-h-[44px] w-full rounded-[12px] border border-input-border bg-surface-input pl-3.5 pr-12 text-sm text-ink placeholder:text-ink-muted focus:border-crimson focus:bg-surface focus:outline-none focus:ring-2 focus:ring-crimson/20"
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmNewPassword((prev) => !prev)}
                            aria-label={
                              showConfirmNewPassword
                                ? "Sembunyikan konfirmasi kata sandi"
                                : "Tampilkan konfirmasi kata sandi"
                            }
                            className="absolute top-0 right-0 inline-flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-r-[12px] text-ink-muted hover:text-ink"
                          >
                            {showConfirmNewPassword ? (
                              <EyeOff className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-ink-muted">
                      Gunakan minimal <span className="tnum-strict">{MIN_PASSWORD_LENGTH}</span>{" "}
                      karakter kombinasi huruf dan angka. Setelah diperbarui, sesi di perangkat lain
                      akan otomatis dikeluarkan.
                    </p>

                    {passwordFeedback ? (
                      <div
                        role="status"
                        aria-live="polite"
                        className={cn(
                          "flex items-start gap-2.5 rounded-[12px] border px-3.5 py-2.5 text-xs font-medium",
                          passwordFeedback.tone === "match"
                            ? "border-match-border bg-match-soft text-match"
                            : "border-danger-border bg-danger-soft text-danger",
                        )}
                      >
                        {passwordFeedback.tone === "match" ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        ) : (
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        )}
                        <span>{passwordFeedback.message}</span>
                      </div>
                    ) : null}

                    <Button
                      type="submit"
                      variant="primary"
                      size="md"
                      disabled={isChangingPassword}
                      className="min-h-[44px]"
                    >
                      <span>
                        {isChangingPassword
                          ? "Memperbarui..."
                          : hasPasswordProvider
                            ? "Perbarui Kata Sandi"
                            : "Simpan Kata Sandi Baru"}
                      </span>
                    </Button>
                  </form>
                </section>

                {/* Active Sessions Card */}
                <section className="rounded-[22px] border border-hairline bg-surface p-5 shadow-card tablet:p-6">
                  <h2 className="text-lg font-extrabold tracking-tight text-ink">
                    Sesi Masuk &amp; Perangkat
                  </h2>
                  <p className="mt-1 text-sm text-ink-secondary">
                    Jika kamu pernah masuk di komputer lab atau perangkat bersama, keluarkan sesi
                    lain agar akunmu tetap aman.
                  </p>

                  {sessionFeedback ? (
                    <div
                      role="status"
                      aria-live="polite"
                      className={cn(
                        "mt-4 flex items-start gap-2.5 rounded-[12px] border px-3.5 py-2.5 text-xs font-medium",
                        sessionFeedback.tone === "match"
                          ? "border-match-border bg-match-soft text-match"
                          : "border-danger-border bg-danger-soft text-danger",
                      )}
                    >
                      {sessionFeedback.tone === "match" ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      ) : (
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>{sessionFeedback.message}</span>
                    </div>
                  ) : null}

                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <Button
                      type="button"
                      variant="secondary"
                      size="md"
                      disabled={isRevokingSessions}
                      onClick={handleRevokeOtherSessions}
                      className="min-h-[44px]"
                    >
                      <span>
                        {isRevokingSessions ? "Mengeluarkan..." : "Keluar dari Perangkat Lain"}
                      </span>
                    </Button>
                    <SignOutButton
                      variant="ghost"
                      size="md"
                      className="min-h-[44px] border border-hairline"
                    />
                  </div>
                </section>
              </div>
            ) : null}

            {activeTab === "privasi" ? (
              <section
                role="tabpanel"
                aria-label="Privasi dan Data CV"
                className="rounded-[22px] border border-hairline bg-surface p-5 shadow-card tablet:p-6"
              >
                <div>
                  <h2 className="text-lg font-extrabold tracking-tight text-ink">
                    Privasi &amp; Data CV Tersimpan
                  </h2>
                  <p className="mt-1 text-sm text-ink-secondary">
                    Kendali penuh atas file CV PDF, hasil analisis AI, dan riwayat kecocokan
                    lowongan di akunmu.
                  </p>
                </div>

                <div className="mt-4 rounded-[16px] border border-crimson-border bg-crimson-soft p-4">
                  <ul className="space-y-2 text-xs leading-relaxed text-crimson-dark">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-crimson" />
                      <span>
                        File PDF CV disimpan di penyimpanan privat khusus akunmu dan hanya dapat
                        diakses oleh sesi terverifikasi milikmu.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-crimson" />
                      <span>
                        Skor kecocokan bersifat estimasi pendukung keputusan. Untuk menjaga privasi,
                        hindari mencantumkan NIK/KTP pada file CV.
                      </span>
                    </li>
                  </ul>
                </div>

                <div className="mt-5 rounded-[16px] border border-hairline bg-canvas p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-extrabold text-ink">Arsip CV &amp; File PDF</p>
                      <p className="mt-0.5 text-xs text-ink-secondary">
                        <span className="tnum-strict font-bold text-ink">
                          {overview.storedCvFileCount}
                        </span>{" "}
                        file PDF CV tersimpan &middot;{" "}
                        {overview.activeCvSummary
                          ? `CV aktif: ${overview.activeCvSummary.fileName ?? overview.activeCvSummary.label}`
                          : "Belum ada CV aktif"}
                      </p>
                    </div>

                    {overview.storedCvFileCount > 0 || overview.activeCvSummary ? (
                      !confirmDeleteCvOpen ? (
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          onClick={() => {
                            setConfirmDeleteCvOpen(true);
                            setCvDeleteFeedback(null);
                          }}
                          className="min-h-[44px] tablet:min-h-[38px]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                          <span>Hapus Semua Data CV</span>
                        </Button>
                      ) : null
                    ) : (
                      <Link
                        href="/cv"
                        className={buttonVariants({
                          variant: "secondary",
                          size: "sm",
                          className: "min-h-[44px] tablet:min-h-[38px]",
                        })}
                      >
                        <span>Buka Studio CV</span>
                      </Link>
                    )}
                  </div>

                  {confirmDeleteCvOpen ? (
                    <div className="mt-4 rounded-[14px] border border-danger-border bg-danger-soft p-4">
                      <p className="text-xs font-semibold leading-relaxed text-danger">
                        Hapus permanen seluruh file PDF CV, hasil AI CV Review, dan riwayat skor
                        kecocokan lowongan dari akunmu? Lamaran tersimpan di Tracker tetap aman.
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={isDeletingCv}
                          onClick={handleDeleteAllCvData}
                          className="min-h-[44px] tablet:min-h-[36px]"
                        >
                          <span>{isDeletingCv ? "Menghapus..." : "Ya, Hapus Semua"}</span>
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={isDeletingCv}
                          onClick={() => setConfirmDeleteCvOpen(false)}
                          className="min-h-[44px] tablet:min-h-[36px]"
                        >
                          <span>Batal</span>
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>

                {cvDeleteFeedback ? (
                  <div
                    role="status"
                    aria-live="polite"
                    className={cn(
                      "mt-4 flex items-start gap-2.5 rounded-[12px] border px-3.5 py-2.5 text-xs font-medium",
                      cvDeleteFeedback.tone === "match"
                        ? "border-match-border bg-match-soft text-match"
                        : "border-danger-border bg-danger-soft text-danger",
                    )}
                  >
                    {cvDeleteFeedback.tone === "match" ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>{cvDeleteFeedback.message}</span>
                  </div>
                ) : null}
              </section>
            ) : null}
          </div>

          {/* Account Summary Cards (bottom on mobile, bottom-left on desktop) */}
          <aside className="space-y-4 desktop:col-span-4 desktop:col-start-1 desktop:row-start-2">
            {/* Active CV Summary Card */}
            <div className="rounded-[22px] border border-hairline bg-surface p-5 shadow-card">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-ink">Status CV Aktif</h2>
                {overview.activeCvSummary ? (
                  <Chip variant="match">
                    <span className="tnum-strict">{overview.activeCvSummary.overallScore}</span>
                    <span>/</span>
                    <span className="tnum-strict">100</span>
                  </Chip>
                ) : (
                  <Chip variant="neutral">Belum Ada</Chip>
                )}
              </div>

              {overview.activeCvSummary ? (
                <div className="mt-3 space-y-3">
                  <div className="rounded-[14px] border border-hairline bg-canvas p-3">
                    <p className="truncate text-sm font-bold text-ink">
                      {overview.activeCvSummary.fileName ?? overview.activeCvSummary.label}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-ink-secondary">
                      {overview.activeCvSummary.targetRole
                        ? `Target: ${overview.activeCvSummary.targetRole}`
                        : overview.activeCvSummary.readinessLabel}
                    </p>
                  </div>
                  <Link
                    href="/cv"
                    className={buttonVariants({
                      variant: "soft",
                      size: "sm",
                      className: "min-h-[44px] w-full tablet:min-h-[38px]",
                    })}
                  >
                    <span>Kelola di AI CV Review</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              ) : (
                <div className="mt-3 space-y-3">
                  <p className="text-xs leading-relaxed text-ink-secondary">
                    Unggah file CV PDF untuk membuka skor kesiapan kerja dan kecocokan otomatis di
                    setiap kartu lowongan.
                  </p>
                  <Link
                    href="/cv"
                    className={buttonVariants({
                      variant: "dark",
                      size: "sm",
                      className: "min-h-[44px] w-full tablet:min-h-[38px]",
                    })}
                  >
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>Unggah CV Sekarang</span>
                  </Link>
                </div>
              )}
            </div>

            {/* Credit Wallet Card */}
            <div className="rounded-[22px] border border-hairline bg-surface p-5 shadow-card">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-ink">Dompet Kredit AI</h2>
                <Chip variant="crimson">
                  <Coins className="h-3 w-3" aria-hidden="true" />
                  <span className="tnum-strict">{liveCreditBalance}</span>
                  <span>Kredit</span>
                </Chip>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                Katalog lowongan, tracker lamaran, dan draf surat lamaran tetap{" "}
                <strong className="text-ink">100% gratis</strong>. Kredit dipakai untuk:
              </p>

              <ul className="mt-3 space-y-1.5 rounded-[14px] border border-hairline bg-canvas p-3 text-xs">
                <li className="flex items-center justify-between text-ink-secondary">
                  <span>AI CV Review (PDF)</span>
                  <strong className="tnum-strict text-ink">{costs.CV_REVIEW} kredit</strong>
                </li>
                <li className="flex items-center justify-between text-ink-secondary">
                  <span>AI CV Builder ATS</span>
                  <strong className="tnum-strict text-ink">
                    {costs.CV_BUILDER ?? CREDIT_COSTS.CV_BUILDER} kredit
                  </strong>
                </li>
                <li className="flex items-center justify-between text-ink-secondary">
                  <span>Pencarian Pintar AI</span>
                  <strong className="tnum-strict text-ink">{costs.NL_SEARCH} kredit</strong>
                </li>
                <li className="flex items-center justify-between text-ink-secondary">
                  <span>Saran Taktis AI</span>
                  <strong className="tnum-strict text-ink">{costs.DEEP_MATCH} kredit</strong>
                </li>
              </ul>

              <Link
                href="/credits"
                className={buttonVariants({
                  variant: "primary",
                  size: "sm",
                  className: "mt-3.5 min-h-[44px] w-full tablet:min-h-[38px]",
                })}
              >
                <span>Klaim Misi Gratis &amp; Top Up</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
