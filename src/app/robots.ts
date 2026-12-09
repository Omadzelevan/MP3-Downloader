import type { MetadataRoute } from 'next';
import { getEnv } from '@/lib/env';

// Generated per request so SITE_URL from the runtime environment is used.
export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  const base = getEnv().siteUrl;
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/']
      }
    ],
    sitemap: `${base}/sitemap.xml`
  };
}
