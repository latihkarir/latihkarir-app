"use client";

import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { Button, buttonVariants } from "@/components/ui/Button";
import { reportClientBoundaryError } from "@/lib/monitoring/client-report";

export interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  useEffect(() => {
    console.error("[LatihKarirErrorBoundary]", error.digest ?? error.message);
    reportClientBoundaryError("route", error);
  }, [error]);

  return (
    <section className="mx-auto flex min-h-[calc(100vh-200px)] max-w-[600px] items-center justify-center px-4 py-12">
      <div className="w-full rounded-[22px] border border-hairline bg-surface p-8 text-center shadow-card">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[14px] border border-crimson-border bg-crimson-soft text-crimson">
          <AlertTriangle className="h-6 w-6" />
        </div>

        <h1 className="mt-5 text-xl font-extrabold tracking-tight text-ink">
          Terjadi Kendala Saat Memuat Halaman
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          Sistem mengalami gangguan sementara ketika memproses permintaanmu. Kamu dapat mencoba
          memuat ulang halaman ini atau kembali ke beranda.
        </p>

        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button
            variant="primary"
            size="lg"
            onClick={reset}
            className="min-h-[44px] w-full sm:w-auto"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Coba Lagi</span>
          </Button>
          <Link
            href="/"
            className={buttonVariants({
              variant: "secondary",
              size: "lg",
              className: "min-h-[44px] w-full sm:w-auto",
            })}
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Kembali ke Beranda</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
