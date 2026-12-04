import { Request, Response, NextFunction } from 'express';
import { getRedisClient } from '../services/redis.service';
import { logger } from '../utils/logger';

interface IdempotencyRecord {
  state: 'IN_PROGRESS' | 'COMPLETED';
  statusCode?: number;
  body?: unknown;
  createdAt: number;
}

const DEFAULT_TTL_SECONDS = 24 * 60 * 60; // 24h
const IN_PROGRESS_POLL_ATTEMPTS = 15;
const IN_PROGRESS_POLL_DELAY_MS = 100;

export type IdempotencyKeyResolver = (req: Request) => string | null;

export function createIdempotencyMiddleware(
  scope: string,
  keyResolver?: IdempotencyKeyResolver,
  ttlSeconds: number = DEFAULT_TTL_SECONDS
) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const headerKey = req.header('Idempotency-Key')?.trim() || null;
    const resolvedKey = headerKey || (keyResolver ? keyResolver(req) : null);

    if (!resolvedKey) {
      return next();
    }

    const redis = getRedisClient();
    if (!redis) {
      return next();
    }

    const redisKey = `idem:${scope}:${resolvedKey}`;
    const lockPayload: IdempotencyRecord = { state: 'IN_PROGRESS', createdAt: Date.now() };

    try {
      const acquired = await redis.set(redisKey, JSON.stringify(lockPayload), 'EX', ttlSeconds, 'NX');

      if (!acquired) {
        // Another request with the same Idempotency-Key already owns or completed this key
        for (let attempt = 0; attempt < IN_PROGRESS_POLL_ATTEMPTS; attempt++) {
          const existingRaw = await redis.get(redisKey);
          if (!existingRaw) break;

          const record = JSON.parse(existingRaw) as IdempotencyRecord;
          if (record.state === 'COMPLETED') {
            res.setHeader('X-Idempotent-Replay', 'true');
            return res.status(record.statusCode || 200).json(record.body);
          }

          await new Promise((r) => setTimeout(r, IN_PROGRESS_POLL_DELAY_MS));
        }

        return res.status(409).json({
          message: 'Yêu cầu với Idempotency-Key này đang được xử lý. Vui lòng thử lại sau giây lát.',
        });
      }

      // Intercept res.json to persist the deterministic result into Redis
      const originalJson = res.json.bind(res);
      res.json = ((body: unknown) => {
        const statusCode = res.statusCode || 200;
        if (statusCode >= 500) {
          redis.del(redisKey).catch((err: Error) => logger.warn('[Idempotency] Failed to release key on 5xx:', err.message));
        } else {
          const completed: IdempotencyRecord = {
            state: 'COMPLETED',
            statusCode,
            body,
            createdAt: lockPayload.createdAt,
          };
          redis
            .set(redisKey, JSON.stringify(completed), 'EX', ttlSeconds)
            .catch((err: Error) => logger.warn('[Idempotency] Failed to store completed record:', err.message));
        }
        return originalJson(body);
      }) as Response['json'];

      return next();
    } catch (err: unknown) {
      logger.warn('[Idempotency] Redis error, falling through:', err instanceof Error ? err.message : String(err));
      return next();
    }
  };
}
