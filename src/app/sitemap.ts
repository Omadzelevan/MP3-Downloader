import type { MetadataRoute } from 'next';
import { getEnv } from '@/lib/env';
import { locales } from '@/navigation';

// Generated per request so SITE_URL from the runtime environment is used.
export const dynamic = 'force-dynamic';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getEnv().siteUrl;
  const paths = ['', '/terms', '/privacy', '/dmca'];
  const now = new Date();

  return paths.flatMap((path) =>
    locales.map((locale) => ({
      url: `${base}/${locale}${path}`,
      lastModified: now,
      changeFrequency: path === '' ? ('weekly' as const) : ('yearly' as const),
      priority: path === '' ? 1 : 0.4,
      alternates: {
        languages: Object.fromEntries(locales.map((alt) => [alt, `${base}/${alt}${path}`]))
      }
    }))
  );
}
