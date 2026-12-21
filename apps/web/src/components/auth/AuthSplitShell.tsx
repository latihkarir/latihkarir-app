import { ArrowLeft, CheckCircle2, Globe, Sparkles } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/ui/BrandLogo";

export interface AuthSplitShellProps {
  children: ReactNode;
  ariaLabel?: string;
}

/**
 * Full-viewport floating split-card auth shell matching `login.html` in the Latih Karir prototype:
 * - Blurred editorial backdrop (`login-journey.jpg`)
 * - Compact crimson top banner on mobile (`< desktop`)
 * - Left clean auth pane with brand mark, back link, form slot, and privacy footer
 * - Right editorial photo stage on desktop (`>= 1120px`) with inverted white `+20 Kredit` cutout card
 */
export function AuthSplitShell({
  children,
  ariaLabel = "Masuk dan Daftar Akun Latih Karir",
}: AuthSplitShellProps) {
  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-obsidian p-0 tablet:p-6 desktop:p-8">
      {/* Full-Viewport Blurred Editorial Backdrop */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        {/* biome-ignore lint/performance/noImgElement: static local editorial backdrop */}
        <img
          src="/images/login-journey.jpg"
          alt=""
          className="h-full w-full scale-110 object-cover opacity-40 blur-2xl"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-obsidian/80 via-obsidian/70 to-crimson-deep/45" />
      </div>

      {/* Floating Split-Card Shell */}
      <div className="relative z-10 grid min-h-screen w-full max-w-[1120px] grid-cols-1 overflow-hidden bg-surface shadow-elevated tablet:min-h-[680px] tablet:rounded-[28px] desktop:grid-cols-[1.06fr_0.94fr]">
        {/* Left Clean Auth Pane */}
        <section aria-label={ariaLabel} className="flex flex-col justify-between bg-surface">
          {/* Mobile-Only Compact Crimson Banner */}
          <div className="flex items-center justify-between gap-3 bg-crimson-hero px-5 py-3.5 text-white desktop:hidden">
            <Link href="/" className="inline-flex items-center gap-2 font-extrabold tracking-tight">
              <span className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-white">
                <BrandMark size={18} variant="borderless" decorative />
              </span>
              <span className="text-sm">Latih Karir</span>
            </Link>
            <span className="rounded-full border border-white/25 bg-white/15 px-2.5 py-0.5 text-[11px] font-extrabold text-white">
              +20 Kredit Awal
            </span>
          </div>

          <div className="flex flex-1 flex-col justify-between px-5 py-6 tablet:px-9 tablet:py-8 desktop:px-11 desktop:py-9">
            {/* Top Bar */}
            <div className="flex items-center justify-between gap-3">
              <Link
                href="/"
                className="hidden items-center gap-2.5 text-base font-extrabold tracking-tight text-ink desktop:inline-flex"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-crimson shadow-sm">
                  <BrandMark size={19} variant="borderless-dark" decorative />
                </span>
                <span>Latih Karir</span>
              </Link>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-canvas px-3 py-1.5 text-xs font-bold text-ink-secondary transition-colors hover:border-border-strong hover:text-ink"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Beranda</span>
              </Link>
            </div>

            {/* Form Slot */}
            <div className="my-6 flex-1 flex flex-col justify-center">{children}</div>

            {/* Bottom Micro-Footer */}
            <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-t border-hairline pt-4 text-[11.5px] text-ink-muted desktop:justify-start">
              <span>Bonus +20 daftar · +10 profil</span>
              <span aria-hidden="true">&middot;</span>
              <span>Data CV bisa dihapus 1-klik</span>
              <span aria-hidden="true">&middot;</span>
              <Link
                href="/pricing#faq"
                className="font-semibold text-ink-secondary underline-offset-2 hover:text-crimson hover:underline"
              >
                Syarat &amp; Privasi
              </Link>
            </div>
          </div>
        </section>

        {/* Right Editorial Photo Stage (Desktop >= 1120px) */}
        <aside
          aria-label="Sorotan Ekosistem Latih Karir"
          className="hidden bg-surface p-3.5 desktop:block"
        >
          <div className="relative h-full min-h-[640px] w-full overflow-hidden rounded-[22px] bg-obsidian">
            {/* biome-ignore lint/performance/noImgElement: static local editorial photo */}
            <img
              src="/images/login-journey.jpg"
              alt="Kandidat muda profesional di gedung perkantoran Jakarta"
              className="h-full w-full object-cover"
            />
            <div
              className="absolute inset-0 bg-gradient-to-t from-obsidian/90 via-obsidian/30 to-obsidian/25"
              aria-hidden="true"
            />

            {/* Top-Left Floating Brand */}
            <div className="absolute top-5 left-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-obsidian/55 px-3 py-1.5 text-xs font-extrabold text-white backdrop-blur-md">
              <BrandMark size={16} variant="borderless-dark" decorative />
              <span>Latih Karir</span>
            </div>

            {/* Top-Right Floating White Card (inset to avoid curved-corner antialias seam) */}
            <div className="absolute top-4 right-4 max-w-[235px] rounded-[18px] bg-surface/95 p-4 text-ink shadow-elevated backdrop-blur-md">
              <div className="text-2xl font-extrabold tracking-tight text-crimson">
                +<span className="tnum-strict">20</span> Kredit
              </div>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                Bonus daftar akun (+10 lengkapi profil) untuk coba AI CV Review &amp; AI Search
              </p>
              <Link
                href="/jobs"
                className="mt-3 inline-flex w-full items-center justify-center rounded-full bg-obsidian px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-crimson"
              >
                Lihat Loker
              </Link>
            </div>

            {/* Bottom Glass Highlight Overlay */}
            <div className="absolute inset-x-5 bottom-5 rounded-[20px] border border-white/18 bg-obsidian/60 p-5 text-white backdrop-blur-md">
              <h2 className="text-xl font-extrabold leading-snug tracking-tight text-white">
                Satu akun, semua jalur kariermu terhubung.
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-white/80">
                Cari lowongan resmi dari 9 portal Indonesia, evaluasi kesiapan CV lewat AI, dan
                pantau setiap lamaran dalam satu ruang kerja modern.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {[
                  { label: "AI CV Review", Icon: Sparkles },
                  { label: "9 Portal Resmi", Icon: Globe },
                  { label: "Katalog & Tracker Gratis", Icon: CheckCircle2 },
                ].map(({ label, Icon }) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/12 px-2.5 py-1 text-[11px] font-bold text-white"
                  >
                    <Icon className="h-3.5 w-3.5 text-crimson-border" aria-hidden="true" />
                    <span>{label}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
