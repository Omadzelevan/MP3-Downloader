import type { NextRequest } from 'next/server';
import { z } from 'zod';
import {
  assertSameOrigin,
  getRequestIdentity,
  handleApiError,
  jsonOk,
  methodNotAllowed,
  readJsonBody
} from '@/lib/api';
import { ANALYZE_RATE_LIMIT_PER_HOUR, MAX_DURATION_SECONDS } from '@/lib/constants';
import { getEnv } from '@/lib/env';
import { AppError } from '@/lib/errors';
import { savePreview } from '@/lib/preview-store';
import { getRedis } from '@/lib/redis';
import {
  checkRateLimitSafely,
  rateLimitHeaders,
  RedisRateLimitStore
} from '@/lib/rate-limit';
import { normalizeVideoInfo } from '@/lib/video-metadata';
import { fetchVideoInfo } from '@/lib/ytdlp';
import { normalizeYouTubeUrl } from '@/lib/youtube-url';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  url: z.string().min(1).max(2048)
});

export async function POST(request: NextRequest): Promise<Response> {
  try {
    assertSameOrigin(request);
    const env = getEnv();
    if (env.isProduction && env.consentHashSecret.length < 24) {
      throw new AppError('CONFIGURATION_ERROR', 503);
    }

    const body = schema.safeParse(await readJsonBody(request, 8 * 1024));
    if (!body.success) throw new AppError('INVALID_REQUEST', 400);

    const parsedUrl = normalizeYouTubeUrl(body.data.url);
    if (!parsedUrl.ok) {
      throw new AppError(parsedUrl.code, parsedUrl.code === 'PLAYLIST_NOT_ALLOWED' ? 400 : 422);
    }

    const identity = getRequestIdentity(request);
    const rate = await checkRateLimitSafely(
      new RedisRateLimitStore(getRedis()),
      `freetune:rl:analyze:${identity.ipHash}`,
      ANALYZE_RATE_LIMIT_PER_HOUR,
      60 * 60
    );
    if (!rate.allowed) {
      throw new AppError('RATE_LIMITED', 429, { retryAfterSeconds: rate.retryAfterSeconds });
    }

    const info = await fetchVideoInfo(parsedUrl.canonicalUrl);
    const preview = normalizeVideoInfo(info, {
      videoId: parsedUrl.videoId,
      canonicalUrl: parsedUrl.canonicalUrl,
      maxDurationSeconds: Math.min(env.maxDurationSeconds, MAX_DURATION_SECONDS),
      maxFileSizeBytes: env.maxFileSizeMb * 1024 * 1024
    });
    const stored = await savePreview(preview, identity.ipHash);

    return jsonOk(
      {
        preview,
        previewId: stored.previewId,
        requiresOwnershipConfirmation: !preview.license.isCreativeCommons,
        limits: {
          maxDurationMinutes: Math.floor(Math.min(env.maxDurationSeconds, MAX_DURATION_SECONDS) / 60),
          maxFileSizeMb: env.maxFileSizeMb,
          fileTtlMinutes: env.fileTtlMinutes
        }
      },
      { headers: rateLimitHeaders(rate) }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export function GET(): Response {
  return methodNotAllowed('POST');
}

export function OPTIONS(): Response {
  return methodNotAllowed('POST');
}
