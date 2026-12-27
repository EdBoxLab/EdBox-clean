import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

type Window = Parameters<typeof Ratelimit.slidingWindow>[1];

const limiters = new Map<string, Ratelimit>();

export function getRateLimiter(name = 'study-kit', requests = 10, window: Window = '10 m') {
  const existing = limiters.get(name);
  if (existing) return existing;

  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    console.warn('Upstash Redis credentials not configured. Rate limiting disabled.');
    return null;
  }

  const limiter = new Ratelimit({
    redis: new Redis({ url, token }),
    limiter: Ratelimit.slidingWindow(requests, window),
    analytics: true,
    prefix: `edbox:ratelimit:${name}`,
  });

  limiters.set(name, limiter);
  return limiter;
}

export async function isRateLimited(name: string, key: string, requests: number, window: Window) {
  const limiter = getRateLimiter(name, requests, window);
  if (!limiter) return false;

  try {
    const { success } = await limiter.limit(key);
    return !success;
  } catch (error) {
    console.warn('Rate limiter unavailable:', error);
    return false;
  }
}
