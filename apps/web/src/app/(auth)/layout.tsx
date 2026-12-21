import type { ReactNode } from "react";

/**
 * Standalone full-viewport layout for Auth routes (/login, /register, /forgot-password,
 * /reset-password, /verify-email, /confirm-auth) — no Topbar, Masthead, or Footer,
 * matching `login.html` in the Latih Karir prototype.
 */
export default function AuthGroupLayout({ children }: { children: ReactNode }) {
  return (
    <main id="main-content" className="min-h-screen w-full">
      {children}
    </main>
  );
}
