"use client";

import { AlertTriangle, ArrowLeft, Info, LoaderCircle, MailCheck } from "lucide-react";
import Link from "next/link";
import { type SyntheticEvent, useState } from "react";
import { TurnstileWidget } from "@/components/security/TurnstileWidget";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { getTurnstileSiteKey } from "@/lib/auth/client-config";
import { isValidEmail } from "@/lib/validation/auth";
import { useCooldown } from "./useCooldown";
import { AuthSplitShell } from "./AuthSplitShell";

export interface ForgotPasswordFormProps {
  cspNonce?: string | null;
}

export function ForgotPasswordForm({ cspNonce = null }: ForgotPasswordFormProps) {
  const [email, setEmail] = useState("");
  const [sentEmail, setSentEmail] = useState<string | null>(null);
  const { cooldown, startCooldown } = useCooldown(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const turnstileEnabled = Boolean(getTurnstileSiteKey());

  async function requestPasswordReset(targetEmail: string) {
    if (turnstileEnabled && !captchaToken) {
      setErrorMessage("Selesaikan verifikasi keamanan terlebih dahulu.");
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: targetEmail,
          ...(captchaToken ? { turnstileToken: captchaToken } : {}),
        }),
      });

      const parsedBody = (await response.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;

      if (!response.ok) {
        if (response.status === 429 && cooldown <= 0) {
          startCooldown(60);
        }
        setErrorMessage(
          parsedBody?.error?.message ??
            "Gagal mengirim tautan atur ulang. Pastikan alamat emailmu benar.",
        );
        setIsSubmitting(false);
        setTurnstileResetKey((prev) => prev + 1);
        return;
      }

      setSentEmail(targetEmail);
      startCooldown(60);
      setIsSubmitting(false);
      setTurnstileResetKey((prev) => prev + 1);
    } catch {
      setErrorMessage("Terjadi gangguan koneksi saat mengirim email. Silakan coba lagi.");
      setIsSubmitting(false);
      setTurnstileResetKey((prev) => prev + 1);
    }
  }

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!isValidEmail(normalizedEmail)) {
      setErrorMessage("Masukkan alamat email yang valid.");
      return;
    }

    await requestPasswordReset(normalizedEmail);
  }

  async function handleResend() {
    if (!sentEmail || isSubmitting || cooldown > 0) {
      return;
    }
    await requestPasswordReset(sentEmail);
  }

  return (
    <AuthSplitShell ariaLabel="Atur Ulang Kata Sandi Latih Karir">
      <div className="mx-auto w-full max-w-[440px]">
        <Chip variant="crimson">ATUR ULANG SANDI</Chip>
        <h1 className="mt-3 text-[24px] font-extrabold tracking-[-0.025em] text-ink">
          Lupa Kata Sandi?
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
          Masukkan email akun Latih Karir kamu. Kami akan mengirimkan tautan aman untuk membuat kata
          sandi baru.
        </p>

        {errorMessage ? (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-[12px] border border-crimson-border bg-crimson-soft p-3 text-xs font-medium leading-relaxed text-crimson"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        {sentEmail ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-[14px] border border-match-border bg-match-soft p-4">
              <div className="flex items-start gap-3">
                <MailCheck className="mt-0.5 h-5 w-5 shrink-0 text-match" aria-hidden="true" />
                <div className="space-y-1 text-sm leading-relaxed text-ink-secondary">
                  <p className="font-bold text-ink">Tautan atur ulang sudah dikirim</p>
                  <p>
                    Periksa inbox atau folder Spam/Promosi pada email{" "}
                    <span className="break-all font-bold text-ink">{sentEmail}</span>.
                  </p>
                  <p className="text-xs font-semibold text-match">
                    Tautan berlaku selama 60 menit sejak dikirim.
                  </p>
                </div>
              </div>
            </div>

            <TurnstileWidget
              cspNonce={cspNonce}
              resetKey={turnstileResetKey}
              onTokenChange={setCaptchaToken}
            />

            <Button
              type="button"
              variant="secondary"
              size="lg"
              disabled={isSubmitting || cooldown > 0}
              onClick={handleResend}
              className="min-h-[44px] w-full"
            >
              {isSubmitting ? (
                <>
                  <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Mengirim ulang...</span>
                </>
              ) : cooldown > 0 ? (
                <span>
                  Kirim ulang dalam <span className="tnum-strict">{cooldown}</span> dtk
                </span>
              ) : (
                <span>Kirim Ulang Tautan</span>
              )}
            </Button>

            <button
              type="button"
              onClick={() => {
                setSentEmail(null);
                setErrorMessage(null);
              }}
              className="min-h-[42px] w-full cursor-pointer rounded-full text-center text-xs font-bold text-ink-secondary hover:bg-canvas hover:text-ink"
            >
              Gunakan alamat email lain
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
            <div>
              <label htmlFor="forgot-email" className="block text-xs font-bold text-ink">
                Email Terdaftar
              </label>
              <input
                id="forgot-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={isSubmitting}
                placeholder="nama@email.com"
                className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-input-border bg-surface-input px-3.5 text-sm text-ink placeholder:text-ink-muted/80 focus:border-crimson focus:bg-surface focus:outline-none focus:ring-2 focus:ring-crimson/15 disabled:bg-canvas"
              />
            </div>

            <TurnstileWidget
              cspNonce={cspNonce}
              resetKey={turnstileResetKey}
              onTokenChange={setCaptchaToken}
            />

            <div className="flex items-start gap-2.5 rounded-[12px] border border-hairline bg-canvas-alt p-3 text-xs leading-relaxed text-ink-secondary">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-crimson" aria-hidden="true" />
              <span>Tautan atur ulang kata sandi berlaku selama 60 menit setelah dikirim.</span>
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
                  <span>Mengirim tautan...</span>
                </>
              ) : (
                <span>Kirim Tautan Atur Ulang</span>
              )}
            </Button>
          </form>
        )}

        <div className="mt-5 rounded-[12px] border border-accent-gap-border bg-accent-gap-soft p-3.5 text-xs leading-relaxed text-accent-gap">
          <span className="font-bold">Masuk pakai Google?</span> Jika akunmu dibuat lewat tombol
          Google, kamu tidak memerlukan kata sandi. Langsung pilih Lanjutkan dengan Google di
          halaman masuk.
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
