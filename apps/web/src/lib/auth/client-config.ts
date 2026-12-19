export function hasBrowserSupabasePublicEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim(),
  );
}

export function isGoogleOAuthEnabled(): boolean {
  const raw = process.env.NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED?.trim().toLowerCase();
  if (raw === "false" || raw === "0") {
    return false;
  }
  return true;
}

export function getGoogleClientId(): string | null {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim();
  return clientId && clientId.length > 0 ? clientId : null;
}

export function getTurnstileSiteKey(): string | null {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
  return siteKey && siteKey.length > 0 ? siteKey : null;
}

export function resolveDocumentScriptNonce(fallbackNonce?: string | null): string | null {
  if (typeof document !== "undefined") {
    const existingWithNonce = document.querySelector<HTMLScriptElement>("script[nonce]");
    const domNonce = existingWithNonce?.nonce || existingWithNonce?.getAttribute("nonce");
    if (domNonce && domNonce.trim().length > 0) {
      return domNonce.trim();
    }
  }
  const cleanFallback = fallbackNonce?.trim();
  return cleanFallback && cleanFallback.length > 0 ? cleanFallback : null;
}

export function resolvePublicAppOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.origin;
      }
    } catch {
      // Ignore malformed env and fall back below.
    }
  }
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }
  return "https://lamarin.zidworks.my.id";
}
