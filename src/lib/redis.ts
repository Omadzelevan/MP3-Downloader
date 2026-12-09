import Redis from 'ioredis';
import { getEnv } from './env';
import { logger } from './logger';

type RedisGlobal = typeof globalThis & {
  __freetuneRedis?: Redis;
};

const globalForRedis = globalThis as RedisGlobal;

export function getRedis(): Redis {
  if (globalForRedis.__freetuneRedis) return globalForRedis.__freetuneRedis;

  const env = getEnv();
  const redis = new Redis(env.redisUrl, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    connectTimeout: 10_000,
    retryStrategy(times) {
      return Math.min(times * 250, 5_000);
    }
  });

  redis.on('error', (error) => {
    logger.error('redis_error', { message: error.message });
  });

  globalForRedis.__freetuneRedis = redis;
  return redis;
}

export async function closeRedis(): Promise<void> {
  if (!globalForRedis.__freetuneRedis) return;
  const redis = globalForRedis.__freetuneRedis;
  globalForRedis.__freetuneRedis = undefined;
  await redis.quit().catch(() => redis.disconnect());
}

export async function pingRedis(timeoutMs = 2_000): Promise<boolean> {
  const redis = getRedis();
  try {
    const result = await Promise.race([
      redis.ping(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Redis ping timed out')), timeoutMs).unref?.()
      )
    ]);
    return result === 'PONG';
  } catch {
    return false;
  }
}
