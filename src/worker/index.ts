import { config as loadDotenv } from 'dotenv';
import { Worker } from 'bullmq';
import { CLEANUP_QUEUE_NAME, DOWNLOAD_QUEUE_NAME } from '@/lib/constants';
import { getEnv, getConfigProblems } from '@/lib/env';
import { logger } from '@/lib/logger';
import { closeQueues } from '@/lib/queue';
import { closeRedis, getRedis } from '@/lib/redis';
import { ensureStorageDirs } from '@/lib/storage';
import { processCleanupJob, sweepExpiredFiles } from './cleanup';
import { processDownloadJob } from './processor';

loadDotenv({ path: '.env.local' });
loadDotenv();

async function main(): Promise<void> {
  const env = getEnv();
  const problems = getConfigProblems(env);
  for (const problem of problems) {
    logger.warn('configuration_problem', { problem });
  }

  await ensureStorageDirs();
  const redis = getRedis();

  const downloadWorker = new Worker(DOWNLOAD_QUEUE_NAME, processDownloadJob, {
    connection: redis,
    concurrency: env.workerConcurrency,
    lockDuration: 120_000,
    stalledInterval: 60_000,
    maxStalledCount: 1
  });

  const cleanupWorker = new Worker(CLEANUP_QUEUE_NAME, processCleanupJob, {
    connection: redis,
    concurrency: 5,
    lockDuration: 60_000
  });

  downloadWorker.on('failed', (job, error) => {
    logger.error('bullmq_download_failed', {
      jobId: job?.id ?? 'unknown',
      message: error.message
    });
  });
  downloadWorker.on('error', (error) => {
    logger.error('bullmq_download_worker_error', { message: error.message });
  });
  cleanupWorker.on('failed', (job, error) => {
    logger.error('bullmq_cleanup_failed', {
      jobId: job?.id ?? 'unknown',
      message: error.message
    });
  });
  cleanupWorker.on('error', (error) => {
    logger.error('bullmq_cleanup_worker_error', { message: error.message });
  });

  await sweepExpiredFiles();
  const sweepInterval = setInterval(() => {
    void sweepExpiredFiles();
  }, 60_000);
  sweepInterval.unref?.();

  logger.info('worker_started', {
    queue: DOWNLOAD_QUEUE_NAME,
    concurrency: env.workerConcurrency,
    fileTtlMinutes: env.fileTtlMinutes
  });

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info('worker_shutdown', { signal });
    clearInterval(sweepInterval);
    await Promise.allSettled([downloadWorker.close(), cleanupWorker.close()]);
    await closeQueues().catch(() => undefined);
    await closeRedis().catch(() => undefined);
    process.exit(0);
  };

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
}

main().catch((error: unknown) => {
  logger.error('worker_fatal', {
    message: error instanceof Error ? error.message : 'unknown'
  });
  process.exit(1);
});
