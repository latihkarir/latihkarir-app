"use client";

import { ArrowRight, CheckCircle2, Eye, EyeOff, Info, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { type SyntheticEvent, useEffect, useState } from "react";
import { TurnstileWidget } from "@/components/security/TurnstileWidget";
import { Button } from "@/components/ui/Button";
import { getTurnstileSiteKey } from "@/lib/auth/client-config";
import {
  isValidReferralCode,
  normalizeReferralCode,
  readPendingReferralCode,
  savePendingReferralCode,
  syncPendingReferralCode,
} from "@/lib/credits/client";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { isValidEmail, MIN_PASSWORD_LENGTH } from "@/lib/validation/auth";
import { formatSupabaseAuthError } from "./authErrors";

export interface RegisterFormProps {
  email: string;
  onEmailChange: (value: string) => void;
  safeNext: string;
  initialReferralCode?: string | null;
  referralCode?: string;
  onReferralCodeChange?: (value: string) => void;
  hideReferralField?: boolean;
  isBusy: boolean;
  onSubmittingChange: (submitting: boolean) => void;
  onError: (message: string | null) => void;
  cspNonce?: string | null;
}

export function RegisterForm({
  email,
  onEmailChange,
  safeNext,
  initialReferralCode = null,
  referralCode,
  onReferralCodeChange,
  hideReferralField = false,
  isBusy,
  onSubmittingChange,
  onError,
  cspNonce = null,
}: RegisterFormProps) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [internalReferralCode, setInternalReferralCode] = useState(() =>
    initialReferralCode ? normalizeReferralCode(initialReferralCode) : "",
  );
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const turnstileEnabled = Boolean(getTurnstileSiteKey());

  const isControlledReferral = typeof referralCode === "string" && Boolean(onReferralCodeChange);
  const activeReferralCode = isControlledReferral ? referralCode : internalReferralCode;
  const normalizedReferral = normalizeReferralCode(activeReferralCode);
  const hasValidReferral = isValidReferralCode(activeReferralCode);

  useEffect(() => {
    if (isControlledReferral) {
      return;
    }
    if (initialReferralCode) {
      const normalized = normalizeReferralCode(initialReferralCode);
      setInternalReferralCode(normalized);
      syncPendingReferralCode(normalized);
      return;
    }
    const stored = readPendingReferralCode();
    if (stored) {
      setInternalReferralCode((prev) => (prev.trim().length > 0 ? prev : stored));
    }
  }, [initialReferralCode, isControlledReferral]);

  function handleReferralInputChange(rawValue: string) {
    const upper = rawValue.toUpperCase();
    if (isControlledReferral && onReferralCodeChange) {
      onReferralCodeChange(upper);
      return;
    }
    setInternalReferralCode(upper);
    syncPendingReferralCode(upper);
  }

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isBusy || isSubmitting) {
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const trimmedName = fullName.trim();
    const cleanedReferral = normalizeReferralCode(activeReferralCode);

    if (!isValidEmail(normalizedEmail)) {
      onError("Masukkan alamat email aktif yang valid.");
      return;
    }
    if (cleanedReferral.length > 0 && !isValidReferralCode(cleanedReferral)) {
      onError("Format kode referral tidak valid. Gunakan format LMR-XXXXXX.");
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      onError(`Kata sandi minimal harus terdiri dari ${MIN_PASSWORD_LENGTH} karakter.`);
      return;
    }
    if (password !== confirmPassword) {
      onError("Konfirmasi kata sandi belum cocok. Periksa kembali.");
      return;
    }
    if (turnstileEnabled && !captchaToken) {
      onError("Selesaikan verifikasi keamanan terlebih dahulu.");
      return;
    }

    onError(null);
    setIsSubmitting(true);
    onSubmittingChange(true);

    if (cleanedReferral.length > 0) {
      savePendingReferralCode(cleanedReferral);
    }

    try {
      const supabase = createBrowserSupabaseClient();
      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          data: trimmedName ? { full_name: trimmedName } : undefined,
          emailRedirectTo: `${window.location.origin}/auth/confirm?next=/cv`,
          ...(captchaToken ? { captchaToken } : {}),
        },
      });

      if (error) {
        onError(formatSupabaseAuthError(error.message, "register"));
        setIsSubmitting(false);
        onSubmittingChange(false);
        setTurnstileResetKey((prev) => prev + 1);
        return;
      }

      if (!data.session || !data.user?.email_confirmed_at) {
        router.replace(`/verify-email?email=${encodeURIComponent(normalizedEmail)}&sent=1`);
        router.refresh();
        return;
      }

      window.location.assign(safeNext);
    } catch {
      onError("Terjadi gangguan jaringan saat mendaftar. Silakan coba lagi.");
      setIsSubmitting(false);
      onSubmittingChange(false);
      setTurnstileResetKey((prev) => prev + 1);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="auth-register-fullname" className="block text-xs font-bold text-ink">
            Nama Lengkap <span className="font-normal text-ink-muted">(opsional)</span>
          </label>
          <input
            id="auth-register-fullname"
            name="fullName"
            type="text"
            autoComplete="name"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            disabled={isBusy}
            placeholder="Nadia Kusuma"
            className="mt-1.5 min-h-[42px] w-full rounded-[12px] border border-input-border bg-surface-input px-3 text-sm text-ink placeholder:text-ink-muted/80 focus:border-crimson focus:bg-surface focus:outline-none focus:ring-2 focus:ring-crimson/15 disabled:bg-canvas"
          />
        </div>

        <div>
          <label htmlFor="auth-register-email" className="block text-xs font-bold text-ink">
            Email Aktif
          </label>
          <input
            id="auth-register-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => onEmailChange(event.target.value)}
            disabled={isBusy}
            placeholder="nama@email.com"
            className="mt-1.5 min-h-[42px] w-full rounded-[12px] border border-input-border bg-surface-input px-3 text-sm text-ink placeholder:text-ink-muted/80 focus:border-crimson focus:bg-surface focus:outline-none focus:ring-2 focus:ring-crimson/15 disabled:bg-canvas"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="auth-register-password" className="block text-xs font-bold text-ink">
            Kata Sandi
          </label>
          <div className="relative mt-1.5">
            <input
              id="auth-register-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              minLength={MIN_PASSWORD_LENGTH}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={isBusy}
              placeholder={`Min. ${MIN_PASSWORD_LENGTH} karakter`}
              className="min-h-[42px] w-full rounded-[12px] border border-input-border bg-surface-input pl-3 pr-10 text-sm text-ink placeholder:text-ink-muted/80 focus:border-crimson focus:bg-surface focus:outline-none focus:ring-2 focus:ring-crimson/15 disabled:bg-canvas"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
              className="absolute right-0 top-0 flex h-[42px] w-[40px] cursor-pointer items-center justify-center rounded-r-[12px] text-ink-muted hover:text-ink"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="auth-register-confirm-password"
            className="block text-xs font-bold text-ink"
          >
            Konfirmasi
          </label>
          <div className="relative mt-1.5">
            <input
              id="auth-register-confirm-password"
              name="confirmPassword"
              type={showConfirmPassword ? "text" : "password"}
              autoComplete="new-password"
              minLength={MIN_PASSWORD_LENGTH}
              required
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              disabled={isBusy}
              placeholder="Ulangi sandi"
              className="min-h-[42px] w-full rounded-[12px] border border-input-border bg-surface-input pl-3 pr-10 text-sm text-ink placeholder:text-ink-muted/80 focus:border-crimson focus:bg-surface focus:outline-none focus:ring-2 focus:ring-crimson/15 disabled:bg-canvas"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              aria-label={
                showConfirmPassword
                  ? "Sembunyikan konfirmasi kata sandi"
                  : "Tampilkan konfirmasi kata sandi"
              }
              className="absolute right-0 top-0 flex h-[42px] w-[40px] cursor-pointer items-center justify-center rounded-r-[12px] text-ink-muted hover:text-ink"
            >
              {showConfirmPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {!hideReferralField ? (
        <div>
          <label htmlFor="auth-register-referral" className="block text-xs font-bold text-ink">
            Kode Referral{" "}
            <span className="font-normal text-ink-muted">(opsional · +5 kredit)</span>
          </label>
          <input
            id="auth-register-referral"
            name="referralCode"
            type="text"
            maxLength={20}
            value={activeReferralCode}
            onChange={(event) => handleReferralInputChange(event.target.value)}
            disabled={isBusy}
            placeholder="Contoh: LMR-AB12CD"
            className="mt-1.5 min-h-[42px] w-full rounded-[12px] border border-input-border bg-surface-input px-3 text-sm uppercase text-ink placeholder:normal-case placeholder:text-ink-muted/80 focus:border-crimson focus:bg-surface focus:outline-none focus:ring-2 focus:ring-crimson/15 disabled:bg-canvas"
          />
          {hasValidReferral ? (
            <p className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-match">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Kode <strong>{normalizedReferral}</strong> siap ditautkan otomatis via Google maupun
                email.
              </span>
            </p>
          ) : normalizedReferral.length > 0 ? (
            <p className="mt-1.5 text-xs text-accent-gap">
              Format kode harus seperti LMR-AB12CD (6–10 huruf/angka setelah LMR-).
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="flex items-start gap-2.5 rounded-[12px] border border-crimson-border bg-crimson-soft p-3 text-xs leading-relaxed text-ink-secondary">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-crimson" aria-hidden="true" />
        <span>
          Setelah email terkonfirmasi, kamu langsung memperoleh{" "}
          <strong className="font-bold text-ink">+20 kredit awal</strong> untuk mencoba AI CV Review
          &amp; Pencarian Pintar. Katalog &amp; pelacak lamaran tetap gratis 100%.
        </span>
      </div>

      <TurnstileWidget
        cspNonce={cspNonce}
        resetKey={turnstileResetKey}
        onTokenChange={setCaptchaToken}
      />

      <Button
        type="submit"
        variant="primary"
        size="lg"
        disabled={isBusy}
        className="min-h-[46px] w-full"
      >
        {isSubmitting ? (
          <>
            <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Membuat akun...</span>
          </>
        ) : (
          <>
            <span>Buat Akun &amp; Dapatkan +20 Kredit</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </>
        )}
      </Button>
    </form>
  );
}
