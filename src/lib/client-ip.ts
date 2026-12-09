import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';

export interface HeaderReader {
  get(name: string): string | null;
}

function firstValidIp(value: string | null): string | null {
  if (!value) return null;
  const candidate = value.split(',')[0]?.trim();
  if (!candidate) return null;
  // Express/Next may represent IPv4-mapped IPv6 addresses like ::ffff:1.2.3.4
  const normalized = candidate.startsWith('::ffff:') ? candidate.slice(7) : candidate;
  return isIP(normalized) ? normalized : null;
}

/**
 * Returns a validated client IP. Proxy headers are only trusted when
 * TRUST_PROXY is enabled and the app is deployed behind a proxy that overwrites
 * them (Caddy/Nginx/Cloudflare). This prevents trivial rate-limit evasion.
 */
export function getClientIp(headers: HeaderReader, trustProxy: boolean, fallbackIp?: string | null): string {
  if (trustProxy) {
    // Cloudflare overwrites CF-Connecting-IP at its edge, so prefer it when
    // present. Caddy/Nginx behind Cloudflare would otherwise report the edge IP.
    const cfIp = firstValidIp(headers.get('cf-connecting-ip'));
    if (cfIp) return cfIp;

    const realIp = firstValidIp(headers.get('x-real-ip'));
    if (realIp) return realIp;

    const forwarded = firstValidIp(headers.get('x-forwarded-for'));
    if (forwarded) return forwarded;
  }

  if (fallbackIp) {
    const normalized = fallbackIp.startsWith('::ffff:') ? fallbackIp.slice(7) : fallbackIp;
    if (isIP(normalized)) return normalized;
  }

  return 'unknown';
}

/** HMAC keeps a stable, non-reversible IP identifier for rate limits/audit logs. */
export function hashIp(ip: string, secret: string): string {
  return createHmac('sha256', secret).update(`ip:${ip}`).digest('hex').slice(0, 32);
}

export function hashUserAgent(userAgent: string | null, secret: string): string {
  return createHmac('sha256', secret).update(`ua:${userAgent ?? 'none'}`).digest('hex').slice(0, 16);
}
