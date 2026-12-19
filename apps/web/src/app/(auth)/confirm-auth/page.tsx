import { AlertTriangle, ArrowLeft, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { AuthSplitShell } from "@/components/auth/AuthSplitShell";
import { buttonVariants } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { getAuthSessionContext } from "@/lib/auth";
import { OTP_PENDING_COOKIE_NAME, parsePendingOtpCookieValue } from "@/lib/auth/tokens";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Konfirmasi Tautan Autentikasi — Latih Karir",
  description: "Konfirmasi tautan verifikasi atau pemulihan kata sandi akun Latih Karir kamu.",
  robots: { index: false, follow: false },
};

export default async function ConfirmAuthPage() {
  const cookieStore = await cookies();
  const pending = parsePendingOtpCookieValue(cookieStore.get(OTP_PENDING_COOKIE_NAME)?.value);
  const activeSession = await getAuthSessionContext();

  if (!pending) {
    return (
      <AuthSplitShell ariaLabel="Konfirmasi Tidak Valid">
        <div className="mx-auto w-full max-w-[440px]">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-crimson-border bg-crimson-soft text-crimson">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <Chip variant="rose">TAUTAN KEDALUWARSA</Chip>
              <h1 className="mt-1 text-[22px] font-extrabold leading-tight tracking-tight text-ink">
                Konfirmasi Tidak Valid
              </h1>
            </div>
          </div>

          <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
            Sesi konfirmasi tautan email sudah kedaluwarsa atau telah digunakan. Silakan buka ulang
            tautan terbaru dari emailmu atau minta tautan baru.
          </p>

          <div className="mt-6 flex flex-col gap-3">
            <Link
              href="/login"
              className={buttonVariants({
                variant: "primary",
                size: "lg",
                className: "min-h-[46px] w-full",
              })}
            >
              Ke Halaman Masuk &rarr;
            </Link>
            <Link
              href="/forgot-password"
              className="inline-flex min-h-[42px] items-center justify-center gap-2 text-xs font-bold text-crimson transition-colors hover:text-crimson-dark"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Minta Tautan Atur Ulang Kata Sandi</span>
            </Link>
          </div>
        </div>
      </AuthSplitShell>
    );
  }

  const isRecovery = pending.type === "recovery";
  const heading = isRecovery ? "Konfirmasi Atur Ulang Kata Sandi" : "Konfirmasi Verifikasi Email";
  const description = isRecovery
    ? "Klik tombol di bawah untuk mengaktifkan sesi pemulihan dan membuat kata sandi baru untuk akun Latih Karir kamu."
    : "Klik tombol di bawah untuk menyelesaikan verifikasi email dan masuk ke akun Latih Karir kamu.";
  const submitLabel = isRecovery ? "Lanjutkan Atur Ulang Kata Sandi" : "Lanjutkan Verifikasi Email";

  return (
    <AuthSplitShell ariaLabel={heading}>
      <div className="mx-auto w-full max-w-[440px]">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-crimson-border bg-crimson-soft text-crimson">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <Chip variant="crimson">{isRecovery ? "PEMULIHAN AKUN" : "VERIFIKASI EMAIL"}</Chip>
            <h1 className="mt-1 text-[22px] font-extrabold leading-tight tracking-tight text-ink">
              {heading}
            </h1>
          </div>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-ink-secondary">{description}</p>

        {activeSession ? (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-[12px] border border-accent-gap-border bg-accent-gap-soft p-3.5 text-xs leading-relaxed text-accent-gap"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-bold">Sesi akun aktif terdeteksi</p>
              <p className="mt-0.5">
                Kamu sedang masuk sebagai{" "}
                <span className="font-bold">{activeSession.email}</span>. Hanya lanjutkan jika
                tautan ini berasal dari emailmu sendiri — melanjutkan akan mengganti sesi aktif saat
                ini.
              </p>
            </div>
          </div>
        ) : null}

        <form method="POST" action="/auth/confirm" className="mt-6 space-y-3">
          <input type="hidden" name="csrf" value={pending.csrf} />
          <button
            type="submit"
            name="intent"
            value="confirm"
            className={buttonVariants({
              variant: "primary",
              size: "lg",
              className: "min-h-[46px] w-full",
            })}
          >
            {submitLabel}
          </button>
          <button
            type="submit"
            name="intent"
            value="cancel"
            className={buttonVariants({
              variant: "secondary",
              size: "lg",
              className: "min-h-[44px] w-full",
            })}
          >
            Batal &amp; Kembali
          </button>
        </form>
      </div>
    </AuthSplitShell>
  );
}
