import { randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import type { Readable } from 'node:stream';
import { mkdir, readFile, readdir, rename, rm, stat, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { FILE_TOKEN_RE } from './constants';
import { getEnv } from './env';
import { AppError } from './errors';
import type { FileRecord } from './types';

const SIDECAR_SUFFIX = '.json';

export function sanitizeFilenameBase(input: string, maxLength = 90): string {
  const cleaned = input
    .normalize('NFKC')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[<>:"/\\|?*]+/g, ' ')
    .replace(/[.\s]+$/g, '')
    .replace(/^\s+/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength)
    .replace(/[.\s]+$/g, '');
  return cleaned || 'audio';
}

export function buildDownloadFilename(title: string, channel: string, extension: string): string {
  const base = `${sanitizeFilenameBase(title, 80)} - ${sanitizeFilenameBase(channel, 40)}`;
  return `${base.replace(/[.\s]+$/g, '') || 'audio'}.${extension}`;
}

export function generateFileToken(): string {
  return randomBytes(24).toString('hex');
}

export async function ensureStorageDirs(): Promise<void> {
  const env = getEnv();
  await mkdir(env.downloadDir, { recursive: true });
  await mkdir(path.join(env.downloadDir, 'jobs'), { recursive: true });
  await mkdir(env.logDir, { recursive: true });
}

export async function createJobWorkDir(jobId: string): Promise<string> {
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(jobId)) {
    throw new AppError('INTERNAL_ERROR', 500, { message: 'Invalid job id' });
  }
  const dir = path.join(getEnv().downloadDir, 'jobs', jobId);
  await mkdir(dir, { recursive: true });
  return dir;
}

export async function removeJobWorkDir(jobId: string): Promise<void> {
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(jobId)) return;
  await rm(path.join(getEnv().downloadDir, 'jobs', jobId), { recursive: true, force: true }).catch(
    () => undefined
  );
}

export function outputPaths(token: string, extension: string): { file: string; sidecar: string } {
  if (!FILE_TOKEN_RE.test(token)) throw new AppError('INTERNAL_ERROR', 500);
  const ext = extension.replace(/^\./, '').toLowerCase();
  if (!/^[a-z0-9]{2,5}$/.test(ext)) throw new AppError('INTERNAL_ERROR', 500);
  const dir = getEnv().downloadDir;
  return {
    file: path.join(dir, `${token}.${ext}`),
    sidecar: path.join(dir, `${token}${SIDECAR_SUFFIX}`)
  };
}

export async function saveCompletedFile(input: {
  sourcePath: string;
  extension: string;
  filename: string;
  contentType: string;
  sizeBytes: number;
  jobId: string;
  videoId: string;
  title: string;
  channel: string;
  licenseLabel: string;
}): Promise<FileRecord> {
  await ensureStorageDirs();
  const token = generateFileToken();
  const { file, sidecar } = outputPaths(token, input.extension);

  try {
    await rename(input.sourcePath, file);
  } catch (error) {
    // A cross-device rename can fail if the temp dir moved; copy is the fallback.
    if ((error as NodeJS.ErrnoException).code === 'EXDEV') {
      const { copyFile } = await import('node:fs/promises');
      await copyFile(input.sourcePath, file);
      await unlink(input.sourcePath).catch(() => undefined);
    } else {
      throw error;
    }
  }

  const now = new Date();
  const record: FileRecord = {
    token,
    filename: input.filename,
    contentType: input.contentType,
    sizeBytes: input.sizeBytes,
    expiresAt: new Date(now.getTime() + getEnv().fileTtlMinutes * 60_000).toISOString(),
    createdAt: now.toISOString(),
    jobId: input.jobId,
    videoId: input.videoId,
    title: input.title,
    channel: input.channel,
    licenseLabel: input.licenseLabel
  };

  await writeFile(sidecar, JSON.stringify(record), { encoding: 'utf8', mode: 0o600 });
  return record;
}

function isFileRecord(value: unknown): value is FileRecord {
  if (!value || typeof value !== 'object') return false;
  const record = value as Partial<FileRecord>;
  return (
    typeof record.token === 'string' &&
    FILE_TOKEN_RE.test(record.token) &&
    typeof record.filename === 'string' &&
    typeof record.contentType === 'string' &&
    typeof record.sizeBytes === 'number' &&
    typeof record.expiresAt === 'string' &&
    typeof record.createdAt === 'string' &&
    typeof record.jobId === 'string' &&
    typeof record.videoId === 'string' &&
    typeof record.title === 'string' &&
    typeof record.channel === 'string'
  );
}

export async function getActiveFile(
  token: string
): Promise<{ record: FileRecord; filePath: string; sizeBytes: number } | null> {
  if (!FILE_TOKEN_RE.test(token)) return null;
  const sidecar = path.join(getEnv().downloadDir, `${token}${SIDECAR_SUFFIX}`);

  let raw: string;
  try {
    raw = await readFile(sidecar, 'utf8');
  } catch {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    await cleanupToken(token);
    return null;
  }
  if (!isFileRecord(parsed)) {
    await cleanupToken(token);
    return null;
  }
  if (new Date(parsed.expiresAt).getTime() <= Date.now()) {
    await cleanupToken(token);
    return null;
  }

  const extension = path.extname(parsed.filename).replace('.', '') || 'bin';
  const filePath = path.join(getEnv().downloadDir, `${token}.${extension}`);
  try {
    const info = await stat(filePath);
    if (!info.isFile() || info.size <= 0) return null;
    return { record: parsed, filePath, sizeBytes: info.size };
  } catch {
    return null;
  }
}

export async function cleanupToken(token: string): Promise<boolean> {
  if (!FILE_TOKEN_RE.test(token)) return false;
  const dir = getEnv().downloadDir;
  let removed = false;
  try {
    const entries = await readdir(dir);
    const matching = entries.filter(
      (entry) =>
        entry === `${token}${SIDECAR_SUFFIX}` ||
        (entry.startsWith(`${token}.`) && !entry.endsWith('.json'))
    );
    for (const entry of matching) {
      await unlink(path.join(dir, entry)).catch(() => undefined);
      removed = true;
    }
  } catch {
    return false;
  }
  return removed;
}

export async function cleanupExpiredFiles(now = Date.now()): Promise<number> {
  await ensureStorageDirs();
  const dir = getEnv().downloadDir;
  const entries = await readdir(dir).catch(() => [] as string[]);
  let removed = 0;

  for (const entry of entries) {
    if (!entry.endsWith(SIDECAR_SUFFIX)) continue;
    const token = entry.slice(0, -SIDECAR_SUFFIX.length);
    if (!FILE_TOKEN_RE.test(token)) continue;
    try {
      const raw = await readFile(path.join(dir, entry), 'utf8');
      const record = JSON.parse(raw) as Partial<FileRecord>;
      const expiresAt = record.expiresAt ? new Date(record.expiresAt).getTime() : 0;
      if (!Number.isFinite(expiresAt) || expiresAt <= now) {
        if (await cleanupToken(token)) removed += 1;
      }
    } catch {
      if (await cleanupToken(token)) removed += 1;
    }
  }

  // Remove orphaned media files (e.g. crash after rename) older than the TTL.
  // Media files that still have a sidecar are managed by the loop above using
  // the sidecar's own expiresAt, so they must not be aged out by mtime here.
  const sidecars = new Set(
    entries.filter((entry) => entry.endsWith(SIDECAR_SUFFIX))
  );
  const ttlMs = getEnv().fileTtlMinutes * 60_000;
  for (const entry of entries) {
    if (entry.endsWith(SIDECAR_SUFFIX) || entry === 'jobs') continue;
    const token = entry.split('.')[0];
    if (!FILE_TOKEN_RE.test(token)) continue;
    if (sidecars.has(`${token}${SIDECAR_SUFFIX}`)) continue;
    try {
      const info = await stat(path.join(dir, entry));
      if (now - info.mtimeMs > ttlMs) {
        await unlink(path.join(dir, entry)).catch(() => undefined);
        removed += 1;
        await rm(path.join(dir, `${token}${SIDECAR_SUFFIX}`), { force: true }).catch(() => undefined);
      }
    } catch {
      // Ignore files that disappeared while scanning.
    }
  }

  return removed;
}

export function createFileReadStream(filePath: string): Readable {
  return createReadStream(filePath);
}

export function contentDisposition(filename: string): string {
  const ascii = filename.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  const encoded = encodeURIComponent(filename).replace(/['()*]/g, (char) =>
    `%${char.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}
