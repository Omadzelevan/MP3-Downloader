import { NextResponse, type NextRequest } from 'next/server';
import { hashIp, hashUserAgent, getClientIp } from './client-ip';
import { getEnv } from './env';
import type { ErrorCode } from './error-codes';
import { AppError, isAppError } from './errors';
import { logger } from './logger';

export const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  Pragma: 'no-cache',
  Expires: '0'
};

export function jsonOk<T>(data: T, init?: ResponseInit): NextResponse<T> {
  return NextResponse.json(data, {
    ...init,
    headers: {
      ...NO_STORE_HEADERS,
      ...(init?.headers ?? {})
    }
  });
}

export function jsonError(
  code: ErrorCode,
  status: number,
  options: { retryAfterSeconds?: number; headers?: Record<string, string> } = {}
): NextResponse {
  const headers: Record<string, string> = {
    ...NO_STORE_HEADERS,
    ...(options.headers ?? {})
  };
  if (options.retryAfterSeconds) {
    headers['Retry-After'] = String(options.retryAfterSeconds);
  }
  return NextResponse.json(
    {
      error: {
        code,
        ...(options.retryAfterSeconds ? { retryAfterSeconds: options.retryAfterSeconds } : {})
      }
    },
    { status, headers }
  );
}

export function handleApiError(error: unknown, fallback: ErrorCode = 'INTERNAL_ERROR'): NextResponse {
  if (isAppError(error)) {
    if (error.status >= 500) {
      logger.error('api_error', { code: error.code, message: error.message });
    }
    return jsonError(error.code, error.status, {
      retryAfterSeconds: error.retryAfterSeconds
    });
  }
  logger.error('unhandled_api_error', {
    message: error instanceof Error ? error.message : 'unknown'
  });
  return jsonError(fallback, 500);
}

/**
 * Allows same-origin browser requests and non-browser requests that omit
 * Origin, while rejecting cross-origin browser form/fetch requests.
 */
export function assertSameOrigin(request: NextRequest): void {
  const origin = request.headers.get('origin');
  const secFetchSite = request.headers.get('sec-fetch-site');

  if (secFetchSite && !['same-origin', 'same-site', 'none'].includes(secFetchSite)) {
    throw new AppError('CROSS_ORIGIN_REQUEST', 403);
  }
  if (!origin) return;

  let originUrl: URL;
  try {
    originUrl = new URL(origin);
  } catch {
    throw new AppError('CROSS_ORIGIN_REQUEST', 403);
  }

  const allowedHosts = new Set<string>();
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (host) allowedHosts.add(host.toLowerCase());
  try {
    allowedHosts.add(new URL(request.url).host.toLowerCase());
  } catch {
    // request.url is always valid in Next.js, but keep the guard.
  }
  try {
    allowedHosts.add(new URL(getEnv().siteUrl).host.toLowerCase());
  } catch {
    // Invalid SITE_URL is reported by config checks; do not fail here.
  }

  if (!allowedHosts.has(originUrl.host.toLowerCase())) {
    throw new AppError('CROSS_ORIGIN_REQUEST', 403);
  }
}

export async function readJsonBody(
  request: NextRequest,
  maxBytes = 16 * 1024
): Promise<unknown> {
  const contentType = request.headers.get('content-type')?.toLowerCase() ?? '';
  if (!contentType.startsWith('application/json')) {
    throw new AppError('UNSUPPORTED_MEDIA_TYPE', 415);
  }
  const declaredLength = Number.parseInt(request.headers.get('content-length') ?? '', 10);
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    throw new AppError('PAYLOAD_TOO_LARGE', 413);
  }
  const buffer = await request.arrayBuffer();
  if (buffer.byteLength > maxBytes) {
    throw new AppError('PAYLOAD_TOO_LARGE', 413);
  }
  const text = new TextDecoder().decode(buffer);
  if (!text.trim()) throw new AppError('INVALID_REQUEST', 400);
  try {
    return JSON.parse(text);
  } catch {
    throw new AppError('INVALID_REQUEST', 400);
  }
}

export interface RequestIdentity {
  ip: string;
  ipHash: string;
  userAgentHash: string;
}

export function getRequestIdentity(request: NextRequest): RequestIdentity {
  const env = getEnv();
  const ip = getClientIp(request.headers, env.trustProxy, (request as { ip?: string }).ip);
  return {
    ip,
    ipHash: hashIp(ip, env.consentHashSecret),
    userAgentHash: hashUserAgent(request.headers.get('user-agent'), env.consentHashSecret)
  };
}

export function methodNotAllowed(allow: string): NextResponse {
  return jsonError('METHOD_NOT_ALLOWED', 405, { headers: { Allow: allow } });
}
