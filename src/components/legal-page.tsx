import { ArrowLeft } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/navigation';
import type { LegalDocument } from '@/content/legal';

export async function LegalPage({
  document,
  locale
}: {
  document: LegalDocument;
  locale: string;
}) {
  const t = await getTranslations('legal');
  const formattedDate = new Intl.DateTimeFormat(locale, {
    dateStyle: 'long',
    timeZone: 'UTC'
  }).format(new Date(`${document.updated}T00:00:00Z`));

  return (
    <article className="site-container max-w-3xl py-10 sm:py-14">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t('backHome')}
      </Link>

      <h1 className="mt-6 text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
        {document.title}
      </h1>
      <p className="mt-2 text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {t('lastUpdated', { date: formattedDate })}
      </p>
      {locale === 'ka' ? (
        <p className="mt-4 rounded-lg border border-slate-200 bg-slate-100/60 px-3 py-2 text-xs leading-5 text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
          {t('englishGoverns')}
        </p>
      ) : null}
      {document.intro ? (
        <p className="mt-6 leading-7 text-slate-700 dark:text-slate-300">{document.intro}</p>
      ) : null}

      <div className="legal-prose mt-8">
        {document.sections.map((section, index) => (
          <section key={`${section.heading}-${index}`}>
            <h2>{section.heading}</h2>
            {section.paragraphs?.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            {section.bullets?.length ? (
              <ul>
                {section.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </div>
    </article>
  );
}
