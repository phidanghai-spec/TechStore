import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { getRedisClient } from '../services/redis.service';
import { logger } from '../utils/logger';

/**
 * Atomic Sliding Window Log Rate Limiter in Redis Lua Script — O(log W)
 * Uses a Redis Sorted Set (ZSET) of request timestamps:
 *   1. ZREMRANGEBYSCORE removes expired entries outside [now - windowMs, now]
 *   2. ZCARD counts active requests in the sliding window
 *   3. ZADD records current request if under limit, else returns retry-after ms
 */
const SLIDING_WINDOW_LUA = `
local key = KEYS[1]
local now = tonumber(ARGV[1])
local windowMs = tonumber(ARGV[2])
local maxReq = tonumber(ARGV[3])
local member = ARGV[4]

redis.call('ZREMRANGEBYSCORE', key, 0, now - windowMs)
local count = redis.call('ZCARD', key)

if count >= maxReq then
  local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
  local retryMs = windowMs
  if oldest[2] then
    retryMs = math.max(1000, windowMs - (now - tonumber(oldest[2])))
  end
  return {0, count, retryMs}
end

redis.call('ZADD', key, now, member)
redis.call('PEXPIRE', key, windowMs)
return {1, count + 1, 0}
`;

export interface SlidingWindowOptions {
  scope: string;
  windowMs: number;
  max: number;
  message: string;
}

export function createRedisSlidingWindowLimiter(options: SlidingWindowOptions) {
  const { scope, windowMs, max, message } = options;
  const fallbackStore = new Map<string, number[]>();

  return async (req: Request, res: Response, next: NextFunction) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `ratelimit:${scope}:${clientIp}`;
    const now = Date.now();
    const redis = getRedisClient();

    if (redis) {
      try {
        const member = `${now}-${crypto.randomBytes(4).toString('hex')}`;
        const result = (await redis.eval(
          SLIDING_WINDOW_LUA,
          1,
          key,
          String(now),
          String(windowMs),
          String(max),
          member
        )) as [number, number, number];

        const [allowed, count, retryMs] = result;
        res.setHeader('X-RateLimit-Limit', String(max));
        res.setHeader('X-RateLimit-Remaining', String(Math.max(0, max - count)));

        if (allowed === 0) {
          const retryAfterSec = Math.ceil(retryMs / 1000);
          res.setHeader('Retry-After', String(retryAfterSec));
          return res.status(429).json({ message });
        }

        return next();
      } catch (err: unknown) {
        logger.warn('[RateLimit] Redis Lua error, falling back to memory:', err instanceof Error ? err.message : String(err));
      }
    }

    // In-memory Sliding Window Log fallback when Redis is unavailable
    const windowStart = now - windowMs;
    const timestamps = (fallbackStore.get(key) || []).filter((ts) => ts > windowStart);

    res.setHeader('X-RateLimit-Limit', String(max));
    if (timestamps.length >= max) {
      res.setHeader('X-RateLimit-Remaining', '0');
      res.setHeader('Retry-After', String(Math.ceil(windowMs / 1000)));
      fallbackStore.set(key, timestamps);
      return res.status(429).json({ message });
    }

    timestamps.push(now);
    fallbackStore.set(key, timestamps);
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, max - timestamps.length)));
    return next();
  };
}
