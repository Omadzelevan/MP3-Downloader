'use client';

import { Globe2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { localeNames, locales, type Locale } from '@/navigation';
import { usePathname, useRouter } from '@/navigation';

export function LanguageSwitcher() {
  const t = useTranslations('nav');
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function onChange(event: React.ChangeEvent<HTMLSelectElement>) {
    const nextLocale = event.target.value as Locale;
    if (!locales.includes(nextLocale) || nextLocale === locale) return;
    startTransition(() => {
      router.replace(pathname, { locale: nextLocale });
    });
  }

  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">{t('language')}</span>
      <Globe2
        className="pointer-events-none absolute left-2.5 h-4 w-4 text-slate-500 dark:text-slate-400"
        aria-hidden="true"
      />
      <select
        value={locale}
        onChange={onChange}
        disabled={isPending}
        aria-label={t('language')}
        className="h-10 appearance-none rounded-xl border border-slate-200 bg-white/80 py-0 pl-8 pr-7 text-sm font-medium text-slate-700 transition hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-cyan-500 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        {locales.map((item) => (
          <option key={item} value={item}>
            {localeNames[item]}
          </option>
        ))}
      </select>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-2 text-[10px] text-slate-500 dark:text-slate-400"
      >
        ▾
      </span>
    </label>
  );
}
