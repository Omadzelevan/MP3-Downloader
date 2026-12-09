import { logger } from './logger';

export interface IncrementResult {
  count: number;
  ttlSeconds: number;
}

export interface RateLimitStore {
  /** Atomically increment a fixed-window counter and return the remaining TTL. */
  increment(key: string, windowSeconds: number): Promise<IncrementResult>;
}

interface EvalCapableRedis {
  eval(
    script: string,
    numberOfKeys: number,
    ...args: (string | number)[]
  ): Promise<unknown>;
}

const INCR_WITH_TTL_SCRIPT = `
local current = redis.call('INCR', KEYS[1])
if current == 1 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
end
local ttl = redis.call('TTL', KEYS[1])
if ttl < 0 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
  ttl = tonumber(ARGV[1])
end
return {current, ttl}
`;

export class RedisRateLimitStore implements RateLimitStore {
  constructor(private readonly redis: EvalCapableRedis) {}

  async increment(key: string, windowSeconds: number): Promise<IncrementResult> {
    const raw = await this.redis.eval(INCR_WITH_TTL_SCRIPT, 1, key, windowSeconds);
    if (!Array.isArray(raw) || raw.length < 2) {
      throw new Error('Unexpected rate-limit script response');
    }
    const count = Number(raw[0]);
    const ttlSeconds = Number(raw[1]);
    if (!Number.isFinite(count) || !Number.isFinite(ttlSeconds)) {
      throw new Error('Invalid rate-limit script response');
    }
    return { count, ttlSeconds: Math.max(ttlSeconds, 0) };
  }
}

export class MemoryRateLimitStore implements RateLimitStore {
  private readonly buckets = new Map<string, { count: number; expiresAt: number }>();

  constructor(private readonly now: () => number = () => Date.now()) {}

  async increment(key: string, windowSeconds: number): Promise<IncrementResult> {
    const now = this.now();
    const existing = this.buckets.get(key);
    if (!existing || existing.expiresAt <= now) {
      this.buckets.set(key, { count: 1, expiresAt: now + windowSeconds * 1000 });
      return { count: 1, ttlSeconds: windowSeconds };
    }
    existing.count += 1;
    return {
      count: existing.count,
      ttlSeconds: Math.max(0, Math.ceil((existing.expiresAt - now) / 1000))
    };
  }
}

export interface RateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  count: number;
  resetAt: Date;
  retryAfterSeconds: number;
}

export async function checkRateLimit(
  store: RateLimitStore,
  key: string,
  limit: number,
  windowSeconds: number
): Promise<RateLimitDecision> {
  const { count, ttlSeconds } = await store.increment(key, windowSeconds);
  const retryAfterSeconds = Math.max(ttlSeconds, 1);
  return {
    allowed: count <= limit,
    limit,
    remaining: Math.max(0, limit - count),
    count,
    resetAt: new Date(Date.now() + retryAfterSeconds * 1000),
    retryAfterSeconds
  };
}

export function rateLimitHeaders(decision: RateLimitDecision): Record<string, string> {
  return {
    'X-RateLimit-Limit': String(decision.limit),
    'X-RateLimit-Remaining': String(decision.remaining),
    'X-RateLimit-Reset': String(Math.floor(decision.resetAt.getTime() / 1000))
  };
}

/** Converts low-level Redis failures into a closed (deny) decision. */
export async function checkRateLimitSafely(
  store: RateLimitStore,
  key: string,
  limit: number,
  windowSeconds: number
): Promise<RateLimitDecision> {
  try {
    return await checkRateLimit(store, key, limit, windowSeconds);
  } catch (error) {
    logger.error('rate_limit_store_error', {
      message: error instanceof Error ? error.message : 'unknown'
    });
    return {
      allowed: false,
      limit,
      remaining: 0,
      count: limit + 1,
      resetAt: new Date(Date.now() + 60_000),
      retryAfterSeconds: 60
    };
  }
}
