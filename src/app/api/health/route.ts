import { access, mkdir, writeFile, unlink } from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { getEnv, getConfigProblems } from '@/lib/env';
import { runProcess } from '@/lib/process';
import { pingRedis } from '@/lib/redis';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface CachedVersion {
  ok: boolean;
  checkedAt: number;
}

let binaryCache: { ytdlp: CachedVersion; ffmpeg: CachedVersion } = {
  ytdlp: { ok: false, checkedAt: 0 },
  ffmpeg: { ok: false, checkedAt: 0 }
};

async function checkBinary(
  cacheKey: 'ytdlp' | 'ffmpeg',
  command: string,
  args: string[]
): Promise<boolean> {
  const cached = binaryCache[cacheKey];
  // A slow first launch (common with yt-dlp on Windows) should be retried
  // soon, while a healthy result is cheap to reuse for a few minutes.
  const cacheTtl = cached.ok ? 5 * 60_000 : 30_000;
  if (Date.now() - cached.checkedAt < cacheTtl) return cached.ok;

  const result = await runProcess(command, args, {
    timeoutMs: 15_000,
    maxOutputBytes: 16 * 1024
  });
  const ok = !result.error && result.exitCode === 0;
  binaryCache = { ...binaryCache, [cacheKey]: { ok, checkedAt: Date.now() } };
  return ok;
}

async function checkStorage(): Promise<boolean> {
  const env = getEnv();
  try {
    await mkdir(env.downloadDir, { recursive: true });
    await access(env.downloadDir);
    const probe = path.join(env.downloadDir, `.health-${process.pid}`);
    await writeFile(probe, 'ok', { encoding: 'utf8' });
    await unlink(probe);
    return true;
  } catch {
    return false;
  }
}

export async function GET(): Promise<Response> {
  const env = getEnv();
  const [redis, storage, ytdlp, ffmpeg] = await Promise.all([
    pingRedis(),
    checkStorage(),
    checkBinary('ytdlp', env.ytdlpPath, ['--version']),
    checkBinary('ffmpeg', env.ffmpegPath, ['-version'])
  ]);

  const healthy = redis && storage && ytdlp && ffmpeg;
  const warnings = getConfigProblems(env);

  return NextResponse.json(
    {
      status: healthy ? 'ok' : 'unhealthy',
      checks: { redis, storage, ytdlp, ffmpeg },
      warnings: warnings.length,
      at: new Date().toISOString()
    },
    {
      status: healthy ? 200 : 503,
      headers: { 'Cache-Control': 'no-store' }
    }
  );
}
