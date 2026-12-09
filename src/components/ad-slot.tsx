'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

declare global {
  interface Window {
    adsbygoogle?: Record<string, unknown>[];
  }
}

interface AdSlotProps {
  variant: 'top' | 'sidebar';
  client?: string;
  slotId?: string;
}

/**
 * Clearly labelled ad placement. With ADSENSE_CLIENT + ADSENSE_SLOT_* set, a
 * real responsive AdSense unit is rendered. Without them, an explicitly
 * labelled empty reserved slot is shown (never a fake download button).
 */
export function AdSlot({ variant, client, slotId }: AdSlotProps) {
  const t = useTranslations('ads');
  const pushed = useRef(false);
  const configured = Boolean(client && slotId);

  useEffect(() => {
    if (!configured || !client) return;

    const scriptId = 'freetune-adsense-script';
    if (!document.getElementById(scriptId)) {
      const script = document.createElement('script');
      script.id = scriptId;
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
      document.head.appendChild(script);
    }

    if (!pushed.current) {
      pushed.current = true;
      try {
        window.adsbygoogle = window.adsbygoogle || [];
        window.adsbygoogle.push({});
      } catch {
        // Ad blockers and script failures must never break the page.
      }
    }
  }, [client, configured, slotId]);

  return (
    <aside
      aria-label={variant === 'top' ? t('top') : t('sidebar')}
      className={variant === 'sidebar' ? 'lg:sticky lg:top-24' : 'w-full'}
    >
      <div className="mb-1.5 flex items-center gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">
          {t('label')}
        </span>
        <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" aria-hidden="true" />
      </div>

      {configured ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white/70 dark:border-slate-800 dark:bg-slate-900/50">
          <ins
            className="adsbygoogle block"
            style={{ display: 'block', minHeight: variant === 'top' ? 90 : 250 }}
            data-ad-client={client}
            data-ad-slot={slotId}
            data-ad-format="auto"
            data-full-width-responsive="true"
          />
        </div>
      ) : (
        <div
          className="flex min-h-[76px] items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-100/40 px-4 py-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900/30 dark:text-slate-500"
          data-ad-placeholder={variant}
        >
          {t('reserved')}
        </div>
      )}
    </aside>
  );
}
