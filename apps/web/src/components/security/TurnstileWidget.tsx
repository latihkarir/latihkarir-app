"use client";

import { useEffect, useId, useRef } from "react";
import { getTurnstileSiteKey, resolveDocumentScriptNonce } from "@/lib/auth/client-config";

const TURNSTILE_SCRIPT_URL =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const TURNSTILE_LOAD_TIMEOUT_MS = 8000;

interface TurnstileRenderOptions {
  sitekey: string;
  theme?: "light" | "dark" | "auto";
  size?: "normal" | "flexible" | "compact";
  callback?: (token: string) => void;
  "expired-callback"?: () => void;
  "error-callback"?: () => void;
}

interface TurnstileApi {
  render: (container: HTMLElement | string, options: TurnstileRenderOptions) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
}

type TurnstileWindow = Window & {
  turnstile?: TurnstileApi;
};

function loadTurnstileScript(cspNonce?: string | null): Promise<boolean> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return Promise.resolve(false);
  }

  const tsWindow = window as TurnstileWindow;
  if (tsWindow.turnstile) {
    return Promise.resolve(true);
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      resolve(ok);
    };

    const timeoutId = window.setTimeout(() => {
      finish(Boolean((window as TurnstileWindow).turnstile));
    }, TURNSTILE_LOAD_TIMEOUT_MS);

    const existing = document.querySelector<HTMLScriptElement>(
      `script[data-lamarin-turnstile="1"]`,
    );
    if (existing) {
      if (existing.dataset.lamarinTurnstileError === "1") {
        finish(false);
        return;
      }
      if ((window as TurnstileWindow).turnstile) {
        finish(true);
        return;
      }
      existing.addEventListener(
        "load",
        () => finish(Boolean((window as TurnstileWindow).turnstile)),
        {
          once: true,
        },
      );
      existing.addEventListener("error", () => finish(false), { once: true });
      return;
    }

    const script = document.createElement("script");
    const activeNonce = resolveDocumentScriptNonce(cspNonce);
    if (activeNonce) {
      script.nonce = activeNonce;
      script.setAttribute("nonce", activeNonce);
    }
    script.src = TURNSTILE_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.dataset.lamarinTurnstile = "1";
    script.addEventListener("load", () => finish(Boolean((window as TurnstileWindow).turnstile)), {
      once: true,
    });
    script.addEventListener(
      "error",
      () => {
        script.dataset.lamarinTurnstileError = "1";
        finish(false);
      },
      { once: true },
    );
    document.head.appendChild(script);
  });
}

export interface TurnstileWidgetProps {
  onTokenChange: (token: string | null) => void;
  resetKey?: number;
  cspNonce?: string | null;
}

export function TurnstileWidget({
  onTokenChange,
  resetKey = 0,
  cspNonce = null,
}: TurnstileWidgetProps) {
  const siteKey = getTurnstileSiteKey();
  const containerId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenChangeRef = useRef(onTokenChange);
  onTokenChangeRef.current = onTokenChange;

  useEffect(() => {
    if (!siteKey) {
      return;
    }

    let cancelled = false;
    void loadTurnstileScript(cspNonce).then((loaded) => {
      if (cancelled || !loaded || !containerRef.current) {
        return;
      }
      const turnstile = (window as TurnstileWindow).turnstile;
      if (!turnstile || widgetIdRef.current) {
        return;
      }
      widgetIdRef.current = turnstile.render(containerRef.current, {
        sitekey: siteKey,
        theme: "light",
        size: "flexible",
        callback: (token) => onTokenChangeRef.current(token),
        "expired-callback": () => onTokenChangeRef.current(null),
        "error-callback": () => onTokenChangeRef.current(null),
      });
    });

    return () => {
      cancelled = true;
      const widgetId = widgetIdRef.current;
      const turnstile = (window as TurnstileWindow).turnstile;
      if (widgetId && turnstile) {
        try {
          turnstile.remove(widgetId);
        } catch {
          // Ignore unmount cleanup errors if Turnstile DOM was already detached.
        }
      }
      widgetIdRef.current = null;
    };
  }, [siteKey, cspNonce]);

  useEffect(() => {
    if (!siteKey || resetKey === 0) {
      return;
    }
    onTokenChangeRef.current(null);
    const widgetId = widgetIdRef.current;
    const turnstile = (window as TurnstileWindow).turnstile;
    if (widgetId && turnstile) {
      try {
        turnstile.reset(widgetId);
      } catch {
        // Ignore reset failures if widget has not finished rendering.
      }
    }
  }, [siteKey, resetKey]);

  if (!siteKey) {
    return null;
  }

  return (
    <div className="pt-1">
      <div id={containerId} ref={containerRef} className="min-h-[65px] w-full" />
    </div>
  );
}
