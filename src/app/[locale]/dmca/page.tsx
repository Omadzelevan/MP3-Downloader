import type { Metadata } from 'next';
import { ArrowLeft, Mail, ShieldAlert } from 'lucide-react';
import { getTranslations, unstable_setRequestLocale } from 'next-intl/server';
import { DmcaForm } from '@/components/dmca-form';
import { legalContent } from '@/content/legal';
import { getEnv } from '@/lib/env';
import { Link } from '@/navigation';
import type { Locale } from '@/navigation';

// The operator's DMCA email comes from the runtime environment.
export const dynamic = 'force-dynamic';

export function generateMetadata({ params: { locale } }: { params: { locale: Locale } }): Metadata {
  return { title: legalContent[locale]?.dmca.title ?? 'Copyright & DMCA' };
}

export default async function DmcaPage({ params: { locale } }: { params: { locale: Locale } }) {
  unstable_setRequestLocale(locale);
  const t = await getTranslations('dmca');
  const legalT = await getTranslations('legal');
  const content = (legalContent[locale] ?? legalContent.en).dmca;
  const env = getEnv();
  const contactEmail = env.dmcaEmail || null;
  const formattedDate = new Intl.DateTimeFormat(locale, {
    dateStyle: 'long',
    timeZone: 'UTC'
  }).format(new Date(`${content.updated}T00:00:00Z`));

  return (
    <div className="site-container max-w-4xl py-10 sm:py-14">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {legalT('backHome')}
      </Link>

      <div className="mt-6 flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </span>
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
            {content.title}
          </h1>
          <p className="mt-1 text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {legalT('lastUpdated', { date: formattedDate })}
          </p>
        </div>
      </div>

      <p className="mt-5 leading-7 text-slate-700 dark:text-slate-300">{t('intro')}</p>
      {locale === 'ka' ? (
        <p className="mt-4 rounded-lg border border-slate-200 bg-slate-100/60 px-3 py-2 text-xs leading-5 text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
          {legalT('englishGoverns')}
        </p>
      ) : null}

      <div className="mt-8 grid gap-5 md:grid-cols-2">
        <section className="card p-5" aria-labelledby="dmca-contact-heading">
          <h2
            id="dmca-contact-heading"
            className="flex items-center gap-2 text-base font-bold text-slate-950 dark:text-white"
          >
            <Mail className="h-4 w-4 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
            {t('contactTitle')}
          </h2>
          {contactEmail ? (
            <>
              <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
                {t('contactText', { email: contactEmail })}
              </p>
              <a href={`mailto:${contactEmail}`} className="link mt-2 inline-block text-sm">
                {contactEmail}
              </a>
            </>
          ) : (
            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
              {t('formOnly')}
            </p>
          )}
        </section>

        <section className="card p-5" aria-labelledby="dmca-what-heading">
          <h2
            id="dmca-what-heading"
            className="text-base font-bold text-slate-950 dark:text-white"
          >
            {t('whatTitle')}
          </h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-6 text-slate-600 dark:text-slate-400">
            <li>{t('what1')}</li>
            <li>{t('what2')}</li>
            <li>{t('what3')}</li>
            <li>{t('what4')}</li>
            <li>{t('what5')}</li>
          </ul>
        </section>
      </div>

      <div className="legal-prose mt-10">
        {content.sections.map((section, index) => (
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

      <section id="notice-form" className="card mt-12 scroll-mt-24 p-5 sm:p-7">
        <DmcaForm contactEmail={contactEmail} />
      </section>
    </div>
  );
}
