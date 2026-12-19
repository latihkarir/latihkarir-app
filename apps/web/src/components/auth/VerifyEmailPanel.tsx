"use client";

import { AlertTriangle, CircleCheck, LoaderCircle, MailCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { isGoogleOAuthEnabled } from "@/lib/auth/client-config";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { isValidEmail } from "@/lib/validation/auth";
import { AuthSplitShell } from "./AuthSplitShell";
import { GoogleOAuthButton } from "./GoogleOAuthButton";
import { useCooldown } from "./useCooldown";

export interface VerifyEmailPanelProps {
  email: string;
  sent?: boolean;
  cspNonce?: string | null;
}

interface ResendApiResponse {
  data?: {
    sent?: boolean;
  };
  error?: {
    code?: string;
    message?: string;
  };
}

const VERIFICATION_STEPS = [
  "1. Buka inbox atau folder Spam / Promosi",
  "2. Klik tombol Verifikasi Email & Klaim +20 Kredit (berlaku 60 menit)",
  "3. Kamu akan otomatis masuk ke AI CV Review",
] as const;

export function VerifyEmailPanel({ email, sent = false, cspNonce = null }: VerifyEmailPanelProps) {
  const router = useRouter();
  const initialEmail = email.trim().toLowerCase();
  const [targetEmail, setTargetEmail] = useState(initialEmail);
  const { cooldown, startCooldown } = useCooldown(sent ? 60 : 0);
  const [isResending, setIsResending] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isNavigatingOut, setIsNavigatingOut] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const isBusy = isResending || isGoogleLoading || isNavigatingOut;

  async function handleResendVerification() {
    if (isBusy || cooldown > 0) {
      return;
    }

    const normalizedEmail = targetEmail.trim().toLowerCase();
    if (!isValidEmail(normalizedEmail)) {
      setFeedback({
        type: "error",
        message: "Masukkan alamat email yang valid untuk mengirim ulang tautan verifikasi.",
      });
      return;
    }

    setFeedback(null);
    setIsResending(true);

    try {
      const response = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: normalizedEmail }),
      });

      let payload: ResendApiResponse | null = null;
      try {
        payload = (await response.json()) as ResendApiResponse;
      } catch {
        payload = null;
      }

      if (response.status === 429) {
        const retryHeader = response.headers.get("Retry-After");
        const parsedRetry = retryHeader ? Number.parseInt(retryHeader, 10) : Number.NaN;
        const retrySeconds =
          Number.isFinite(parsedRetry) && parsedRetry > 0 ? Math.min(parsedRetry, 3600) : 60;
        startCooldown(retrySeconds);
        setFeedback({
          type: "error",
          message:
            payload?.error?.message ??
            "Permintaan terlalu cepat. Tunggu sebentar sebelum mengirim ulang email verifikasi.",
        });
        setIsResending(false);
        return;
      }

      if (!response.ok || payload?.error || payload?.data?.sent !== true) {
        setFeedback({
          type: "error",
          message:
            payload?.error?.message ??
            "Gagal mengirim ulang email verifikasi. Coba beberapa saat lagi.",
        });
        setIsResending(false);
        return;
      }

      startCooldown(60);
      setFeedback({
        type: "success",
        message: `Email verifikasi baru telah dikirim ke ${normalizedEmail}. Cek inbox atau folder Spam/Promosi.`,
      });
      setIsResending(false);
    } catch {
      setFeedback({
        type: "error",
        message: "Terjadi gangguan jaringan saat mengirim ulang email verifikasi.",
      });
      setIsResending(false);
    }
  }

  async function handleSignOutAndNavigate(destination: "/login" | "/login?tab=register") {
    if (isBusy) {
      return;
    }
    setFeedback(null);
    setIsNavigatingOut(true);

    try {
      const supabase = createBrowserSupabaseClient();
      await supabase.auth.signOut();
    } catch {
      // Proceed to destination even if client session cookie is already absent
    } finally {
      setIsNavigatingOut(false);
      router.push(destination);
      router.refresh();
    }
  }

  return (
    <AuthSplitShell ariaLabel="Verifikasi Email Latih Karir">
      <div className="mx-auto w-full max-w-[440px]">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-accent-gap-border bg-accent-gap-soft text-accent-gap">
            <MailCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <Chip variant="amber">Belum Terverifikasi</Chip>
            <h1 className="mt-1 text-[22px] font-extrabold leading-tight tracking-tight text-ink">
              Verifikasi Email untuk Melanjutkan
            </h1>
          </div>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
          Kami menjaga keamanan fitur AI CV Review, pencarian bahasa alami, dan pelacak lamaran agar
          hanya diakses akun email yang terkonfirmasi.
        </p>

        <div className="mt-4 rounded-[14px] border border-hairline bg-canvas-alt p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold tracking-wider text-ink-muted uppercase">
              Alamat Email
            </span>
            <Chip variant="amber">Belum Terverifikasi</Chip>
          </div>

          {initialEmail ? (
            <p className="mt-1.5 break-all text-sm font-bold text-ink">{initialEmail}</p>
          ) : (
            <div className="mt-2">
              <label htmlFor="verify-email-input" className="sr-only">
                Alamat Email Terdaftar
              </label>
              <input
                id="verify-email-input"
                type="email"
                value={targetEmail}
                onChange={(event) => setTargetEmail(event.target.value)}
                disabled={isBusy}
                placeholder="Masukkan email yang kamu daftarkan"
                className="min-h-[42px] w-full rounded-[12px] border border-input-border bg-surface px-3.5 text-sm text-ink placeholder:text-ink-muted/80 focus:border-crimson focus:outline-none focus:ring-2 focus:ring-crimson/15 disabled:bg-canvas"
              />
            </div>
          )}
        </div>

        <ol className="mt-4 space-y-2">
          {VERIFICATION_STEPS.map((step) => (
            <li
              key={step}
              className="rounded-[12px] border border-hairline bg-surface px-3.5 py-2.5 text-xs font-semibold text-ink-secondary"
            >
              {step}
            </li>
          ))}
        </ol>

        {feedback ? (
          <div
            role={feedback.type === "error" ? "alert" : "status"}
            className={
              feedback.type === "success"
                ? "mt-4 flex items-start gap-2.5 rounded-[12px] border border-match-border bg-match-soft p-3 text-xs font-medium leading-relaxed text-match"
                : "mt-4 flex items-start gap-2.5 rounded-[12px] border border-crimson-border bg-crimson-soft p-3 text-xs font-medium leading-relaxed text-crimson"
            }
          >
            {feedback.type === "success" ? (
              <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{feedback.message}</span>
          </div>
        ) : null}

        <div className="mt-5 space-y-2.5">
          <Button
            type="button"
            variant="primary"
            size="lg"
            disabled={isBusy || cooldown > 0}
            onClick={handleResendVerification}
            className="min-h-[46px] w-full"
          >
            {isResending ? (
              <>
                <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Mengirim ulang email...</span>
              </>
            ) : cooldown > 0 ? (
              <span>
                Kirim Ulang dalam <span className="tnum-strict">{cooldown}</span> dtk
              </span>
            ) : (
              <span>Kirim Ulang Email Verifikasi &rarr;</span>
            )}
          </Button>

          <div className="grid grid-cols-2 gap-2.5">
            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={isBusy}
              onClick={() => handleSignOutAndNavigate("/login?tab=register")}
              className="min-h-[42px] w-full"
            >
              Ganti Email
            </Button>
            <Button
              type="button"
              variant="soft"
              size="md"
              disabled={isBusy}
              onClick={() => handleSignOutAndNavigate("/login")}
              className="min-h-[42px] w-full"
            >
              Halaman Masuk
            </Button>
          </div>
        </div>

        {isGoogleOAuthEnabled() ? (
          <div className="mt-5 border-t border-hairline pt-4">
            <p className="text-xs font-bold text-ink">Butuh masuk lebih cepat?</p>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
              Masuk dengan akun Google otomatis memverifikasi email tanpa perlu menunggu inbox.
            </p>
            <GoogleOAuthButton
              nextPath="/cv"
              disabled={isResending || isNavigatingOut}
              cspNonce={cspNonce}
              className="mt-3"
              onBeforeRedirect={() => setFeedback(null)}
              onLoadingChange={setIsGoogleLoading}
              onError={(message) => setFeedback({ type: "error", message })}
            />
          </div>
        ) : null}
      </div>
    </AuthSplitShell>
  );
}
