"use client";

import {
  Briefcase,
  Coins,
  Compass,
  FileCheck2,
  FilePlus2,
  Kanban,
  Menu,
  MessageSquareHeart,
  ShieldCheck,
  Sparkles,
  Tag,
  UserCircle2,
  Video,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { AuthSessionContext } from "@/lib/auth";
import { CREDITS_UPDATED_EVENT } from "@/lib/credits/client";
import { BottomSheet } from "./BottomSheet";
import { buttonVariants } from "./Button";
import { cn } from "./cn";
import { Monogram } from "./Monogram";
import { SignOutButton } from "./SignOutButton";

export interface NavItem {
  label: string;
  href: string;
  badge?: string;
  matchHome?: boolean;
  matchPrefixes?: readonly string[];
  verifiedOnly?: boolean;
}

export const PRIMARY_NAV_ITEMS: readonly NavItem[] = [
  { label: "Loker", href: "/jobs", matchHome: true, matchPrefixes: ["/ai-search"] },
  { label: "Cek CV", href: "/cv", badge: "AI" },
  { label: "Wawancara", href: "/interview", badge: "Beta" },
  { label: "Tracker", href: "/tracker" },
  { label: "Panduan", href: "/how-it-works" },
  { label: "Harga", href: "/pricing" },
] as const;

export function isNavItemActive(pathname: string, item: NavItem): boolean {
  if (item.matchHome && pathname === "/") {
    return true;
  }
  if (pathname === item.href || pathname.startsWith(`${item.href}/`)) {
    return true;
  }
  if (item.matchPrefixes) {
    return item.matchPrefixes.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    );
  }
  return false;
}

export function getDisplayName(session: AuthSessionContext): string {
  const fullName = session.fullName?.trim();
  if (fullName && fullName.length > 0) {
    return fullName;
  }
  return session.email;
}

interface HubTile {
  label: string;
  subtitle: string;
  href: string;
  icon: typeof Briefcase;
  badge?: string;
  prefetch?: boolean;
}

const HUB_TILES: readonly HubTile[] = [
  { label: "Semua Loker", subtitle: "Katalog 9 portal", href: "/jobs", icon: Briefcase },
  {
    label: "Cek CV AI",
    subtitle: "Skor & saran PDF",
    href: "/cv",
    icon: FileCheck2,
    badge: "AI",
    prefetch: false,
  },
  {
    label: "Buat CV ATS",
    subtitle: "Editor A4 siap HRD",
    href: "/cv/builder",
    icon: FilePlus2,
    badge: "ATS",
    prefetch: false,
  },
  {
    label: "Wawancara",
    subtitle: "Pratinjau simulasi HRD",
    href: "/interview",
    icon: Video,
    badge: "Beta",
  },
  {
    label: "Tracker",
    subtitle: "Pelacak lamaran gratis",
    href: "/tracker",
    icon: Kanban,
    prefetch: false,
  },
  {
    label: "Dompet Kredit",
    subtitle: "Check-in & misi",
    href: "/credits",
    icon: Coins,
    prefetch: false,
  },
  { label: "Panduan", subtitle: "Cara kerja & STAR", href: "/how-it-works", icon: Compass },
  { label: "Harga & Tarif", subtitle: "Kalkulator kredit", href: "/pricing", icon: Tag },
  {
    label: "Beri Masukan",
    subtitle: "Bantu kami tumbuh",
    href: "/feedback",
    icon: MessageSquareHeart,
  },
];

export interface EditorialHubSheetProps {
  open: boolean;
  onClose: () => void;
  session: AuthSessionContext | null;
  creditBalance?: number | null;
}

