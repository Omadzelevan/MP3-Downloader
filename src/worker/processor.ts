import { rm } from 'node:fs/promises';
import path from 'node:path';
import type { Job } from 'bullmq';
import { buildAttributionText } from '@/lib/license';
import {
  FORMAT_CONTENT_TYPES
} from '@/lib/constants';
import { getEnv } from '@/lib/env';
import { toErrorCode } from '@/lib/errors';
import { convertToAudio } from '@/lib/ffmpeg';
import { logger } from '@/lib/logger';
import { scheduleFileCleanup } from '@/lib/queue';
import {
  buildDownloadFilename,
  createJobWorkDir,
  removeJobWorkDir,
  saveCompletedFile
} from '@/lib/storage';
import type { DownloadJobData, DownloadResult, JobProgress } from '@/lib/types';
import { downloadAudioSource } from '@/lib/ytdlp';

export async function processDownloadJob(job: Job<DownloadJobData>): Promise<DownloadResult> {
  const env = getEnv();
  const data = job.data;
  const jobId = String(job.id);
  let workDir: string | null = null;
  let lastProgressAt = 0;
  let lastPercent = -1;

  const updateProgress = async (progress: JobProgress, force = false): Promise<void> => {
    const now = Date.now();
    if (
      !force &&
      progress.percent === lastPercent &&
      now - lastProgressAt < 900
    ) {
      return;
    }
    lastPercent = progress.percent;
    lastProgressAt = now;
    await job.updateProgress(progress).catch((error: unknown) => {
      logger.warn('job_progress_update_failed', {
        jobId,
        message: error instanceof Error ? error.message : 'unknown'
      });
    });
  };

  try {
    await updateProgress({ status: 'downloading', percent: 2 }, true);
    workDir = await createJobWorkDir(jobId);

    const source = await downloadAudioSource({
      canonicalUrl: data.canonicalUrl,
      workDir,
      maxFileSizeBytes: env.maxFileSizeMb * 1024 * 1024,
      onProgress: (percent) => {
        const mapped = Math.round(3 + (percent / 100) * 62);
        void updateProgress({ status: 'downloading', percent: mapped });
      }
    });

    await updateProgress({ status: 'converting', percent: 70 }, true);

    const extension = data.format === 'mp3' ? 'mp3' : 'm4a';
    const outputPath = path.join(workDir, `output.${extension}`);
    const attribution = buildAttributionText({
      title: data.title,
      channel: data.channel,
      url: data.canonicalUrl,
      license: data.license,
      ownershipConfirmed: data.ownershipConfirmed
    });

    const converted = await convertToAudio({
      sourcePath: source.filePath,
      outputPath,
      format: data.format,
      bitrate: data.bitrate,
      durationSeconds: data.durationSeconds,
      title: data.title,
      channel: data.channel,
      attribution,
      licenseLabel: data.license.label,
      sourceUrl: data.canonicalUrl,
      uploadDate: data.uploadDate,
      onProgress: (percent) => {
        void updateProgress({ status: 'converting', percent });
      }
    });

    if (converted.sizeBytes > env.maxFileSizeMb * 1024 * 1024) {
      throw new Error('Converted file exceeds size limit');
    }

    const filename = buildDownloadFilename(data.title, data.channel, extension);
    const record = await saveCompletedFile({
      sourcePath: outputPath,
      extension,
      filename,
      contentType: FORMAT_CONTENT_TYPES[data.format],
      sizeBytes: converted.sizeBytes,
      jobId,
      videoId: data.videoId,
      title: data.title,
      channel: data.channel,
      licenseLabel: data.license.label
    });

    try {
      await scheduleFileCleanup(record.token, env.fileTtlMinutes * 60_000);
    } catch (error) {
      logger.warn('cleanup_schedule_failed', {
        jobId,
        token: record.token,
        message: error instanceof Error ? error.message : 'unknown'
      });
    }

    await updateProgress({ status: 'ready', percent: 100 }, true);

    const result: DownloadResult = {
      token: record.token,
      filename: record.filename,
      sizeBytes: record.sizeBytes,
      contentType: record.contentType,
      expiresAt: record.expiresAt,
      videoId: record.videoId,
      title: record.title,
      channel: record.channel,
      licenseLabel: record.licenseLabel
    };

    logger.info('download_completed', {
      jobId,
      videoId: data.videoId,
      format: data.format,
      sizeBytes: record.sizeBytes
    });

    return result;
  } catch (error) {
    const code = toErrorCode(error, 'DOWNLOAD_FAILED');
    await job.updateData({ ...data, errorCode: code }).catch(() => undefined);
    await updateProgress({ status: 'failed', percent: 0 }, true);
    logger.error('download_job_failed', {
      jobId,
      videoId: data.videoId,
      code,
      message: error instanceof Error ? error.message : 'unknown'
    });
    throw error;
  } finally {
    if (workDir) await removeJobWorkDir(jobId);
    await rm(workDir ?? '', { recursive: true, force: true }).catch(() => undefined);
  }
}
