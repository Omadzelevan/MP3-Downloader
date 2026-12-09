import { describe, expect, it } from 'vitest';
import {
  checkRateLimit,
  checkRateLimitSafely,
  MemoryRateLimitStore,
  rateLimitHeaders,
  type RateLimitStore
} from '@/lib/rate-limit';

describe('checkRateLimit', () => {
  it('allows five requests per window and blocks the sixth', async () => {
    const store = new MemoryRateLimitStore();
    const key = 'freetune:rl:download:abc';

    for (let attempt = 1; attempt <= 5; attempt += 1) {
      const decision = await checkRateLimit(store, key, 5, 3600);
      expect(decision.allowed).toBe(true);
      expect(decision.count).toBe(attempt);
      expect(decision.remaining).toBe(5 - attempt);
    }

    const blocked = await checkRateLimit(store, key, 5, 3600);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    expect(blocked.retryAfterSeconds).toBeLessThanOrEqual(3600);
  });

  it('isolates keys from each other', async () => {
    const store = new MemoryRateLimitStore();
    await checkRateLimit(store, 'a', 1, 3600);
    const decision = await checkRateLimit(store, 'b', 1, 3600);
    expect(decision.allowed).toBe(true);
    expect(decision.count).toBe(1);
  });

  it('resets after the window expires', async () => {
    let clock = 1_000_000;
    const store = new MemoryRateLimitStore(() => clock);
    const key = 'reset-test';

    for (let i = 0; i < 5; i += 1) await checkRateLimit(store, key, 5, 60);
    expect((await checkRateLimit(store, key, 5, 60)).allowed).toBe(false);

    clock += 61_000;
    const afterReset = await checkRateLimit(store, key, 5, 60);
    expect(afterReset.allowed).toBe(true);
    expect(afterReset.count).toBe(1);
  });

  it('reports rate-limit headers', async () => {
    const store = new MemoryRateLimitStore();
    const decision = await checkRateLimit(store, 'headers', 5, 3600);
    const headers = rateLimitHeaders(decision);
    expect(headers['X-RateLimit-Limit']).toBe('5');
    expect(headers['X-RateLimit-Remaining']).toBe('4');
    expect(Number(headers['X-RateLimit-Reset'])).toBeGreaterThan(0);
  });

  it('fails closed when the store throws', async () => {
    const broken: RateLimitStore = {
      async increment() {
        throw new Error('redis down');
      }
    };
    const decision = await checkRateLimitSafely(broken, 'key', 5, 3600);
    expect(decision.allowed).toBe(false);
    expect(decision.remaining).toBe(0);
  });
});
