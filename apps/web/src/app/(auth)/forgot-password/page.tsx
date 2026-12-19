import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";
import { getAuthSessionContext } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Lupa Kata Sandi — Latih Karir",
  description: "Kirim tautan aman untuk mengatur ulang kata sandi akun Latih Karir kamu.",
  robots: { index: false, follow: false },
};

export default async function ForgotPasswordPage() {
  const session = await getAuthSessionContext();

  if (session?.isVerified) {
    redirect("/cv");
  }

  const headerStore = await headers();
  const cspNonce = headerStore.get("x-nonce") ?? null;

  return <ForgotPasswordForm cspNonce={cspNonce} />;
}
