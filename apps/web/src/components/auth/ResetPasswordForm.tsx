"use client";

import { AlertTriangle, ArrowLeft, Eye, EyeOff, LoaderCircle, Lock } from "lucide-react";
import Link from "next/link";
import { type SyntheticEvent, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { MIN_PASSWORD_LENGTH } from "@/lib/validation/auth";
import { AuthSplitShell } from "./AuthSplitShell";

export interface ResetPasswordFormProps {
  hasActiveSession?: boolean;
}

export function ResetPasswordForm({ hasActiveSession = false }: ResetPasswordFormProps) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [needsRecoveryLink, setNeedsRecoveryLink] = useState(false);

  if (!hasActiveSession) {
    return (
      <AuthSplitShell ariaLabel="Tautan Atur Ulang Tidak Valid">
        <div className="mx-auto w-full max-w-[440px]">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-crimson-border bg-crimson-soft text-crimson">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <Chip variant="rose">TAUTAN KEDALUWARSA</Chip>
              <h1 className="mt-1.5 text-[22px] font-extrabold leading-tight tracking-tight text-ink">
                Tautan Atur Ulang Tidak Valid
              </h1>
            </div>
          </div>

          <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
            Sesi pemulihan kata sandi tidak ditemukan atau tautan dari email sudah kedaluwarsa.
            Minta tautan baru agar kamu bisa membuat kata sandi baru dengan aman.
          </p>

          <div className="mt-6">
            <Link
              href="/forgot-password"
              className={buttonVariants({
                variant: "primary",
                size: "lg",
                className: "min-h-[46px] w-full",
              })}
            >
              Minta Tautan Atur Ulang Baru &rarr;
            </Link>
          </div>

          <div className="mt-5 border-t border-hairline pt-4">
            <Link
              href="/login"
              className="inline-flex min-h-[40px] items-center gap-2 text-xs font-bold text-crimson transition-colors hover:text-crimson-dark"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Kembali ke Halaman Masuk</span>
            </Link>
          </div>
        </div>
      </AuthSplitShell>
    );
  }

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      setErrorMessage(
        `Kata sandi baru minimal harus terdiri dari ${MIN_PASSWORD_LENGTH} karakter.`,
      );
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Konfirmasi kata sandi belum cocok. Periksa kembali.");
      return;
    }

    setErrorMessage(null);
    setNeedsRecoveryLink(false);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ password }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: { code?: string; message?: string };
        } | null;
        const message = body?.error?.message;

        if (response.status === 401 || response.status === 403) {
          setErrorMessage(
            message || "Sesi atur ulang kata sandi tidak ditemukan atau tautan sudah kedaluwarsa.",
          );
          setNeedsRecoveryLink(true);
        } else {
          setErrorMessage(message || "Gagal memperbarui kata sandi. Silakan coba lagi.");
        }
        setIsSubmitting(false);
        return;
      }

      window.location.assign("/cv");
    } catch {
      setErrorMessage("Terjadi gangguan koneksi saat menyimpan kata sandi baru.");
      setIsSubmitting(false);
    }
  }

  return (
    <AuthSplitShell ariaLabel="Buat Kata Sandi Baru">
      <div className="mx-auto w-full max-w-[440px]">
        <Chip variant="crimson">KATA SANDI BARU</Chip>
        <h1 className="mt-3 text-[24px] font-extrabold leading-tight tracking-tight text-ink">
          Buat Kata Sandi Baru
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
          Pilih kata sandi baru minimal {MIN_PASSWORD_LENGTH} karakter agar akun Latih Karir kamu
          tetap aman.
        </p>

        {errorMessage ? (
          <div
            role="alert"
            className="mt-4 space-y-2 rounded-[12px] border border-crimson-border bg-crimson-soft p-3 text-xs font-medium leading-relaxed text-crimson"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
            {needsRecoveryLink ? (
              <div className="pl-6">
                <Link
                  href="/forgot-password"
                  className="inline-flex items-center font-bold text-crimson underline underline-offset-2 hover:text-crimson-dark"
                >
                  Minta tautan atur ulang baru &rarr;
                </Link>
              </div>
            ) : null}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div>
            <label htmlFor="reset-password" className="block text-xs font-bold text-ink">
              Kata Sandi Baru
            </label>
            <div className="relative mt-1.5">
              <input
                id="reset-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                minLength={MIN_PASSWORD_LENGTH}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={isSubmitting}
                placeholder={`Minimal ${MIN_PASSWORD_LENGTH} karakter`}
                className="min-h-[44px] w-full rounded-[12px] border border-input-border bg-surface-input pl-3.5 pr-11 text-sm text-ink placeholder:text-ink-muted/80 focus:border-crimson focus:bg-surface focus:outline-none focus:ring-2 focus:ring-crimson/15 disabled:bg-canvas"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                className="absolute right-0 top-0 flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-r-[12px] text-ink-muted hover:text-ink"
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
            <label htmlFor="reset-confirm-password" className="block text-xs font-bold text-ink">
              Konfirmasi Kata Sandi Baru
            </label>
            <div className="relative mt-1.5">
              <input
                id="reset-confirm-password"
                name="confirmPassword"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                minLength={MIN_PASSWORD_LENGTH}
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                disabled={isSubmitting}
                placeholder="Ulangi kata sandi baru"
                className="min-h-[44px] w-full rounded-[12px] border border-input-border bg-surface-input pl-3.5 pr-11 text-sm text-ink placeholder:text-ink-muted/80 focus:border-crimson focus:bg-surface focus:outline-none focus:ring-2 focus:ring-crimson/15 disabled:bg-canvas"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={
                  showConfirmPassword
                    ? "Sembunyikan konfirmasi kata sandi"
                    : "Tampilkan konfirmasi kata sandi"
                }
                className="absolute right-0 top-0 flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-r-[12px] text-ink-muted hover:text-ink"
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={isSubmitting}
            className="min-h-[46px] w-full"
          >
            {isSubmitting ? (
              <>
                <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Menyimpan kata sandi...</span>
              </>
            ) : (
              <>
                <Lock className="h-4 w-4" aria-hidden="true" />
                <span>Simpan Kata Sandi Baru</span>
              </>
            )}
          </Button>
        </form>

        <div className="mt-5 border-t border-hairline pt-4">
          <Link
            href="/login"
            className="inline-flex min-h-[40px] items-center gap-2 text-xs font-bold text-crimson transition-colors hover:text-crimson-dark"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Kembali ke Halaman Masuk</span>
          </Link>
        </div>
      </div>
    </AuthSplitShell>
  );
}
