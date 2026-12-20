import { ArrowRight, Clock3 } from "lucide-react";
import Link from "next/link";
import type { AuthSessionContext } from "@/lib/auth";

export interface TopAnnouncementBarProps {
  session: AuthSessionContext | null;
}

export function TopAnnouncementBar({ session }: TopAnnouncementBarProps) {
  const isVerified = Boolean(session?.isVerified);
  const message = isVerified
    ? "Check-in harian & selesaikan misi gratis untuk tambah Kredit AI CV Review & Pencarian Pintar."
    : "Daftar gratis pakai Google & klaim Kredit awal untuk AI CV Review, Pencarian AI, & Persiapan Karier.";

  return (
    <aside
      aria-label="Informasi Promo & Pembaruan"
      className="border-b border-white/10 bg-obsidian text-cream"
    >
      <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-2.5 px-4 py-2 text-xs tablet:px-6 desktop:px-10">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span className="shrink-0 rounded-full bg-crimson-bright px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-white uppercase">
            {isVerified ? "KREDIT AKTIF" : "BONUS AKUN BARU"}
          </span>

          {/* Mobile (< tablet): Seamless infinite marquee (2 identical halves, zero track gap -> zero jump) */}
          <div className="relative min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_14px,black_calc(100%-14px),transparent)] tablet:hidden">
            <div className="flex w-max animate-ticker items-center will-change-transform hover:[animation-play-state:paused]">
              <p className="inline-flex shrink-0 items-center whitespace-nowrap text-cream/90">
                <span>{message}</span>
                <span
                  aria-hidden="true"
                  className="mx-5 inline-block h-1 w-1 shrink-0 rounded-full bg-crimson-bright/85"
                />
              </p>
              <span
                aria-hidden="true"
                className="inline-flex shrink-0 items-center whitespace-nowrap text-cream/90"
              >
                <span>{message}</span>
                <span className="mx-5 inline-block h-1 w-1 shrink-0 rounded-full bg-crimson-bright/85" />
              </span>
            </div>
          </div>

          {/* Tablet & Desktop: Clean static copy */}
          <p className="hidden truncate text-cream/90 tablet:block">{message}</p>
        </div>

        <div className="hidden shrink-0 items-center gap-4 tablet:flex">
          <span className="hidden items-center gap-1.5 text-cream/70 desktop:inline-flex">
            <Clock3 className="h-3.5 w-3.5 text-crimson-border" aria-hidden="true" />
            <span>Update lowongan baru tiap hari</span>
          </span>
          <Link
            href={isVerified ? "/credits" : "/register"}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11.5px] font-bold text-white transition-colors hover:border-white/45 hover:bg-white/20"
          >
            <span>{isVerified ? "Buka Dompet Kredit" : "Klaim Kredit Gratis"}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </aside>
  );
}
