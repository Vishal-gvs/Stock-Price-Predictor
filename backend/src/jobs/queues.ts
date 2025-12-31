import { Queue, Worker } from 'bullmq';
import { isRedisAvailable } from '../config/redis';
import { logger } from '../utils/logger';
import { StockService } from '../services/stockService';

// Parse Redis URL if provided, otherwise use host/port
function getRedisConnection() {
  const redisUrl = process.env.REDIS_URL;
  if (redisUrl) {
    try {
      const url = new URL(redisUrl);
      return {
        host: url.hostname || 'localhost',
        port: parseInt(url.port || '6379'),
        password: url.password || undefined,
      };
    } catch {
      // fall through
    }
  }
  return {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
  };
}

let redisConnection: { host: string; port: number; password?: string } | null = null;

// Lazily created instances
export let stockFetchQueue: Queue | null = null;
export let predictionQueue: Queue | null = null;
export let trainingQueue: Queue | null = null;

let stockFetchWorker: Worker | null = null;
export let predictionWorker: Worker | null = null;
export let trainingWorker: Worker | null = null;

export async function initializeQueues(): Promise<void> {
  if (!isRedisAvailable()) {
    logger.warn('⚠️  Job queues disabled (Redis not available)');
    return;
  }

  try {
    redisConnection = getRedisConnection();

    // Queues
    stockFetchQueue = new Queue('stock-fetch', { connection: redisConnection });
    predictionQueue = new Queue('prediction', { connection: redisConnection });
    trainingQueue = new Queue('training', { connection: redisConnection });

    // Workers
    const stockService = new StockService();

    stockFetchWorker = new Worker(
      'stock-fetch',
      async (job) => {
        const { ticker } = job.data as { ticker: string };
        logger.info(`Fetching stock data for ${ticker}`);
        await stockService.getStockPrice(ticker);
      },
      { connection: redisConnection }
    );

    predictionWorker = new Worker(
      'prediction',
      async (job) => {
        const { ticker, userId } = job.data as { ticker: string; userId: string };
        logger.info(`Processing prediction for ${ticker}`);
        await stockService.predictStock({ ticker, userId });
      },
      { connection: redisConnection }
    );

    trainingWorker = new Worker(
      'training',
      async (job) => {
        const { ticker } = job.data as { ticker: string };
        logger.info(`Triggering model training for ${ticker}`);
        // TODO: call ML service retrain endpoint
      },
      { connection: redisConnection }
    );

    stockFetchWorker.on('completed', (job) => {
      logger.info(`Stock fetch job ${job.id} completed`);
    });

    stockFetchWorker.on('failed', (job, err) => {
      logger.error(`Stock fetch job ${job?.id} failed:`, err);
    });

    logger.info('✅ Job queues initialized');
  } catch (err) {
    logger.warn('⚠️  Failed to initialize job queues (continuing without queues):', err);
    stockFetchQueue = predictionQueue = trainingQueue = null;
    stockFetchWorker = predictionWorker = trainingWorker = null;
  }
}

