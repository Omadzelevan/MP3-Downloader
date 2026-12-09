import { ArrowLeft } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/navigation';

export default async function LocaleNotFound() {
  const t = await getTranslations('notFound');

  return (
    <div className="site-container flex min-h-[50vh] flex-col items-center justify-center py-16 text-center">
      <p className="text-sm font-bold uppercase tracking-[0.2em] text-cyan-600 dark:text-cyan-400">
        404
      </p>
      <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">
        {t('title')}
      </h1>
      <p className="mt-3 max-w-md text-sm leading-6 text-slate-600 dark:text-slate-400">
        {t('text')}
      </p>
      <Link href="/" className="btn-primary mt-6">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t('back')}
      </Link>
    </div>
  );
}
