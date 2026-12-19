import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { VerifyEmailPanel } from "@/components/auth/VerifyEmailPanel";
import { getAuthSessionContext } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Verifikasi Email — Latih Karir",
  description:
    "Konfirmasi alamat email kamu untuk mengaktifkan akses AI CV Review dan fitur pencari kerja Latih Karir.",
  robots: { index: false, follow: false },
};

interface VerifyEmailPageProps {
  searchParams: Promise<{
    email?: string;
    sent?: string;
  }>;
}

export default async function VerifyEmailPage({ searchParams }: VerifyEmailPageProps) {
  const [params, session, headerStore] = await Promise.all([
    searchParams,
    getAuthSessionContext(),
    headers(),
  ]);

  if (session?.isVerified) {
    redirect("/cv");
  }

  const email = params.email?.trim() || session?.email || "";
  const sent = params.sent === "1" || params.sent === "true";
  const cspNonce = headerStore.get("x-nonce") ?? null;

  return <VerifyEmailPanel email={email} sent={sent} cspNonce={cspNonce} />;
}
