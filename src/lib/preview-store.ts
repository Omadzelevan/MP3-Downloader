import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { getRedis } from './redis';
import type { StoredPreview, VideoPreview } from './types';

const PREVIEW_PREFIX = 'freetune:preview:';
const PREVIEW_TTL_SECONDS = 30 * 60;

const licenseSchema = z.object({
  kind: z.enum(['cc-by', 'standard', 'unknown', 'other-cc']),
  isCreativeCommons: z.boolean(),
  label: z.string(),
  raw: z.string().nullable()
});

const previewSchema = z.object({
  videoId: z.string(),
  canonicalUrl: z.string().url(),
  title: z.string(),
  channel: z.string(),
  channelUrl: z.string().url().nullable(),
  durationSeconds: z.number().int().positive(),
  thumbnailUrl: z.string().url(),
  license: licenseSchema,
  uploadDate: z.string().nullable(),
  filesizeApproxBytes: z.number().int().positive().nullable(),
  previewId: z.string().uuid(),
  createdAt: z.string(),
  ipHash: z.string()
});

/**
 * The download API never trusts metadata supplied by the browser. It reloads
 * the server-created preview (bound to the requesting IP hash) from Redis.
 */
export async function savePreview(preview: VideoPreview, ipHash: string): Promise<StoredPreview> {
  const stored: StoredPreview = {
    ...preview,
    previewId: randomUUID(),
    createdAt: new Date().toISOString(),
    ipHash
  };
  await getRedis().set(
    `${PREVIEW_PREFIX}${stored.previewId}`,
    JSON.stringify(stored),
    'EX',
    PREVIEW_TTL_SECONDS
  );
  return stored;
}

export async function getPreview(previewId: string): Promise<StoredPreview | null> {
  const raw = await getRedis().get(`${PREVIEW_PREFIX}${previewId}`);
  if (!raw) return null;
  try {
    const parsed = previewSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function deletePreview(previewId: string): Promise<void> {
  await getRedis().del(`${PREVIEW_PREFIX}${previewId}`);
}
