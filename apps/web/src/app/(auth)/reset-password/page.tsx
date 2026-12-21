import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";
import { getAuthSessionContext } from "@/lib/auth";
import { hasValidRecoverySession } from "@/lib/auth/tokens";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Buat Kata Sandi Baru — Latih Karir",
  description: "Atur kata sandi baru untuk mengamankan akun Latih Karir kamu.",
  robots: { index: false, follow: false },
};

export default async function ResetPasswordPage() {
  const session = await getAuthSessionContext();
  const hasActiveRecoverySession = Boolean(
    session?.isVerified && (await hasValidRecoverySession(session.userId)),
  );

  return <ResetPasswordForm hasActiveSession={hasActiveRecoverySession} />;
}
