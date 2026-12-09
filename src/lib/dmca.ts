import { randomBytes } from 'node:crypto';
import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { getEnv } from './env';
import { AppError } from './errors';
import { logger } from './logger';
import { getRedis } from './redis';

export interface DmcaNoticeInput {
  name: string;
  email: string;
  organization?: string;
  url: string;
  rights: string;
  details?: string;
  goodFaith: boolean;
  accuracy: boolean;
  signature: string;
  ipHash: string;
  userAgentHash: string;
}

export interface DmcaNoticeRecord extends DmcaNoticeInput {
  type: 'dmca-notice';
  reference: string;
  receivedAt: string;
}

function buildReference(): string {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `DMCA-${date}-${randomBytes(3).toString('hex').toUpperCase()}`;
}

function buildEmailText(record: DmcaNoticeRecord): string {
  return [
    `MP3 Downloader copyright notice ${record.reference}`,
    '',
    `Received: ${record.receivedAt}`,
    `Name: ${record.name}`,
    `Email: ${record.email}`,
    `Organization: ${record.organization || '(not provided)'}`,
    `URL: ${record.url}`,
    `IP hash: ${record.ipHash}`,
    '',
    'Copyrighted work and rights:',
    record.rights,
    '',
    'Additional details:',
    record.details || '(not provided)',
    '',
    `Electronic signature: ${record.signature}`,
    '',
    'Good-faith and accuracy statements were affirmatively checked.'
  ].join('\n');
}

async function sendEmail(record: DmcaNoticeRecord): Promise<boolean> {
  const env = getEnv();
  if (!env.smtpHost || !env.dmcaEmail) return false;

  const transport = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpSecure,
    auth:
      env.smtpUser && env.smtpPassword
        ? { user: env.smtpUser, pass: env.smtpPassword }
        : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000
  });

  await transport.sendMail({
    from: env.dmcaFromEmail || 'MP3 Downloader <no-reply@mp3-downloader.local>',
    to: env.dmcaEmail,
    replyTo: record.email,
    subject: `[MP3 Downloader DMCA] ${record.reference}`,
    text: buildEmailText(record)
  });
  return true;
}

/**
 * Persists a DMCA notice to the append-only log and Redis, and optionally
 * emails the operator. The request only succeeds if at least one durable
 * store accepts the notice.
 */
export async function recordDmcaNotice(
  input: DmcaNoticeInput
): Promise<{ reference: string; emailed: boolean }> {
  const env = getEnv();
  const record: DmcaNoticeRecord = {
    ...input,
    type: 'dmca-notice',
    reference: buildReference(),
    receivedAt: new Date().toISOString()
  };
  const line = `${JSON.stringify(record)}\n`;

  const storageResults = await Promise.allSettled([
    (async () => {
      await mkdir(env.logDir, { recursive: true });
      await appendFile(path.join(env.logDir, 'dmca-notices.log'), line, {
        encoding: 'utf8',
        mode: 0o600
      });
    })(),
    (async () => {
      const redis = getRedis();
      const pipeline = redis.multi();
      pipeline.lpush('freetune:dmca-notices', JSON.stringify(record));
      pipeline.ltrim('freetune:dmca-notices', 0, 9999);
      await pipeline.exec();
    })()
  ]);

  const stored = storageResults.some((result) => result.status === 'fulfilled');
  if (!stored) {
    logger.error('dmca_storage_failed', {
      reference: record.reference,
      reasons: storageResults
        .map((result) => (result.status === 'rejected' ? String(result.reason) : ''))
        .filter(Boolean)
        .join('|')
        .slice(0, 500)
    });
    throw new AppError('DMCA_STORAGE_FAILED', 503);
  }

  let emailed = false;
  try {
    emailed = await sendEmail(record);
  } catch (error) {
    logger.error('dmca_email_failed', {
      reference: record.reference,
      message: error instanceof Error ? error.message : 'unknown'
    });
  }

  logger.info('dmca_notice_received', {
    reference: record.reference,
    emailed,
    url: record.url.slice(0, 200)
  });

  return { reference: record.reference, emailed };
}
