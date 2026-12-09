import type { NextRequest } from 'next/server';
import { z } from 'zod';
import {
  assertSameOrigin,
  getRequestIdentity,
  handleApiError,
  jsonError,
  jsonOk,
  methodNotAllowed,
  readJsonBody
} from '@/lib/api';
import { DMCA_RATE_LIMIT_PER_HOUR } from '@/lib/constants';
import { recordDmcaNotice } from '@/lib/dmca';
import { AppError } from '@/lib/errors';
import { getRedis } from '@/lib/redis';
import {
  checkRateLimitSafely,
  rateLimitHeaders,
  RedisRateLimitStore
} from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const httpUrl = z
  .string()
  .trim()
  .min(1)
  .max(2000)
  .transform((value, context) => {
    try {
      const url = new URL(value);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        context.addIssue({ code: z.ZodIssueCode.custom, message: 'Only http(s) URLs' });
        return z.NEVER;
      }
      return value;
    } catch {
      context.addIssue({ code: z.ZodIssueCode.custom, message: 'Invalid URL' });
      return z.NEVER;
    }
  });

const schema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  organization: z.string().trim().max(200).optional().default(''),
  url: httpUrl,
  rights: z.string().trim().min(20).max(5000),
  details: z.string().trim().max(5000).optional().default(''),
  goodFaith: z.literal(true),
  accuracy: z.literal(true),
  signature: z.string().trim().min(2).max(120),
  website: z.string().max(0).optional().default('')
});

export async function POST(request: NextRequest): Promise<Response> {
  try {
    assertSameOrigin(request);
    const identity = getRequestIdentity(request);

    const rate = await checkRateLimitSafely(
      new RedisRateLimitStore(getRedis()),
      `freetune:rl:dmca:${identity.ipHash}`,
      DMCA_RATE_LIMIT_PER_HOUR,
      60 * 60
    );
    if (!rate.allowed) {
      return jsonError('DMCA_RATE_LIMITED', 429, {
        retryAfterSeconds: rate.retryAfterSeconds
      });
    }

    const parsed = schema.safeParse(await readJsonBody(request, 32 * 1024));
    if (!parsed.success) throw new AppError('DMCA_INVALID', 400);
    const data = parsed.data;

    if (data.website) throw new AppError('DMCA_INVALID', 400);

    const result = await recordDmcaNotice({
      name: data.name,
      email: data.email,
      organization: data.organization,
      url: data.url,
      rights: data.rights,
      details: data.details,
      goodFaith: data.goodFaith,
      accuracy: data.accuracy,
      signature: data.signature,
      ipHash: identity.ipHash,
      userAgentHash: identity.userAgentHash
    });

    return jsonOk(
      {
        ok: true,
        reference: result.reference
      },
      { headers: rateLimitHeaders(rate) }
    );
  } catch (error) {
    return handleApiError(error, 'DMCA_STORAGE_FAILED');
  }
}

export function GET(): Response {
  return methodNotAllowed('POST');
}

export function OPTIONS(): Response {
  return methodNotAllowed('POST');
}
