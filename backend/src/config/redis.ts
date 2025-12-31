import Redis from 'ioredis';
import { logger } from '../utils/logger';

let redisClient: Redis | null = null;

export async function initializeRedis(): Promise<void> {
  try {
    const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
    redisClient = new Redis(redisUrl, {
      maxRetriesPerRequest: 3,
      retryStrategy: (times) => {
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
      lazyConnect: true, // Don't connect immediately
      enableOfflineQueue: false, // Don't queue commands when offline
    });

    redisClient.on('connect', () => {
      logger.info('✅ Redis connected');
    });

    redisClient.on('error', (error) => {
      // Only log errors, don't throw - Redis is optional for some features
      logger.warn('⚠️  Redis connection error (continuing without Redis):', error.message);
    });

    // Try to connect, but don't fail if Redis is not available
    try {
      await redisClient.connect();
      logger.info('✅ Redis connected');
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      logger.warn('⚠️  Redis not available (continuing without Redis):', message);
      logger.warn('   Some features like caching and job queues will be disabled');
      redisClient = null; // Set to null so we know Redis is unavailable
    }
  } catch (error) {
    logger.warn('⚠️  Failed to initialize Redis (continuing without Redis):', error);
    redisClient = null;
  }
}

export function getRedisClient(): Redis | null {
  return redisClient;
}

export function isRedisAvailable(): boolean {
  return redisClient !== null && redisClient.status === 'ready';
}