export function EditorialHubSheet({
  open,
  onClose,
  session,
  creditBalance = null,
}: EditorialHubSheetProps) {
  const pathname = usePathname();
  const [liveCreditBalance, setLiveCreditBalance] = useState<number | null>(creditBalance);

  useEffect(() => {
    setLiveCreditBalance(creditBalance);
  }, [creditBalance]);

  useEffect(() => {
    function handleCreditsUpdated(event: Event) {
      const custom = event as CustomEvent<{ balance?: number }>;
      if (typeof custom.detail?.balance === "number" && Number.isFinite(custom.detail.balance)) {
        setLiveCreditBalance(custom.detail.balance);
      }
    }
    window.addEventListener(CREDITS_UPDATED_EVENT, handleCreditsUpdated);
    return () => window.removeEventListener(CREDITS_UPDATED_EVENT, handleCreditsUpdated);
  }, []);

  const displayName = session ? getDisplayName(session) : "";

  return (
    <BottomSheet
      id="mobile-nav-drawer"
      open={open}
      onClose={onClose}
      title="Menu Latih Karir"
      subtitle="Semua workspace karier dalam satu akses cepat"
      desktopMode="drawer"
      footer={
        session ? (
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/profile"
              prefetch={false}
              onClick={onClose}
              className={buttonVariants({
                variant: "secondary",
                size: "sm",
                className: "flex-1 min-h-[42px]",
              })}
            >
              <UserCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Profil & Preferensi</span>
            </Link>
            <SignOutButton className="min-h-[42px] rounded-full px-4" />
          </div>
        ) : (
          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              onClick={onClose}
              className={buttonVariants({
                variant: "secondary",
                size: "md",
                className: "flex-1 min-h-[44px]",
              })}
            >
              Masuk
            </Link>
            <Link
              href="/register"
              onClick={onClose}
              className={buttonVariants({
                variant: "primary",
                size: "md",
                className: "flex-1 min-h-[44px]",
              })}
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Mulai Gratis</span>
            </Link>
          </div>
        )
      }
    >
      {/* User / Promo Banner Card */}
      {session ? (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-[16px] bg-obsidian p-4 text-cream">
          <div className="flex min-w-0 items-center gap-3">
            <Monogram
              name={displayName}
              size="sm"
              className="border-white/15 bg-crimson text-white"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-white">{displayName}</p>
              <p className="truncate text-xs text-cream/70">{session.email}</p>
            </div>
          </div>
          {session.isVerified ? (
            <Link
              href="/credits"
              prefetch={false}
              onClick={onClose}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/12 px-3 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-white/20"
            >
              <Coins className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              <span className="tnum-strict">{liveCreditBalance ?? 0}</span>
              <span className="font-semibold text-white/80">Kredit</span>
            </Link>
          ) : (
            <Link
              href="/verify-email"
              onClick={onClose}
              className="shrink-0 rounded-full bg-amber-400 px-3 py-1 text-[11px] font-extrabold text-obsidian"
            >
              Verifikasi
            </Link>
          )}
        </div>
      ) : (
        <div className="mb-4 rounded-[16px] bg-obsidian p-4 text-cream">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-crimson px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-white uppercase">
              Bonus Akun Baru
            </span>
            <span className="text-xs font-bold text-amber-300">+20 Kredit Awal</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-cream/85">
            Daftar gratis dengan Google untuk memakai AI CV Review, Pencarian Pintar AI, dan
            menyimpan progres lamaranmu.
          </p>
        </div>
      )}

      {/* 2-Column Workspace Tile Grid */}
      <div className="grid grid-cols-2 gap-2.5">
        {HUB_TILES.map((tile, index) => {
          const Icon = tile.icon;
          const active =
            pathname === tile.href || (tile.href !== "/" && pathname.startsWith(`${tile.href}/`));
          const isOrphanLast = HUB_TILES.length % 2 === 1 && index === HUB_TILES.length - 1;
          return (
            <Link
              key={tile.href}
              href={tile.href}
              prefetch={tile.prefetch}
              onClick={onClose}
              className={cn(
                "flex rounded-[14px] border p-3 transition-colors",
                isOrphanLast ? "col-span-2 items-center gap-3" : "flex-col gap-2",
                active
                  ? "border-crimson-border bg-crimson-soft text-crimson"
                  : "border-hairline bg-surface text-ink hover:border-border-strong hover:bg-canvas",
              )}
            >
              <span
                className={cn(
                  "flex items-center justify-between gap-2",
                  isOrphanLast ? "shrink-0" : "w-full",
                )}
              >
                <span
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]",
                    active ? "bg-crimson text-white" : "bg-canvas text-ink-secondary",
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                {tile.badge ? (
                  <span className="rounded bg-crimson px-1.5 py-0.5 text-[9.5px] font-extrabold leading-none text-white">
                    {tile.badge}
                  </span>
                ) : null}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[12.5px] font-bold leading-snug">{tile.label}</span>
                <span className="mt-0.5 block text-[11px] leading-snug text-ink-muted">
                  {tile.subtitle}
                </span>
              </span>
            </Link>
          );
        })}
      </div>

      {/* Admin Control Center Shortcut */}
      {session?.role === "admin" ? (
        <Link
          href="/admin"
          prefetch={false}
          onClick={onClose}
          className="mt-3 flex items-center justify-between rounded-[14px] border border-obsidian-700 bg-obsidian px-4 py-3 text-xs font-bold text-white transition-colors hover:bg-obsidian-800"
        >
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-crimson-border" aria-hidden="true" />
            <span>Executive Control Center Admin</span>
          </span>
          <span className="rounded-full bg-crimson px-2 py-0.5 text-[10px] font-extrabold">
            ADMIN
          </span>
        </Link>
      ) : null}
    </BottomSheet>
  );
}

export interface MobileNavProps {
  session: AuthSessionContext | null;
  creditBalance?: number | null;
  onDrawerOpen?: () => void;
}

export function MobileNav({ session, creditBalance = null, onDrawerOpen }: MobileNavProps) {
  const [open, setOpen] = useState(false);

  const handleOpen = () => {
    setOpen(true);
    onDrawerOpen?.();
  };

  return (
    <div className="desktop:hidden">
      <button
        type="button"
        onClick={handleOpen}
        aria-expanded={open}
        aria-controls="mobile-nav-drawer"
        aria-label="Buka menu navigasi"
        className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 min-[375px]:h-10 min-[375px]:w-10"
      >
        <Menu className="h-4.5 w-4.5 min-[375px]:h-5 min-[375px]:w-5" aria-hidden="true" />
      </button>

      <EditorialHubSheet
        open={open}
        onClose={() => setOpen(false)}
        session={session}
        creditBalance={creditBalance}
      />
    </div>
  );
}
