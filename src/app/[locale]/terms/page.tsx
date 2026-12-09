import type { Metadata } from 'next';
import { getTranslations, unstable_setRequestLocale } from 'next-intl/server';
import { LegalPage } from '@/components/legal-page';
import { legalContent } from '@/content/legal';
import type { Locale } from '@/navigation';

export const dynamic = 'force-dynamic';

export function generateMetadata({ params: { locale } }: { params: { locale: Locale } }): Metadata {
  return { title: legalContent[locale]?.terms.title ?? 'Terms of Service' };
}

export default function TermsPage({ params: { locale } }: { params: { locale: Locale } }) {
  unstable_setRequestLocale(locale);
  const content = legalContent[locale] ?? legalContent.en;
  return <LegalPage document={content.terms} locale={locale} />;
}
