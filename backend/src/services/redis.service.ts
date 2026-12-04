import Redis from 'ioredis';
import { logger } from '../utils/logger';

let sharedClient: Redis | null = null;
let sharedSubClient: Redis | null = null;

function createRedisOptions() {
  return {
    maxRetriesPerRequest: 2,
    enableReadyCheck: true,
    lazyConnect: false,
    retryStrategy(times: number) {
      if (times > 10) return null;
      return Math.min(times * 100, 2000);
    },
  };
}

export function getRedisUrl(): string | null {
  return process.env.REDIS_URL?.trim() || null;
}

export function getRedisClient(): Redis | null {
  const url = getRedisUrl();
  if (!url) return null;

  if (!sharedClient) {
    sharedClient = new Redis(url, createRedisOptions());
    sharedClient.on('connect', () => logger.info('[Redis] Connected to primary client'));
    sharedClient.on('error', (err: Error) => logger.warn('[Redis] Primary client error:', err.message));
  }
  return sharedClient;
}

export function getRedisSubClient(): Redis | null {
  const url = getRedisUrl();
  if (!url) return null;

  if (!sharedSubClient) {
    sharedSubClient = new Redis(url, createRedisOptions());
    sharedSubClient.on('error', (err: Error) => logger.warn('[Redis] Subscriber client error:', err.message));
  }
  return sharedSubClient;
}

export function createSocketAdapterClients(): { pubClient: Redis; subClient: Redis } | null {
  const url = getRedisUrl();
  if (!url) return null;

  const pubClient = new Redis(url, createRedisOptions());
  const subClient = pubClient.duplicate();

  pubClient.on('error', (err: Error) => logger.warn('[Redis Adapter Pub] Error:', err.message));
  subClient.on('error', (err: Error) => logger.warn('[Redis Adapter Sub] Error:', err.message));

  return { pubClient, subClient };
}

export async function isRedisHealthy(): Promise<boolean> {
  const client = getRedisClient();
  if (!client) return false;
  try {
    const res = await client.ping();
    return res === 'PONG';
  } catch {
    return false;
  }
}
