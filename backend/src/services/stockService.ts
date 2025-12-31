import axios from 'axios';
import { prisma } from '../config/database';
import { getRedisClient } from '../config/redis';
import { logger } from '../utils/logger';

class AppError extends Error {
  statusCode?: number;
  isOperational?: boolean;

  constructor(message: string, statusCode?: number) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

interface OHLCData {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface PredictionRequest {
  ticker: string;
  userId?: string;
}

interface PredictionResponse {
  ticker: string;
  currentPrice: number;
  predictedPrice: number;
  confidence?: number;
  modelVersion?: string;
}

export class StockService {
  private mlServiceUrl: string;

  constructor() {
    this.mlServiceUrl = process.env.ML_SERVICE_URL || 'http://localhost:8000';
  }

  async getStockPrice(ticker: string): Promise<OHLCData[]> {
    const upperTicker = ticker.toUpperCase();
    const cacheKey = `stock:${upperTicker}`;
    const redis = getRedisClient();

    try {
      // Check cache (if Redis is available)
      if (redis) {
        const cached = await redis.get(cacheKey).catch(() => null);
        if (cached) {
          return JSON.parse(cached);
        }
      }

      // Check database cache
      const dbCache = await prisma.tickerCache.findUnique({
        where: { ticker: upperTicker },
      });

      if (dbCache && dbCache.expiresAt > new Date()) {
        const data = JSON.parse(dbCache.data);
        // Update Redis cache (if available)
        if (redis) {
          await redis.setex(cacheKey, 300, JSON.stringify(data)).catch(() => {
            // Silently fail if Redis is unavailable
          });
        }
        return data;
      }

      // Fetch from ML service (which uses yfinance)
      const response = await axios.get(`${this.mlServiceUrl}/stock-data/${upperTicker}`);
      const data: OHLCData[] = response.data;

      // Cache in Redis (5 minutes) - if available
      if (redis) {
        await redis.setex(cacheKey, 300, JSON.stringify(data)).catch(() => {
          // Silently fail if Redis is unavailable
        });
      }

      // Cache in database (1 hour)
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 1);

      await prisma.tickerCache.upsert({
        where: { ticker: upperTicker },
        create: {
          ticker: upperTicker,
          data: JSON.stringify(data),
          expiresAt,
        },
        update: {
          data: JSON.stringify(data),
          expiresAt,
        },
      });

      return data;
    } catch (error) {
      logger.error(`Error fetching stock price for ${ticker}:`, error);
      if (axios.isAxiosError(error)) {
        throw new AppError(`Failed to fetch stock data: ${error.message}`);
      }
      throw error;
    }
  }

  async predictStock(data: PredictionRequest): Promise<PredictionResponse> {
    const { ticker, userId } = data;
    const upperTicker = ticker.toUpperCase();
    const cacheKey = `prediction:${upperTicker}`;
    const redis = getRedisClient();

    try {
      // Check cache (5 minutes) - if Redis is available
      if (redis) {
        const cached = await redis.get(cacheKey).catch(() => null);
        if (cached) {
          const cachedPrediction = JSON.parse(cached);
          // Save to database for history
          await this.savePrediction({
            ...cachedPrediction,
            userId,
          });
          return cachedPrediction;
        }
      }

      // Request prediction from ML service
      const response = await axios.post(`${this.mlServiceUrl}/predict`, {
        ticker: upperTicker,
      });

      const prediction: PredictionResponse = {
        ticker: upperTicker,
        currentPrice: response.data.current_price,
        predictedPrice: response.data.predicted_price,
        confidence: response.data.confidence,
        modelVersion: response.data.model_version,
      };

      // Cache prediction (5 minutes) - if Redis is available
      if (redis) {
        await redis.setex(cacheKey, 300, JSON.stringify(prediction)).catch(() => {
          // Silently fail if Redis is unavailable
        });
      }

      // Save to database if userId provided
      if (userId) {
        await this.savePrediction({
          ...prediction,
          userId,
        });
      }

      return prediction;
    } catch (error) {
      logger.error(`Error predicting stock for ${ticker}:`, error);
      if (axios.isAxiosError(error)) {
        // Return 502 Bad Gateway when ML service is unavailable or returns an error
        const status = error.response?.status || 0;
        const detail = error.response?.data?.detail || error.message;
        throw new AppError(`Failed to get prediction from ML service: ${detail}`, 502);
      }
      throw error;
    }
  }

  private async savePrediction(data: PredictionResponse & { userId: string }): Promise<void> {
    try {
      await prisma.prediction.create({
        data: {
          userId: data.userId,
          ticker: data.ticker,
          currentPrice: data.currentPrice,
          predictedPrice: data.predictedPrice,
          confidence: data.confidence,
          modelVersion: data.modelVersion,
        },
      });
    } catch (err) {
      // Do not fail the whole request if DB is unavailable or migrations not applied
      logger.warn('Failed to save prediction history; continuing without persisting', err);
    }
  }

  async getPredictionHistory(userId: string, limit = 50) {
    return prisma.prediction.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: {
        id: true,
        ticker: true,
        currentPrice: true,
        predictedPrice: true,
        confidence: true,
        modelVersion: true,
        createdAt: true,
      },
    });
  }
}

