import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { getEnv } from './env';
import { AppError } from './errors';
import { logger } from './logger';
import { getRedis } from './redis';

export interface ConsentRecordInput {
  ipHash: string;
  userAgentHash: string;
  videoId: string;
  jobId: string;
  licenseRaw: string | null;
  licenseLabel: string;
  canonicalUrl: string;
}

/**
 * Records the user's explicit ownership/permission confirmation. The raw IP
 * never leaves the request handler; only an HMAC hash is persisted.
 */
export async function recordOwnershipConsent(input: ConsentRecordInput): Promise<void> {
  const env = getEnv();
  const record = {
    type: 'ownership-confirmation',
    version: 1,
    at: new Date().toISOString(),
    ipHash: input.ipHash,
    userAgentHash: input.userAgentHash,
    videoId: input.videoId,
    jobId: input.jobId,
    canonicalUrl: input.canonicalUrl,
    licenseLabel: input.licenseLabel,
    licenseRaw: input.licenseRaw,
    statement: 'I own this content or have the rights holder\u2019s permission.'
  };
  const line = `${JSON.stringify(record)}\n`;

  const results = await Promise.allSettled([
    (async () => {
      await mkdir(env.logDir, { recursive: true });
      await appendFile(path.join(env.logDir, 'consents.log'), line, { encoding: 'utf8' });
    })(),
    (async () => {
      const redis = getRedis();
      const pipeline = redis.multi();
      pipeline.lpush('freetune:consents', JSON.stringify(record));
      pipeline.ltrim('freetune:consents', 0, 99_999);
      await pipeline.exec();
    })()
  ]);

  const succeeded = results.some((result) => result.status === 'fulfilled');
  if (!succeeded) {
    logger.error('consent_log_failed', {
      jobId: input.jobId,
      reasons: results
        .map((result) => (result.status === 'rejected' ? String(result.reason) : ''))
        .filter(Boolean)
        .join('|')
        .slice(0, 500)
    });
    throw new AppError('STORAGE_ERROR', 503, { message: 'Could not record consent' });
  }
}
