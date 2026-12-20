"use client";

import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  ChevronDown,
  Coins,
  Kanban,
  ShieldCheck,
  UserCircle2,
  Video,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AuthSessionContext } from "@/lib/auth";
import { hasBrowserSupabasePublicEnv } from "@/lib/auth/client-config";
import { type RefreshAttemptRecord, reconcileAuthSession } from "@/lib/auth/session-sync";
import {
  CREDITS_UPDATED_EVENT,
  clearPendingReferralCode,
  dispatchCreditsUpdated,
  readPendingReferralCode,
} from "@/lib/credits/client";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { BrandMark } from "./BrandLogo";
import { cn } from "./cn";
import { extractInitials } from "./initials";
import { getDisplayName, isNavItemActive, MobileNav, PRIMARY_NAV_ITEMS } from "./MobileNav";
import { SignOutButton } from "./SignOutButton";

export interface MastheadProps {
  session: AuthSessionContext | null;
  creditBalance?: number | null;
}

export function Masthead({ session, creditBalance = null }: MastheadProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [liveSession, setLiveSession] = useState<AuthSessionContext | null>(session);
  const [liveCreditBalance, setLiveCreditBalance] = useState<number | null>(creditBalance);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const serverSessionRef = useRef<AuthSessionContext | null>(session);
  serverSessionRef.current = session;
  const liveSessionRef = useRef<AuthSessionContext | null>(liveSession);
  liveSessionRef.current = liveSession;
  const lastRefreshAttemptRef = useRef<RefreshAttemptRecord | null>(null);
  const inFlightSyncRef = useRef<Promise<void> | null>(null);
  const prevPathnameRef = useRef<string>(pathname);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  const displayName = liveSession ? getDisplayName(liveSession) : "";

  useEffect(() => {
    setLiveSession(session);
    liveSessionRef.current = session;
  }, [session]);

  useEffect(() => {
    setLiveCreditBalance(creditBalance);
  }, [creditBalance]);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAccountMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [accountMenuOpen]);

  const syncAuthState = useCallback(
    (checkRemoteVerification = false) => {
      if (!hasBrowserSupabasePublicEnv()) {
        return Promise.resolve();
      }
      if (inFlightSyncRef.current) {
        return inFlightSyncRef.current;
      }

      const promise = (async () => {
        try {
          const supabase = createBrowserSupabaseClient();
          await reconcileAuthSession({
            serverSession: serverSessionRef.current,
            liveSession: liveSessionRef.current,
            lastRefreshAttempt: lastRefreshAttemptRef.current,
            checkRemoteVerification,
            getSession: () => supabase.auth.getSession(),
            getUser: () => supabase.auth.getUser(),
            onSessionChange: (nextSession) => {
              liveSessionRef.current = nextSession;
              setLiveSession(nextSession);
              if (!nextSession) {
                setLiveCreditBalance(null);
              }
            },
            onRefreshAttempt: (record) => {
              lastRefreshAttemptRef.current = record;
            },
            onRefresh: () => {
              router.refresh();
            },
          });
        } catch {
          // Non-fatal: keep server-rendered session state if browser Supabase client is unavailable.
        } finally {
          inFlightSyncRef.current = null;
        }
      })();

      inFlightSyncRef.current = promise;
      return promise;
    },
    [router],
  );

  useEffect(() => {
    if (!hasBrowserSupabasePublicEnv()) {
      return;
    }

    let subscription: { unsubscribe: () => void } | null = null;
    try {
      const supabase = createBrowserSupabaseClient();
      const { data } = supabase.auth.onAuthStateChange((event) => {
        if (
          event === "SIGNED_IN" ||
          event === "SIGNED_OUT" ||
          event === "USER_UPDATED" ||
          event === "TOKEN_REFRESHED" ||
          event === "PASSWORD_RECOVERY" ||
          event === "INITIAL_SESSION"
        ) {
          void syncAuthState(event === "USER_UPDATED");
        }
      });
      subscription = data.subscription;
    } catch {
      return;
    }

    function handleFocusOrPageShow() {
      void syncAuthState(true);
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        void syncAuthState(true);
      }
    }

    window.addEventListener("focus", handleFocusOrPageShow);
    window.addEventListener("pageshow", handleFocusOrPageShow);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      subscription?.unsubscribe();
      window.removeEventListener("focus", handleFocusOrPageShow);
      window.removeEventListener("pageshow", handleFocusOrPageShow);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [syncAuthState]);

  useEffect(() => {
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;
      setAccountMenuOpen(false);
      void syncAuthState(false);
    }
  }, [pathname, syncAuthState]);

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

  useEffect(() => {
    if (!liveSession?.isVerified) {
      return;
    }

    const pendingCode = readPendingReferralCode();
    if (!pendingCode) {
      return;
    }

    let cancelled = false;
    void fetch("/api/credits/referrals/apply", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ referralCode: pendingCode }),
    })
      .then(async (res) => {
        if (cancelled) {
          return;
        }
        if (res.ok || res.status === 400 || res.status === 404 || res.status === 409) {
          clearPendingReferralCode();
        }
        if (res.ok) {
          const json = (await res.json().catch(() => null)) as {
            data?: { creditBalance?: number };
          } | null;
          if (typeof json?.data?.creditBalance === "number") {
            setLiveCreditBalance(json.data.creditBalance);
            dispatchCreditsUpdated(json.data.creditBalance);
          }
        }
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [liveSession?.isVerified]);

  return (
    <header
      id="landingNav"
      className="sticky top-0 z-40 h-14 w-full border-b border-white/15 bg-crimson text-white shadow-sm tablet:h-[66px]"
    >
      <div className="mx-auto flex h-full w-full max-w-[1440px] items-center justify-between gap-2 px-3 min-[375px]:px-4 sm:gap-3 tablet:px-6 desktop:px-10">
        {/* Left: Brand Lockup + Desktop Nav */}
        <div className="flex min-w-0 items-center gap-3 desktop:gap-6">
          <Link
            href="/"
            className="inline-flex shrink-0 items-center gap-2 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:gap-2.5"
            aria-label="Latih Karir Beranda"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-[9px] bg-white shadow-sm min-[375px]:h-8 min-[375px]:w-8 min-[375px]:rounded-[10px] tablet:h-9 tablet:w-9">
              <BrandMark
                size={20}
                variant="borderless"
                decorative
                className="tablet:h-[22px] tablet:w-[22px]"
              />
            </span>
            <span className="whitespace-nowrap text-[15px] font-extrabold tracking-[-0.025em] text-white min-[375px]:text-[16.5px] tablet:text-[18px]">
              Latih Karir
            </span>
          </Link>
          <span className="hidden h-5 w-px bg-white/25 desktop:inline-block" aria-hidden="true" />

          <nav aria-label="Navigasi utama" className="hidden items-center gap-1 desktop:flex">
            {PRIMARY_NAV_ITEMS.map((item) => {
              const active = isNavItemActive(pathname, item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={item.href === "/cv" || item.href === "/tracker" ? false : undefined}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative inline-flex h-[66px] items-center gap-1 px-3 text-[13.5px] font-bold transition-colors",
                    active ? "text-white" : "text-white/80 hover:text-white",
                  )}
                >
                  <span>{item.label}</span>
                  {item.badge ? (
                    <sup className="-top-1.5 rounded-[4px] border border-white/55 bg-white/10 px-1 py-[1.5px] text-[9px] font-extrabold leading-none text-white">
                      {item.badge}
                    </sup>
                  ) : null}
                  {active ? (
                    <span
                      aria-hidden="true"
                      className="absolute right-2.5 bottom-0 left-2.5 h-[3px] rounded-t-full bg-white"
                    />
                  ) : null}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right: Actions / Auth State */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 tablet:gap-3">
          {/* Guest Saved Shortcut (desktop) */}
          {!liveSession ? (
            <Link
              href="/tracker"
              prefetch={false}
              className="hidden items-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] font-bold text-white/90 transition-colors hover:bg-white/10 hover:text-white desktop:inline-flex"
            >
              <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tersimpan</span>
              <span className="tnum-strict inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-white px-1 text-[10px] font-extrabold text-crimson">
                0
              </span>
            </Link>
          ) : null}

          {liveSession ? (
            <>
              {/* Unverified Warning Pill */}
              {!liveSession.isVerified ? (
                <Link
                  href="/verify-email"
                  className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-obsidian transition-colors hover:bg-amber-300"
                >
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Verifikasi Email</span>
                  <span className="sm:hidden">Verifikasi</span>
                </Link>
              ) : (
                <>
                  {liveSession.role === "admin" ? (
                    <Link
                      href="/admin"
                      prefetch={false}
                      className="hidden items-center gap-1.5 rounded-full border border-white/30 bg-white/15 px-3 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-white hover:text-crimson tablet:inline-flex"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Admin</span>
                    </Link>
                  ) : null}
                  <Link
                    href="/credits"
                    prefetch={false}
                    title="Dompet Kredit & Misi"
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-gradient-to-r from-[#ECEEF2] to-white px-3 py-1.5 text-xs font-extrabold text-ink shadow-[0_4px_12px_rgba(60,0,0,0.14)] transition-all hover:from-white hover:to-white"
                  >
                    <Coins className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                    <span className="tnum-strict">{liveCreditBalance ?? 0}</span>
                    <span className="hidden font-semibold text-ink-secondary sm:inline">
                      Kredit
                    </span>
                  </Link>
                </>
              )}

              {/* User Avatar Dropdown (Desktop/Tablet) */}
              <div ref={accountMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((prev) => !prev)}
                  aria-expanded={accountMenuOpen}
                  aria-haspopup="menu"
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/90 bg-white p-1 text-left text-xs font-extrabold text-ink shadow-[0_4px_12px_rgba(60,0,0,0.14)] transition-colors hover:bg-[#F8F9FA] tablet:pr-2.5"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-crimson text-[11px] font-extrabold text-white">
                    {extractInitials(displayName)}
                  </span>
                  <span className="hidden max-w-[120px] truncate tablet:inline">{displayName}</span>
                  <ChevronDown
                    className={cn(
                      "hidden h-3.5 w-3.5 text-ink-muted transition-transform tablet:inline",
                      accountMenuOpen && "rotate-180",
                    )}
                    aria-hidden="true"
                  />
                </button>

                {accountMenuOpen ? (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-64 origin-top-right rounded-[18px] border border-hairline bg-surface p-2 text-ink shadow-elevated"
                  >
                    <div className="border-b border-hairline px-3 py-2.5">
                      <p className="truncate text-sm font-extrabold text-ink">{displayName}</p>
                      <p className="truncate text-xs text-ink-muted">{liveSession.email}</p>
                    </div>

                    <div className="py-1.5">
                      <Link
                        href="/profile"
                        prefetch={false}
                        role="menuitem"
                        onClick={() => setAccountMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-xs font-bold text-ink-secondary transition-colors hover:bg-canvas hover:text-ink"
                      >
                        <UserCircle2 className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                        <span>Profil & Preferensi</span>
                      </Link>
                      <Link
                        href="/tracker"
                        prefetch={false}
                        role="menuitem"
                        onClick={() => setAccountMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-xs font-bold text-ink-secondary transition-colors hover:bg-canvas hover:text-ink"
                      >
                        <Kanban className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                        <span>Pelacak Lamaran</span>
                      </Link>
                      <Link
                        href="/wawancara"
                        role="menuitem"
                        onClick={() => setAccountMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-xs font-bold text-ink-secondary transition-colors hover:bg-canvas hover:text-ink"
                      >
                        <Video className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                        <span>Latihan Wawancara AI</span>
                      </Link>
                      <Link
                        href="/credits"
                        prefetch={false}
                        role="menuitem"
                        onClick={() => setAccountMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-xs font-bold text-ink-secondary transition-colors hover:bg-canvas hover:text-ink"
                      >
                        <Coins className="h-4 w-4 text-amber-600" aria-hidden="true" />
                        <span>Dompet Kredit & Check-In</span>
                      </Link>

                      {liveSession.role === "admin" ? (
                        <Link
                          href="/admin"
                          prefetch={false}
                          role="menuitem"
                          onClick={() => setAccountMenuOpen(false)}
                          className="mt-1 flex items-center gap-2.5 rounded-[10px] bg-crimson-soft px-3 py-2 text-xs font-extrabold text-crimson transition-colors hover:bg-crimson-tint"
                        >
                          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                          <span>Admin Control Center</span>
                        </Link>
                      ) : null}
                    </div>

                    <div className="border-t border-hairline pt-1.5">
                      <SignOutButton className="w-full justify-start rounded-[10px] border-0 bg-transparent px-3 py-2 text-xs font-bold text-crimson hover:bg-crimson-soft" />
                    </div>
                  </div>
                ) : null}
              </div>
            </>
          ) : (
            <>
              <span
                className="hidden h-5 w-px bg-white/25 desktop:inline-block"
                aria-hidden="true"
              />
              <Link
                href="/login"
                className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-[10px] bg-white px-2.5 text-[11.5px] font-extrabold text-obsidian shadow-[0_6px_16px_rgba(60,0,0,0.16)] transition-all hover:bg-cream active:scale-[0.98] min-[375px]:px-3 min-[375px]:text-[12px] sm:h-10 sm:gap-2.5 sm:rounded-[12px] sm:px-4 sm:text-[13px]"
              >
                <span>Mulai Sekarang</span>
                <span className="hidden h-[18px] w-[18px] items-center justify-center rounded-full bg-crimson text-white min-[350px]:flex sm:h-[22px] sm:w-[22px]">
                  <ArrowRight className="h-2.5 w-2.5 sm:h-3 sm:w-3" aria-hidden="true" />
                </span>
              </Link>
            </>
          )}

          {/* Mobile/Tablet Menu Trigger */}
          <MobileNav
            session={liveSession}
            creditBalance={liveCreditBalance}
            onDrawerOpen={() => {
              void syncAuthState(true);
            }}
          />
        </div>
      </div>
    </header>
  );
}
