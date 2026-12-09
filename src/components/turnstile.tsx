'use client';

import { useTheme } from 'next-themes';
import { useEffect, useRef } from 'react';

interface TurnstileApi {
  render(
    container: HTMLElement,
    options: {
      sitekey: string;
      theme?: 'light' | 'dark' | 'auto';
      action?: string;
      callback?: (token: string) => void;
      'expired-callback'?: () => void;
      'error-callback'?: () => void;
    }
  ): string;
  reset(widgetId?: string): void;
  remove(widgetId?: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

interface TurnstileWidgetProps {
  siteKey: string;
  onVerify: (token: string) => void;
  onExpire: () => void;
  resetSignal: number;
}

/**
 * Explicitly rendered Cloudflare Turnstile widget. The script is only loaded
 * when a site key is configured, so local development can use the server-side
 * bypass without loading Cloudflare at all.
 */
export function TurnstileWidget({
  siteKey,
  onVerify,
  onExpire,
  resetSignal
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const { resolvedTheme } = useTheme();
  const verifyRef = useRef(onVerify);
  const expireRef = useRef(onExpire);

  verifyRef.current = onVerify;
  expireRef.current = onExpire;

  useEffect(() => {
    let cancelled = false;

    function renderWidget() {
      if (cancelled || !window.turnstile || !containerRef.current) return;
      if (widgetIdRef.current) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignore stale widget ids.
        }
        widgetIdRef.current = null;
      }
      containerRef.current.innerHTML = '';
      try {
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme: resolvedTheme === 'dark' ? 'dark' : 'light',
          action: 'download',
          callback: (token: string) => verifyRef.current(token),
          'expired-callback': () => expireRef.current(),
          'error-callback': () => expireRef.current()
        });
      } catch {
        // A failed widget should not break the page; the user can retry.
      }
    }

    const scriptId = 'freetune-turnstile-script';
    const existing = document.getElementById(scriptId) as HTMLScriptElement | null;

    if (window.turnstile) {
      renderWidget();
      return () => {
        cancelled = true;
        if (widgetIdRef.current && window.turnstile) {
          try {
            window.turnstile.remove(widgetIdRef.current);
          } catch {
            // Ignore.
          }
        }
        widgetIdRef.current = null;
      };
    }

    let script = existing;
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    script.addEventListener('load', renderWidget);

    return () => {
      cancelled = true;
      script?.removeEventListener('load', renderWidget);
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignore.
        }
      }
      widgetIdRef.current = null;
    };
  }, [siteKey, resolvedTheme, resetSignal]);

  return <div ref={containerRef} className="min-h-[65px]" aria-live="polite" />;
}
