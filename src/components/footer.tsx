import { getTranslations } from 'next-intl/server';
import { Link } from '@/navigation';
import { Logo } from './logo';

export async function Footer() {
  const t = await getTranslations('footer');
  const nav = await getTranslations('nav');
  const year = new Date().getFullYear();

  return (
    <footer className="mt-20 border-t border-slate-200/80 bg-white/50 py-10 dark:border-slate-800/80 dark:bg-slate-950/50">
      <div className="site-container">
        <div className="grid gap-8 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-md text-sm leading-6 text-slate-600 dark:text-slate-400">
              {t('legalNote')}
            </p>
          </div>

          <nav aria-label="Legal" className="text-sm">
            <ul className="space-y-2">
              <li>
                <Link className="link" href="/terms">
                  {nav('terms')}
                </Link>
              </li>
              <li>
                <Link className="link" href="/privacy">
                  {nav('privacy')}
                </Link>
              </li>
              <li>
                <Link className="link" href="/dmca">
                  {nav('dmca')}
                </Link>
              </li>
            </ul>
          </nav>

          <div className="text-sm text-slate-600 dark:text-slate-400">
            <p>{t('builtFor')}</p>
            <p className="mt-4 font-semibold text-slate-800 dark:text-slate-200">
              {t('disclaimer')}
            </p>
          </div>
        </div>

        <div className="mt-8 border-t border-slate-200/80 pt-6 text-xs text-slate-500 dark:border-slate-800/80 dark:text-slate-500">
          {t('rights', { year })}
        </div>
      </div>
    </footer>
  );
}
