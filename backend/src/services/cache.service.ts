import { LRUCache } from '../dsa/lru-cache';
import { getRedisClient, getRedisSubClient } from './redis.service';
import { logger } from '../utils/logger';

const INVALIDATION_CHANNEL = 'techstore:cache:invalidate';

interface InvalidationEvent {
  keys?: string[];
  prefixes?: string[];
  invalidateTrie?: boolean;
}

type TrieInvalidator = () => void;

/**
 * Two-Tier Cache-Aside Service:
 * - L1: O(1) In-Memory LRUCache (micro-TTL 5s) + Singleflight Promise Coalescing (prevents Cache Stampede)
 * - L2: Redis 7 Cache-Aside (TTL 5-15m)
 * - Cross-node consistency via Redis Pub/Sub invalidation
 */
export class CacheService {
  private static readonly l1 = new LRUCache<string, unknown>(500);
  private static readonly inFlight = new Map<string, Promise<unknown>>();
  private static trieInvalidator: TrieInvalidator | null = null;
  private static subscriberInitialized = false;

  public static registerTrieInvalidator(fn: TrieInvalidator): void {
    this.trieInvalidator = fn;
  }

  public static initInvalidationSubscriber(): void {
    if (this.subscriberInitialized) return;
    const sub = getRedisSubClient();
    if (!sub) return;

    this.subscriberInitialized = true;
    sub.subscribe(INVALIDATION_CHANNEL).catch((err: Error) => {
      logger.warn('[Cache] Failed to subscribe to invalidation channel:', err.message);
    });

    sub.on('message', (channel: string, message: string) => {
      if (channel !== INVALIDATION_CHANNEL) return;
      try {
        const event = JSON.parse(message) as InvalidationEvent;
        this.applyLocalInvalidation(event);
      } catch (err: unknown) {
        logger.warn('[Cache] Invalid invalidation payload:', err instanceof Error ? err.message : String(err));
      }
    });
  }

  private static applyLocalInvalidation(event: InvalidationEvent): void {
    if (event.keys) {
      for (const key of event.keys) {
        this.l1.delete(key);
      }
    }
    if (event.prefixes) {
      for (const prefix of event.prefixes) {
        this.l1.deleteByPrefix(prefix);
      }
    }
    if (event.invalidateTrie && this.trieInvalidator) {
      this.trieInvalidator();
    }
  }

  public static async getOrSet<T>(
    key: string,
    redisTtlSeconds: number,
    fetcher: () => Promise<T>,
    l1TtlMs: number = 5000
  ): Promise<{ data: T; cacheStatus: 'HIT' | 'MISS' }> {
    // 1. Check L1 LRU Cache (O(1))
    const l1Hit = this.l1.get(key);
    if (l1Hit !== undefined) {
      return { data: l1Hit as T, cacheStatus: 'HIT' };
    }

    // 2. Check L2 Redis Cache
    const redis = getRedisClient();
    if (redis) {
      try {
        const raw = await redis.get(key);
        if (raw !== null) {
          const parsed = JSON.parse(raw) as T;
          this.l1.set(key, parsed, l1TtlMs);
          return { data: parsed, cacheStatus: 'HIT' };
        }
      } catch (err: unknown) {
        logger.warn('[Cache] Redis GET failed, falling back to DB:', err instanceof Error ? err.message : String(err));
      }
    }

    // 3. Singleflight coalescing on Cache MISS (prevents Thundering Herd)
    const existingPromise = this.inFlight.get(key);
    if (existingPromise) {
      const data = (await existingPromise) as T;
      return { data, cacheStatus: 'MISS' };
    }

    const loadPromise = (async () => {
      const freshData = await fetcher();
      if (freshData !== null && freshData !== undefined) {
        this.l1.set(key, freshData, l1TtlMs);
        if (redis) {
          redis
            .set(key, JSON.stringify(freshData), 'EX', redisTtlSeconds)
            .catch((err: Error) => logger.warn('[Cache] Redis SET failed:', err.message));
        }
      }
      return freshData;
    })();

    this.inFlight.set(key, loadPromise);
    try {
      const data = await loadPromise;
      return { data, cacheStatus: 'MISS' };
    } finally {
      this.inFlight.delete(key);
    }
  }

  public static async invalidateProduct(params: {
    slug?: string;
    oldSlug?: string;
    slugs?: string[];
    invalidateTrie?: boolean;
  }): Promise<void> {
    const keys: string[] = [];
    if (params.slug) keys.push(`cache:product:slug:${params.slug}`);
    if (params.oldSlug && params.oldSlug !== params.slug) {
      keys.push(`cache:product:slug:${params.oldSlug}`);
    }
    if (params.slugs) {
      for (const s of params.slugs) {
        keys.push(`cache:product:slug:${s}`);
      }
    }

    const prefixes = ['cache:home:'];
    const event: InvalidationEvent = {
      keys,
      prefixes,
      invalidateTrie: params.invalidateTrie !== false,
    };

    // Apply immediately on current node
    this.applyLocalInvalidation(event);

    const redis = getRedisClient();
    if (!redis) return;

    try {
      if (keys.length > 0) {
        await redis.del(...keys);
      }

      // Delete home cache keys matching prefix
      const homeKeys = await redis.keys('cache:home:*');
      if (homeKeys.length > 0) {
        await redis.del(...homeKeys);
      }

      // Broadcast invalidation to sibling backend instances
      await redis.publish(INVALIDATION_CHANNEL, JSON.stringify(event));
    } catch (err: unknown) {
      logger.warn('[Cache] Invalidation failed:', err instanceof Error ? err.message : String(err));
    }
  }
}
