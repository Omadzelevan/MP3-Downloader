import { BadgeCheck, Check, Download, Link2, ShieldCheck, Timer, Trash2 } from 'lucide-react';
import { getTranslations, unstable_setRequestLocale } from 'next-intl/server';
import { AdSlot } from '@/components/ad-slot';
import { Downloader } from '@/components/downloader';
import { getEnv } from '@/lib/env';

// Turnstile site key and ad configuration are read from the runtime environment.
export const dynamic = 'force-dynamic';

export default async function HomePage({ params: { locale } }: { params: { locale: string } }) {
  unstable_setRequestLocale(locale);
  const t = await getTranslations('home');
  const env = getEnv();

  const steps = [
    { icon: Link2, title: t('step1Title'), text: t('step1Text') },
    { icon: ShieldCheck, title: t('step2Title'), text: t('step2Text') },
    { icon: Download, title: t('step3Title'), text: t('step3Text') }
  ];

  const faqs = [
    { question: t('faq1Question'), answer: t('faq1Answer') },
    { question: t('faq2Question'), answer: t('faq2Answer') },
    { question: t('faq3Question'), answer: t('faq3Answer') },
    { question: t('faq4Question'), answer: t('faq4Answer') }
  ];

  return (
    <div className="site-container py-10 sm:py-14">
      <section className="mx-auto max-w-3xl text-center" aria-labelledby="hero-heading">
        <span className="badge border border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
          <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
          {t('badge')}
        </span>
        <h1
          id="hero-heading"
          className="mt-5 text-4xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-5xl lg:text-6xl"
        >
          {t('title')}{' '}
          <span className="bg-gradient-to-r from-cyan-600 via-teal-500 to-emerald-500 bg-clip-text text-transparent">
            {t('titleAccent')}
          </span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-slate-600 dark:text-slate-300 sm:text-lg">
          {t('subtitle')}
        </p>
        <p className="mx-auto mt-3 max-w-2xl text-xs leading-5 text-slate-500 dark:text-slate-400">
          {t('legalNote')}
        </p>
      </section>

      <div className="mx-auto mt-8 max-w-4xl">
        <AdSlot
          variant="top"
          client={env.adsenseClient || undefined}
          slotId={env.adsenseSlotTop || undefined}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        <div>
          <Downloader
            turnstileSiteKey={env.turnstileSiteKey || null}
            captchaBypass={env.turnstileBypass}
            fileTtlMinutes={env.fileTtlMinutes}
          />
        </div>

        <aside className="space-y-6">
          <AdSlot
            variant="sidebar"
            client={env.adsenseClient || undefined}
            slotId={env.adsenseSlotSidebar || undefined}
          />

          <div className="card p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-950 dark:text-white">
              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              {t('sidebarTitle')}
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
              {t('sidebarText')}
            </p>
            <div className="mt-4 border-t border-slate-200/80 pt-4 dark:border-slate-800">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {t('sidebarLimitTitle')}
              </h3>
              <ul className="mt-2 space-y-2 text-sm text-slate-700 dark:text-slate-300">
                <li className="flex items-start gap-2">
                  <Timer className="mt-0.5 h-4 w-4 shrink-0 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
                  {t('sidebarLimit1')}
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
                  {t('sidebarLimit2')}
                </li>
                <li className="flex items-start gap-2">
                  <Trash2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
                  {t('sidebarLimit3')}
                </li>
              </ul>
            </div>
          </div>
        </aside>
      </div>

      <section id="how-it-works" className="mt-20 scroll-mt-24" aria-labelledby="steps-heading">
        <div className="mx-auto max-w-2xl text-center">
          <h2
            id="steps-heading"
            className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl"
          >
            {t('stepsTitle')}
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{t('stepsSubtitle')}</p>
        </div>
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {steps.map((step, index) => (
            <li key={step.title} className="card p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-100 text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300">
                  <step.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  0{index + 1}
                </span>
              </div>
              <h3 className="mt-3 font-semibold text-slate-950 dark:text-white">{step.title}</h3>
              <p className="mt-1.5 text-sm leading-6 text-slate-600 dark:text-slate-400">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-16" aria-labelledby="faq-heading">
        <h2
          id="faq-heading"
          className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white"
        >
          {t('faqTitle')}
        </h2>
        <div className="mt-4 divide-y divide-slate-200 rounded-2xl border border-slate-200/80 bg-white/80 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900/70">
          {faqs.map((faq) => (
            <details key={faq.question} className="group px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-slate-900 marker:hidden dark:text-slate-100">
                {faq.question}
                <span
                  aria-hidden="true"
                  className="text-lg font-normal text-slate-400 transition group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600 dark:text-slate-400">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
