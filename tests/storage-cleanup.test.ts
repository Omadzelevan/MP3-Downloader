import { access, mkdtemp, mkdir, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const TOKEN_VALID = 'a'.repeat(48);
const TOKEN_ORPHAN = 'b'.repeat(48);
const TOKEN_EXPIRED = 'c'.repeat(48);

let dir: string;
let cleanupExpiredFiles: (now?: number) => Promise<number>;

function record(token: string, expiresAt: Date) {
  return {
    token,
    filename: 'Song.mp3',
    contentType: 'audio/mpeg',
    sizeBytes: 4,
    expiresAt: expiresAt.toISOString(),
    createdAt: new Date().toISOString(),
    jobId: 'a9a89909-c768-41e2-87e7-ff5bcae303e0',
    videoId: 'aqz-KE-bpKQ',
    title: 'Song',
    channel: 'Channel',
    licenseLabel: 'Creative Commons Attribution (CC BY)'
  };
}

async function exists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

describe('cleanupExpiredFiles', () => {
  beforeAll(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'freetune-cleanup-'));
    process.env.DOWNLOAD_DIR = dir;
    process.env.FILE_TTL_MINUTES = '1';
    process.env.CONSENT_HASH_SECRET = 'storage-test-secret-0123456789';

    const { resetEnvCache } = await import('@/lib/env');
    resetEnvCache();
    ({ cleanupExpiredFiles } = await import('@/lib/storage'));
    await mkdir(dir, { recursive: true });

    const old = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const future = new Date(Date.now() + 30 * 60 * 1000);
    const past = new Date(Date.now() - 60 * 1000);

    // Valid file: future sidecar expiry but old mtime. Must be kept.
    await writeFile(path.join(dir, `${TOKEN_VALID}.mp3`), 'test', 'utf8');
    await writeFile(path.join(dir, `${TOKEN_VALID}.json`), JSON.stringify(record(TOKEN_VALID, future)), 'utf8');
    await utimes(path.join(dir, `${TOKEN_VALID}.mp3`), old, old);

    // Orphaned media (no sidecar), older than TTL. Must be removed.
    await writeFile(path.join(dir, `${TOKEN_ORPHAN}.mp3`), 'test', 'utf8');
    await utimes(path.join(dir, `${TOKEN_ORPHAN}.mp3`), old, old);

    // Expired sidecar + media. Both must be removed.
    await writeFile(path.join(dir, `${TOKEN_EXPIRED}.mp3`), 'test', 'utf8');
    await writeFile(path.join(dir, `${TOKEN_EXPIRED}.json`), JSON.stringify(record(TOKEN_EXPIRED, past)), 'utf8');
  });

  afterAll(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('keeps media whose sidecar has not expired, even if its mtime is old', async () => {
    await cleanupExpiredFiles();
    expect(await exists(path.join(dir, `${TOKEN_VALID}.mp3`))).toBe(true);
    expect(await exists(path.join(dir, `${TOKEN_VALID}.json`))).toBe(true);
  });

  it('removes orphaned media older than the TTL', async () => {
    await cleanupExpiredFiles();
    expect(await exists(path.join(dir, `${TOKEN_ORPHAN}.mp3`))).toBe(false);
  });

  it('removes expired media and its sidecar', async () => {
    await cleanupExpiredFiles();
    expect(await exists(path.join(dir, `${TOKEN_EXPIRED}.mp3`))).toBe(false);
    expect(await exists(path.join(dir, `${TOKEN_EXPIRED}.json`))).toBe(false);
  });
});
