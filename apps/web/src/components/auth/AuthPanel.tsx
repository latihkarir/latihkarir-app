"use client";

import { AlertTriangle, CheckCircle2, ChevronDown, Gift, X } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/components/ui/cn";
import { isGoogleOAuthEnabled } from "@/lib/auth/client-config";
import {
  clearPendingReferralCode,
  isValidReferralCode,
  normalizeReferralCode,
  readPendingReferralCode,
  syncPendingReferralCode,
} from "@/lib/credits/client";
import { safeRedirectPath } from "@/lib/security/url";
import { AuthSplitShell } from "./AuthSplitShell";
import { mapInitialAuthError } from "./authErrors";
import { GoogleOAuthButton } from "./GoogleOAuthButton";
import { LoginForm } from "./LoginForm";
import { RegisterForm } from "./RegisterForm";

export interface AuthPanelProps {
  initialTab?: "login" | "register";
  nextPath?: string;
  initialError?: string | null;
  initialReferralCode?: string | null;
  cspNonce?: string | null;
}

export function AuthPanel({
  initialTab = "login",
  nextPath = "/cv",
  initialError = null,
  initialReferralCode = null,
  cspNonce = null,
}: AuthPanelProps) {
  const safeNext = safeRedirectPath(nextPath, "/cv");
  const googleOAuthEnabled = isGoogleOAuthEnabled();

  const [activeTab, setActiveTab] = useState<"login" | "register">(initialTab);
  const [email, setEmail] = useState("");
  const [referralCode, setReferralCode] = useState(() =>
    initialReferralCode ? normalizeReferralCode(initialReferralCode) : "",
  );
  const [isReferralBoxOpen, setIsReferralBoxOpen] = useState(() =>
    Boolean(initialReferralCode && !isValidReferralCode(initialReferralCode)),
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(() =>
    mapInitialAuthError(initialError),
  );

  const normalizedReferral = normalizeReferralCode(referralCode);
  const hasValidReferral = isValidReferralCode(referralCode);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setErrorMessage(mapInitialAuthError(initialError));
  }, [initialError]);

  useEffect(() => {
    if (initialReferralCode) {
      const normalized = normalizeReferralCode(initialReferralCode);
      setReferralCode(normalized);
      syncPendingReferralCode(normalized);
      if (!isValidReferralCode(normalized)) {
        setIsReferralBoxOpen(true);
      }
      return;
    }

    const stored = readPendingReferralCode();
    if (stored) {
      setReferralCode((prev) => (prev.trim().length > 0 ? prev : stored));
    }
  }, [initialReferralCode]);

  function handleTabChange(nextTab: "login" | "register") {
    setActiveTab(nextTab);
    setErrorMessage(null);
  }

  function handleReferralCodeChange(rawValue: string) {
    const upper = rawValue.toUpperCase();
    setReferralCode(upper);
    syncPendingReferralCode(upper);
  }

  function handleClearReferralCode() {
    setReferralCode("");
    clearPendingReferralCode();
    setIsReferralBoxOpen(false);
  }

  const isBusy = isSubmitting || isGoogleLoading;

  return (
    <AuthSplitShell>
      <div className="mx-auto w-full max-w-[440px]">
        <h1 className="text-[24px] font-extrabold tracking-[-0.025em] text-ink tablet:text-[26px]">
          {activeTab === "login" ? "Masuk ke Latih Karir" : "Buat Akun Latih Karir"}
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Satu akun untuk AI CV Review, pencarian AI, &amp; lamar kerja lebih cepat.
        </p>

        {/* Clean 2-Tab Switcher: Masuk | Daftar Akun */}
        <div
          role="tablist"
          aria-label="Pilih masuk atau daftar akun"
          className="mt-5 grid grid-cols-2 gap-1 rounded-full border border-hairline bg-canvas p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "login"}
            onClick={() => handleTabChange("login")}
            disabled={isBusy}
            className={cn(
              "min-h-[40px] cursor-pointer rounded-full px-3 text-sm font-bold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson",
              activeTab === "login"
                ? "bg-obsidian text-white shadow-sm"
                : "text-ink-secondary hover:text-ink",
            )}
          >
            Masuk
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "register"}
            onClick={() => handleTabChange("register")}
            disabled={isBusy}
            className={cn(
              "min-h-[40px] cursor-pointer rounded-full px-3 text-sm font-bold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson",
              activeTab === "register"
                ? "bg-obsidian text-white shadow-sm"
                : "text-ink-secondary hover:text-ink",
            )}
          >
            Daftar Akun
          </button>
        </div>

        {errorMessage ? (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-[12px] border border-crimson-border bg-crimson-soft p-3 text-xs font-medium leading-relaxed text-crimson"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        {googleOAuthEnabled ? (
          <>
            <div className="mt-4">
              <GoogleOAuthButton
                nextPath={safeNext}
                disabled={isSubmitting}
                cspNonce={cspNonce}
                onBeforeRedirect={() => {
                  setErrorMessage(null);
                  syncPendingReferralCode(referralCode);
                }}
                onLoadingChange={setIsGoogleLoading}
                onError={setErrorMessage}
              />

              <div className="mt-2.5">
                {isReferralBoxOpen ? (
                  <div
                    id="auth-google-referral-panel"
                    className="rounded-[12px] border border-hairline bg-canvas-alt p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="auth-google-referral"
                        className="text-xs font-bold text-ink"
                      >
                        Kode Referral{" "}
                        <span className="font-normal text-ink-muted">(opsional · +5 kredit)</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setIsReferralBoxOpen(false)}
                        disabled={isBusy}
                        className="cursor-pointer rounded px-1.5 py-0.5 text-xs font-semibold text-ink-muted transition-colors hover:text-ink disabled:opacity-50"
                      >
                        Tutup
                      </button>
                    </div>

                    <div className="relative mt-2">
                      <input
                        id="auth-google-referral"
                        name="googleReferralCode"
                        type="text"
                        maxLength={20}
                        value={referralCode}
                        onChange={(event) => handleReferralCodeChange(event.target.value)}
                        disabled={isBusy}
                        placeholder="Contoh: LMR-AB12CD"
                        className="min-h-[40px] w-full rounded-[10px] border border-input-border bg-surface pl-3 pr-9 text-sm uppercase text-ink placeholder:normal-case placeholder:text-ink-muted/80 focus:border-crimson focus:outline-none focus:ring-2 focus:ring-crimson/15 disabled:bg-canvas"
                      />
                      {referralCode.length > 0 ? (
                        <button
                          type="button"
                          onClick={handleClearReferralCode}
                          disabled={isBusy}
                          aria-label="Hapus kode referral"
                          className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-canvas hover:text-ink disabled:opacity-50"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>

                    {hasValidReferral ? (
                      <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-match">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          Kode <strong>{normalizedReferral}</strong> siap ditautkan otomatis saat
                          masuk dengan Google.
                        </span>
                      </p>
                    ) : normalizedReferral.length > 0 ? (
                      <p className="mt-1.5 text-[11px] text-accent-gap">
                        Gunakan format LMR-AB12CD (6–10 huruf/angka setelah LMR-).
                      </p>
                    ) : (
                      <p className="mt-1.5 text-[11px] leading-relaxed text-ink-muted">
                        Berlaku untuk akun baru sebelum review CV pertama (+5 kredit setelah review
                        CV pertama).
                      </p>
                    )}
                  </div>
                ) : hasValidReferral ? (
                  <div className="flex items-center justify-between gap-2 rounded-[12px] border border-match-border bg-match-soft px-3 py-2 text-xs text-match">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        Kode referral <strong className="font-mono">{normalizedReferral}</strong>{" "}
                        aktif
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setIsReferralBoxOpen(true)}
                        disabled={isBusy}
                        className="cursor-pointer rounded px-1.5 py-0.5 font-bold hover:bg-white/60 disabled:opacity-50"
                      >
                        Ubah
                      </button>
                      <button
                        type="button"
                        onClick={handleClearReferralCode}
                        disabled={isBusy}
                        aria-label="Hapus kode referral"
                        className="flex h-6 w-6 cursor-pointer items-center justify-center rounded hover:bg-white/60 disabled:opacity-50"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex justify-center">
                    <button
                      type="button"
                      aria-expanded={isReferralBoxOpen}
                      aria-controls="auth-google-referral-panel"
                      onClick={() => setIsReferralBoxOpen(true)}
                      disabled={isBusy}
                      className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-ink-muted transition-colors hover:bg-canvas hover:text-crimson disabled:opacity-50"
                    >
                      <Gift className="h-3.5 w-3.5 text-crimson" aria-hidden="true" />
                      <span>Punya kode referral?</span>
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="my-4 flex items-center gap-3">
              <span className="h-px flex-1 bg-hairline" aria-hidden="true" />
              <span className="text-xs font-semibold text-ink-muted">atau</span>
              <span className="h-px flex-1 bg-hairline" aria-hidden="true" />
            </div>
          </>
        ) : (
          <div className="mt-5" />
        )}

        {activeTab === "login" ? (
          <LoginForm
            email={email}
            onEmailChange={setEmail}
            safeNext={safeNext}
            isBusy={isBusy}
            onSubmittingChange={setIsSubmitting}
            onError={setErrorMessage}
            cspNonce={cspNonce}
          />
        ) : (
          <RegisterForm
            email={email}
            onEmailChange={setEmail}
            safeNext={safeNext}
            initialReferralCode={initialReferralCode}
            referralCode={referralCode}
            onReferralCodeChange={handleReferralCodeChange}
            hideReferralField={googleOAuthEnabled && isReferralBoxOpen}
            isBusy={isBusy}
            onSubmittingChange={setIsSubmitting}
            onError={setErrorMessage}
            cspNonce={cspNonce}
          />
        )}
      </div>
    </AuthSplitShell>
  );
}
