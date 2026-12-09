import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations, unstable_setRequestLocale } from 'next-intl/server';
import type { ReactNode } from 'react';
import '../globals.css';
import { Footer } from '@/components/footer';
import { Header } from '@/components/header';
import { ThemeProvider } from '@/components/theme-provider';
import { getEnv } from '@/lib/env';
import { locales, type Locale } from '@/navigation';

// Runtime environment (site URL, Turnstile, ads) must not be baked in at build
// time, so the localized tree is rendered per request.
export const dynamic = 'force-dynamic';

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params: { locale }
}: {
  params: { locale: string };
}): Promise<Metadata> {
  if (!locales.includes(locale as Locale)) return {};
  const t = await getTranslations({ locale, namespace: 'meta' });
  const env = getEnv();
  let metadataBase: URL;
  try {
    metadataBase = new URL(env.siteUrl);
  } catch {
    metadataBase = new URL('http://localhost:3000');
  }

  return {
    metadataBase,
    title: {
      default: t('title'),
      template: '%s · MP3 Downloader'
    },
    description: t('description'),
    applicationName: 'MP3 Downloader',
    icons: {
      icon: '/favicon.svg',
      shortcut: '/favicon.svg'
    },
    alternates: {
      canonical: `/${locale}`,
      languages: {
        en: '/en',
        ka: '/ka',
        'x-default': '/en'
      }
    },
    openGraph: {
      type: 'website',
      siteName: 'MP3 Downloader',
      title: t('title'),
      description: t('description'),
      locale
    },
    twitter: {
      card: 'summary',
      title: t('title'),
      description: t('description')
    },
    robots: {
      index: true,
      follow: true
    }
  };
}

export default async function LocaleLayout({
  children,
  params: { locale }
}: {
  children: ReactNode;
  params: { locale: string };
}) {
  if (!locales.includes(locale as Locale)) notFound();
  unstable_setRequestLocale(locale);

  const messages = await getMessages();
  const common = await getTranslations('common');

  return (
    <html lang={locale} suppressHydrationWarning>
      <body className="flex min-h-screen flex-col">
        <ThemeProvider>
          <NextIntlClientProvider messages={messages} timeZone="UTC">
            <a className="skip-link" href="#main-content">
              {common('skipToContent')}
            </a>
            <Header />
            <main id="main-content" className="flex-1">
              {children}
            </main>
            <Footer />
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
