"use client";

import { ArrowRight, Eye, EyeOff, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type SyntheticEvent, useState } from "react";
import { TurnstileWidget } from "@/components/security/TurnstileWidget";
import { Button } from "@/components/ui/Button";
import { getTurnstileSiteKey } from "@/lib/auth/client-config";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { isValidEmail } from "@/lib/validation/auth";
import { formatSupabaseAuthError, isUnconfirmedEmailError } from "./authErrors";

export interface LoginFormProps {
  email: string;
  onEmailChange: (value: string) => void;
  safeNext: string;
  isBusy: boolean;
  onSubmittingChange: (submitting: boolean) => void;
  onError: (message: string | null) => void;
  cspNonce?: string | null;
}

export function LoginForm({
  email,
  onEmailChange,
  safeNext,
  isBusy,
  onSubmittingChange,
  onError,
  cspNonce = null,
}: LoginFormProps) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const turnstileEnabled = Boolean(getTurnstileSiteKey());

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isBusy || isSubmitting) {
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!isValidEmail(normalizedEmail)) {
      onError("Masukkan alamat email yang valid.");
      return;
    }
    if (!password) {
      onError("Masukkan kata sandi akunmu.");
      return;
    }
    if (turnstileEnabled && !captchaToken) {
      onError("Selesaikan verifikasi keamanan terlebih dahulu.");
      return;
    }

    onError(null);
    setIsSubmitting(true);
    onSubmittingChange(true);

    try {
      const supabase = createBrowserSupabaseClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
        ...(captchaToken ? { options: { captchaToken } } : {}),
      });

      if (error) {
        if (isUnconfirmedEmailError(error.message, error.code)) {
          router.replace(`/verify-email?email=${encodeURIComponent(normalizedEmail)}&sent=1`);
          router.refresh();
          return;
        }
        onError(formatSupabaseAuthError(error.message, "login", error.code));
        setIsSubmitting(false);
        onSubmittingChange(false);
        setTurnstileResetKey((prev) => prev + 1);
        return;
      }

      if (!data.user?.email_confirmed_at) {
        router.replace(`/verify-email?email=${encodeURIComponent(normalizedEmail)}&sent=1`);
        router.refresh();
        return;
      }

      window.location.assign(safeNext);
    } catch {
      onError("Terjadi gangguan jaringan saat mencoba masuk. Silakan coba lagi.");
      setIsSubmitting(false);
      onSubmittingChange(false);
      setTurnstileResetKey((prev) => prev + 1);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
      <div>
        <label htmlFor="auth-login-email" className="block text-xs font-bold text-ink">
          Email
        </label>
        <input
          id="auth-login-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => onEmailChange(event.target.value)}
          disabled={isBusy}
          placeholder="nama@email.com"
          className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-input-border bg-surface-input px-3.5 text-sm text-ink placeholder:text-ink-muted/80 focus:border-crimson focus:bg-surface focus:outline-none focus:ring-2 focus:ring-crimson/15 disabled:bg-canvas"
        />
      </div>

      <div>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="auth-login-password" className="block text-xs font-bold text-ink">
            Kata Sandi
          </label>
          <Link
            href="/forgot-password"
            className="inline-flex min-h-[32px] items-center px-1 text-xs font-bold text-crimson hover:text-crimson-dark"
          >
            Lupa sandi?
          </Link>
        </div>
        <div className="relative mt-1">
          <input
            id="auth-login-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={isBusy}
            placeholder="Masukkan kata sandi"
            className="min-h-[44px] w-full rounded-[12px] border border-input-border bg-surface-input pl-3.5 pr-11 text-sm text-ink placeholder:text-ink-muted/80 focus:border-crimson focus:bg-surface focus:outline-none focus:ring-2 focus:ring-crimson/15 disabled:bg-canvas"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
            className="absolute right-0 top-0 flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-r-[12px] text-ink-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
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
        className="mt-2 min-h-[46px] w-full"
      >
        {isSubmitting ? (
          <>
            <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Sedang masuk...</span>
          </>
        ) : (
          <>
            <span>Masuk ke Latih Karir</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </>
        )}
      </Button>
    </form>
  );
}
