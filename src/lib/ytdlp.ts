import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { getEnv } from './env';
import { AppError } from './errors';
import { logger } from './logger';
import { runProcess } from './process';
import type { RawYtDlpInfo } from './video-metadata';

function commonArgs(): string[] {
  const env = getEnv();
  const args = [
    '--no-playlist',
    '--no-warnings',
    '--no-colors',
    '--socket-timeout',
    '20',
    '--retries',
    '2',
    '--extractor-retries',
    '2'
  ];
  if (env.ytdlpCookiesFile) args.push('--cookies', env.ytdlpCookiesFile);
  if (env.ytdlpProxy) args.push('--proxy', env.ytdlpProxy);
  return args;
}

function classifyYtDlpError(stderr: string, timedOut: boolean): AppError {
  if (timedOut) {
    return new AppError('YTDLP_TIMEOUT', 504, { message: 'yt-dlp timed out' });
  }
  const text = stderr.toLowerCase();
  if (
    text.includes('sign in to confirm') ||
    text.includes('not a bot') ||
    text.includes('confirm your age') ||
    text.includes('age-restricted') ||
    text.includes('private video') ||
    text.includes('members-only') ||
    text.includes('this video is not available') ||
    text.includes('video unavailable') ||
    text.includes('incomplete youtube id') ||
    text.includes('removed by the uploader')
  ) {
    return new AppError('VIDEO_UNAVAILABLE', 422, { message: 'Video unavailable' });
  }
  if (text.includes('maximum file size') || text.includes('file is larger than')) {
    return new AppError('VIDEO_TOO_LARGE', 422);
  }
  if (text.includes('requested format is not available')) {
    return new AppError('DOWNLOAD_FAILED', 422, { message: 'No audio format available' });
  }
  return new AppError('METADATA_FAILED', 502, { message: 'Could not read video metadata' });
}

export async function fetchVideoInfo(canonicalUrl: string): Promise<RawYtDlpInfo> {
  const env = getEnv();
  const args = [
    ...commonArgs(),
    '--dump-single-json',
    '--skip-download',
    '--no-progress',
    canonicalUrl
  ];

  const result = await runProcess(env.ytdlpPath, args, {
    timeoutMs: env.metadataTimeoutMs,
    maxOutputBytes: 8 * 1024 * 1024
  });

  if (result.error || result.exitCode !== 0) {
    logger.warn('ytdlp_metadata_failed', {
      exitCode: result.exitCode,
      timedOut: result.timedOut,
      stderr: result.stderr.slice(-800)
    });
    throw classifyYtDlpError(result.stderr, result.timedOut);
  }

  const raw = result.stdout.trim();
  if (!raw) throw new AppError('METADATA_FAILED', 502);
  try {
    return JSON.parse(raw) as RawYtDlpInfo;
  } catch {
    logger.warn('ytdlp_invalid_json', { sample: raw.slice(0, 200) });
    throw new AppError('METADATA_FAILED', 502);
  }
}

function classifyDownloadError(stderr: string, timedOut: boolean): AppError {
  if (timedOut) return new AppError('DOWNLOAD_TIMEOUT', 504);
  const text = stderr.toLowerCase();
  if (text.includes('maximum file size') || text.includes('file is larger than')) {
    return new AppError('VIDEO_TOO_LARGE', 422);
  }
  if (
    text.includes('private video') ||
    text.includes('sign in to confirm') ||
    text.includes('members-only') ||
    text.includes('video unavailable')
  ) {
    return new AppError('VIDEO_UNAVAILABLE', 422);
  }
  return new AppError('DOWNLOAD_FAILED', 500, { message: 'Audio download failed' });
}

export async function downloadAudioSource(input: {
  canonicalUrl: string;
  workDir: string;
  maxFileSizeBytes: number;
  onProgress: (percent: number) => void;
}): Promise<{ filePath: string; extension: string; sizeBytes: number }> {
  const env = getEnv();
  const outputTemplate = path.join(input.workDir, 'source.%(ext)s');
  const args = [
    ...commonArgs(),
    '--newline',
    '--no-part',
    '--no-mtime',
    '--restrict-filenames',
    '--format',
    'bestaudio/best',
    '--max-filesize',
    String(input.maxFileSizeBytes),
    '--cache-dir',
    path.join(input.workDir, '.cache'),
    '--progress-template',
    'download:PROGRESS %(progress._percent_str)s',
    '--output',
    outputTemplate,
    input.canonicalUrl
  ];

  let lastPercent = -1;
  const result = await runProcess(env.ytdlpPath, args, {
    timeoutMs: env.downloadTimeoutMs,
    maxOutputBytes: 512 * 1024,
    onStdoutLine: (line) => {
      const match = /PROGRESS\s+([\d.]+)\s*%/.exec(line);
      if (!match) return;
      const percent = Math.max(0, Math.min(100, Number.parseFloat(match[1])));
      if (Number.isFinite(percent) && percent >= lastPercent + 0.75) {
        lastPercent = percent;
        input.onProgress(percent);
      }
    }
  });

  if (result.error || result.exitCode !== 0) {
    logger.warn('ytdlp_download_failed', {
      exitCode: result.exitCode,
      timedOut: result.timedOut,
      stderr: result.stderr.slice(-1000)
    });
    throw classifyDownloadError(result.stderr, result.timedOut);
  }

  const entries = await readdir(input.workDir);
  const candidates = entries.filter(
    (entry) => entry.startsWith('source.') && !entry.endsWith('.part') && !entry.endsWith('.ytdl')
  );
  if (candidates.length === 0) {
    throw new AppError('DOWNLOAD_FAILED', 500, { message: 'Downloaded file missing' });
  }

  let chosen: { filePath: string; extension: string; sizeBytes: number } | null = null;
  for (const entry of candidates) {
    const filePath = path.join(input.workDir, entry);
    const info = await stat(filePath).catch(() => null);
    if (!info?.isFile() || info.size <= 0) continue;
    if (!chosen || info.size > chosen.sizeBytes) {
      chosen = {
        filePath,
        extension: path.extname(entry).replace('.', '').toLowerCase(),
        sizeBytes: info.size
      };
    }
  }

  if (!chosen) throw new AppError('DOWNLOAD_FAILED', 500, { message: 'Empty audio file' });
  if (chosen.sizeBytes > input.maxFileSizeBytes) {
    throw new AppError('VIDEO_TOO_LARGE', 422);
  }
  if (!/^[a-z0-9]{2,5}$/.test(chosen.extension)) {
    throw new AppError('DOWNLOAD_FAILED', 500, { message: 'Unexpected container' });
  }

  return chosen;
}
