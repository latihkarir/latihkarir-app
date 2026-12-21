import { ArrowLeft, SearchX } from "lucide-react";
import { headers } from "next/headers";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";

export const dynamic = "force-dynamic";

export default async function NotFound() {
  // Reading request headers opts /_not-found into dynamic SSR so Next.js injects
  // the per-request CSP nonce emitted by src/proxy.ts onto all hydration scripts.
  await headers();

  return (
    <section className="mx-auto flex min-h-[calc(100vh-200px)] max-w-[600px] items-center justify-center px-4 py-12">
      <div className="w-full rounded-[22px] border border-border bg-surface p-8 text-center shadow-card">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[14px] border border-crimson-border bg-crimson-soft text-crimson">
          <SearchX className="h-6 w-6" />
        </div>

        <div className="mt-4 flex justify-center">
          <Chip variant="crimson" className="tnum-strict">
            404
          </Chip>
        </div>

        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink">
          Halaman Tidak Ditemukan
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          Tautan yang kamu buka mungkin sudah kedaluwarsa, dipindahkan, atau lowongan yang dicari
          sudah ditutup.
        </p>

        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href="/jobs"
            className={buttonVariants({
              variant: "primary",
              size: "lg",
              className: "min-h-[44px] w-full sm:w-auto",
            })}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Kembali ke Lowongan</span>
          </Link>
          <Link
            href="/"
            className={buttonVariants({
              variant: "secondary",
              size: "lg",
              className: "min-h-[44px] w-full sm:w-auto",
            })}
          >
            <span>Ke Beranda</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
