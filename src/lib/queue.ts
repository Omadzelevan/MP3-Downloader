import { Queue, type JobsOptions } from 'bullmq';
import {
  CLEANUP_QUEUE_NAME,
  DOWNLOAD_QUEUE_NAME
} from './constants';
import { getRedis } from './redis';

type QueueGlobal = typeof globalThis & {
  __freetuneDownloadQueue?: Queue;
  __freetuneCleanupQueue?: Queue;
};

const globalForQueues = globalThis as QueueGlobal;

const baseJobOptions: JobsOptions = {
  attempts: 1,
  removeOnComplete: { age: 24 * 60 * 60, count: 10_000 },
  removeOnFail: { age: 24 * 60 * 60, count: 10_000 }
};

export function getDownloadQueue(): Queue {
  if (!globalForQueues.__freetuneDownloadQueue) {
    globalForQueues.__freetuneDownloadQueue = new Queue(DOWNLOAD_QUEUE_NAME, {
      connection: getRedis(),
      defaultJobOptions: baseJobOptions
    });
  }
  return globalForQueues.__freetuneDownloadQueue;
}

export function getCleanupQueue(): Queue {
  if (!globalForQueues.__freetuneCleanupQueue) {
    globalForQueues.__freetuneCleanupQueue = new Queue(CLEANUP_QUEUE_NAME, {
      connection: getRedis(),
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 30_000 },
        removeOnComplete: { age: 24 * 60 * 60, count: 10_000 },
        removeOnFail: { age: 7 * 24 * 60 * 60, count: 10_000 }
      }
    });
  }
  return globalForQueues.__freetuneCleanupQueue;
}

export async function scheduleFileCleanup(token: string, delayMs: number): Promise<void> {
  await getCleanupQueue().add(
    'delete-file',
    { token },
    {
      delay: Math.max(1_000, delayMs),
      jobId: `cleanup-${token}`
    }
  );
}

export async function closeQueues(): Promise<void> {
  const queues = [globalForQueues.__freetuneDownloadQueue, globalForQueues.__freetuneCleanupQueue];
  globalForQueues.__freetuneDownloadQueue = undefined;
  globalForQueues.__freetuneCleanupQueue = undefined;
  await Promise.all(queues.filter(Boolean).map((queue) => queue?.close()));
}
