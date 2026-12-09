import type { Job } from 'bullmq';
import { cleanupExpiredFiles, cleanupToken } from '@/lib/storage';
import { logger } from '@/lib/logger';

interface CleanupJobData {
  token: string;
}

export async function processCleanupJob(job: Job<CleanupJobData>): Promise<{ removed: boolean }> {
  const removed = await cleanupToken(job.data.token);
  logger.info('cleanup_job_completed', { jobId: String(job.id), removed });
  return { removed };
}

export async function sweepExpiredFiles(): Promise<void> {
  try {
    const removed = await cleanupExpiredFiles();
    if (removed > 0) logger.info('storage_sweep_removed', { removed });
  } catch (error) {
    logger.error('storage_sweep_failed', {
      message: error instanceof Error ? error.message : 'unknown'
    });
  }
}
