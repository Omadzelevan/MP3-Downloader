import { stat } from 'node:fs/promises';
import { getEnv } from './env';
import { AppError } from './errors';
import { logger } from './logger';
import { runProcess } from './process';
import type { AudioFormat } from './types';

function cleanMetadata(value: string, maxLength: number): string {
  return value
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

function parseOutTimeUs(line: string): number | null {
  const match = /^(out_time_us|out_time_ms)=(\d+)$/.exec(line.trim());
  if (match) {
    const value = Number.parseInt(match[2], 10);
    return Number.isFinite(value) ? value : null;
  }
  const timestamp = /^out_time=(\d+):(\d+):(\d+(?:\.\d+)?)$/.exec(line.trim());
  if (timestamp) {
    const seconds =
      Number(timestamp[1]) * 3600 + Number(timestamp[2]) * 60 + Number.parseFloat(timestamp[3]);
    return Math.round(seconds * 1_000_000);
  }
  return null;
}

export async function convertToAudio(input: {
  sourcePath: string;
  outputPath: string;
  format: AudioFormat;
  bitrate: number;
  durationSeconds: number;
  title: string;
  channel: string;
  attribution: string;
  licenseLabel: string;
  sourceUrl: string;
  uploadDate: string | null;
  onProgress: (percent: number) => void;
}): Promise<{ sizeBytes: number }> {
  const env = getEnv();
  const title = cleanMetadata(input.title, 300);
  const channel = cleanMetadata(input.channel, 200);
  const attribution = cleanMetadata(input.attribution, 900);
  const licenseLabel = cleanMetadata(input.licenseLabel, 200);
  const year = input.uploadDate?.slice(0, 4) ?? '';

  const metadataArgs: string[] = [
    '-map_metadata',
    '-1',
    '-metadata',
    `title=${title}`,
    '-metadata',
    `artist=${channel}`,
    '-metadata',
    'album=MP3 Downloader',
    '-metadata',
    `album_artist=${channel}`,
    '-metadata',
    `comment=${attribution}`,
    '-metadata',
    `description=${attribution}`,
    '-metadata',
    `copyright=${licenseLabel}`,
    '-metadata',
    `encoder=MP3 Downloader`,
    '-metadata',
    `purl=${input.sourceUrl}`
  ];
  if (year) metadataArgs.push('-metadata', `date=${year}`);

  const codecArgs =
    input.format === 'mp3'
      ? [
          '-c:a',
          'libmp3lame',
          '-b:a',
          `${input.bitrate}k`,
          '-ac',
          '2',
          '-id3v2_version',
          '3',
          '-write_id3v1',
          '1'
        ]
      : ['-c:a', 'aac', '-b:a', '256k', '-ac', '2', '-movflags', '+faststart'];

  const args = [
    '-hide_banner',
    '-loglevel',
    'error',
    '-nostdin',
    '-y',
    '-i',
    input.sourcePath,
    '-map',
    '0:a:0',
    '-vn',
    '-sn',
    '-dn',
    ...metadataArgs,
    ...codecArgs,
    '-progress',
    'pipe:1',
    '-nostats',
    input.outputPath
  ];

  let lastReported = -1;
  const result = await runProcess(env.ffmpegPath, args, {
    timeoutMs: env.ffmpegTimeoutMs,
    maxOutputBytes: 256 * 1024,
    onStdoutLine: (line) => {
      const outTimeUs = parseOutTimeUs(line);
      if (outTimeUs === null || input.durationSeconds <= 0) return;
      const ratio = Math.min(1, outTimeUs / (input.durationSeconds * 1_000_000));
      const percent = Math.round(70 + ratio * 25);
      if (percent >= lastReported + 1) {
        lastReported = percent;
        input.onProgress(Math.min(percent, 95));
      }
    }
  });

  if (result.error || result.exitCode !== 0) {
    logger.error('ffmpeg_failed', {
      exitCode: result.exitCode,
      timedOut: result.timedOut,
      stderr: result.stderr.slice(-1000)
    });
    if (result.timedOut) throw new AppError('CONVERSION_TIMEOUT', 504);
    throw new AppError('CONVERSION_FAILED', 500, { message: 'Audio conversion failed' });
  }

  const stats = await stat(input.outputPath).catch(() => null);
  if (!stats?.isFile() || stats.size <= 0) {
    throw new AppError('CONVERSION_FAILED', 500, { message: 'Converted file missing' });
  }

  return { sizeBytes: stats.size };
}
