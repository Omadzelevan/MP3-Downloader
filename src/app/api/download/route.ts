import { randomUUID } from 'node:crypto';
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
import { verifyTurnstile } from '@/lib/captcha';
import { recordOwnershipConsent } from '@/lib/consent';
import {
  DOWNLOAD_RATE_LIMIT_PER_HOUR,
  M4A_BITRATE,
  MP3_BITRATES
} from '@/lib/constants';
import { getEnv } from '@/lib/env';
import { AppError } from '@/lib/errors';
import { logger } from '@/lib/logger';
import { getPreview } from '@/lib/preview-store';
import { getDownloadQueue } from '@/lib/queue';
import { getRedis } from '@/lib/redis';
import {
  checkRateLimitSafely,
  rateLimitHeaders,
  RedisRateLimitStore
} from '@/lib/rate-limit';
import type { AudioFormat, DownloadJobData, Mp3Bitrate } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  previewId: z.string().uuid(),
  format: z.enum(['mp3', 'm4a']),
  bitrate: z.number().int().optional(),
  ownershipConfirmed: z.boolean().optional().default(false),
  turnstileToken: z.string().max(2048).optional()
});

function resolveBitrate(format: AudioFormat, bitrate: number | undefined): number {
  if (format === 'm4a') return M4A_BITRATE;
  if (bitrate === undefined) return 192;
  if (!(MP3_BITRATES as readonly number[]).includes(bitrate)) {
    throw new AppError('INVALID_BITRATE', 400);
  }
  return bitrate as Mp3Bitrate;
}

export async function POST(request: NextRequest): Promise<Response> {
  try {
    assertSameOrigin(request);
    const env = getEnv();
    if (env.isProduction && env.consentHashSecret.length < 24) {
      throw new AppError('CONFIGURATION_ERROR', 503);
    }

    const parsed = schema.safeParse(await readJsonBody(request, 8 * 1024));
    if (!parsed.success) throw new AppError('INVALID_REQUEST', 400);
    const body = parsed.data;

    const identity = getRequestIdentity(request);
    const preview = await getPreview(body.previewId);
    if (!preview) throw new AppError('PREVIEW_EXPIRED', 410);
    if (preview.ipHash !== identity.ipHash) throw new AppError('PREVIEW_MISMATCH', 403);

    if (!preview.license.isCreativeCommons && !body.ownershipConfirmed) {
      throw new AppError('LICENSE_CONFIRMATION_REQUIRED', 400);
    }

    const bitrate = resolveBitrate(body.format, body.bitrate);
    await verifyTurnstile(body.turnstileToken, identity.ip);

    const rate = await checkRateLimitSafely(
      new RedisRateLimitStore(getRedis()),
      `freetune:rl:download:${identity.ipHash}`,
      DOWNLOAD_RATE_LIMIT_PER_HOUR,
      60 * 60
    );
    if (!rate.allowed) {
      throw new AppError('RATE_LIMITED', 429, { retryAfterSeconds: rate.retryAfterSeconds });
    }

    const jobId = randomUUID();
    const jobData: DownloadJobData = {
      jobId,
      previewId: preview.previewId,
      ipHash: identity.ipHash,
      canonicalUrl: preview.canonicalUrl,
      videoId: preview.videoId,
      title: preview.title,
      channel: preview.channel,
      channelUrl: preview.channelUrl,
      durationSeconds: preview.durationSeconds,
      uploadDate: preview.uploadDate,
      license: preview.license,
      ownershipConfirmed: body.ownershipConfirmed,
      format: body.format,
      bitrate,
      requestedAt: new Date().toISOString()
    };

    if (!preview.license.isCreativeCommons) {
      // Must be durably recorded before the job can be processed.
      await recordOwnershipConsent({
        ipHash: identity.ipHash,
        userAgentHash: identity.userAgentHash,
        videoId: preview.videoId,
        jobId,
        licenseRaw: preview.license.raw,
        licenseLabel: preview.license.label,
        canonicalUrl: preview.canonicalUrl
      });
    }

    await getDownloadQueue().add('download-audio', jobData, { jobId });

    logger.info('download_enqueued', {
      jobId,
      videoId: preview.videoId,
      format: body.format,
      licenseKind: preview.license.kind,
      ownershipConfirmed: body.ownershipConfirmed
    });

    return jsonOk(
      {
        jobId,
        status: 'queued',
        pollUrl: `/api/jobs/${jobId}`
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
