import { getActiveCvProfileForUser } from "@lamarin/db";
import { FileUp, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShareScoreStudio } from "@/components/cv/ShareScoreStudio";
import { buttonVariants } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { getAuthSessionContext } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Bagikan Kartu Skor CV | Latih Karir",
  description:
    "Buat kartu skor AI CV Review beresolusi tinggi dengan kontrol privasi, lalu bagikan untuk membuka ulasan lengkap dan 30 lowongan paling cocok.",
  robots: { index: false, follow: false },
};

export default async function ShareCvPage() {
  const session = await getAuthSessionContext();

  if (!session) {
    redirect("/login?next=/cv/share");
  }

  if (!session.isVerified) {
    redirect(`/verify-email?email=${encodeURIComponent(session.email)}`);
  }

  const cv = await getActiveCvProfileForUser(session.userId);

  if (!cv) {
    return (
      <main className="min-h-[calc(100vh-144px)] bg-canvas-alt px-4 py-12 tablet:px-6">
        <section className="mx-auto max-w-[620px] rounded-[22px] border border-border bg-surface p-6 text-center shadow-card tablet:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-crimson-border bg-crimson-soft text-crimson">
            <FileUp className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="mt-4 flex justify-center">
            <Chip variant="crimson">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Belum Ada Profil CV Aktif</span>
            </Chip>
          </div>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink">
            Unggah PDF CV Terlebih Dahulu
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
            Untuk membuat kartu skor PNG dan membuka review lengkap, unggah dulu file PDF CV-mu di
            studio AI CV Review. Prosesnya gratis dan hanya membutuhkan beberapa detik.
          </p>
          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/cv"
              className={buttonVariants({
                variant: "primary",
                size: "lg",
                className: "min-h-[44px] w-full sm:w-auto",
              })}
            >
              <span>Unggah CV di Studio</span>
            </Link>
            <Link
              href="/jobs"
              className={buttonVariants({
                variant: "secondary",
                size: "lg",
                className: "min-h-[44px] w-full sm:w-auto",
              })}
            >
              <span>Jelajahi Lowongan</span>
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-[calc(100vh-144px)] bg-canvas-alt">
      <ShareScoreStudio cv={cv} />
    </main>
  );
}
