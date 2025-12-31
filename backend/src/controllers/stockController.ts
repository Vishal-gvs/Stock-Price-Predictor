import { Request, Response, NextFunction } from 'express';
import { StockService } from '../services/stockService';
import { AppError } from '../middleware/errorHandler';
import { AuthRequest } from '../middleware/auth';

const stockService = new StockService();

export class StockController {
  async getStockPrice(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { ticker } = req.params;

      if (!ticker) {
        throw new AppError('Ticker symbol is required');
      }

      const data = await stockService.getStockPrice(ticker);
      res.json(data);
    } catch (error) {
      next(error);
    }
  }

  // Public endpoint: does not require auth and does not save to history
  async predictStockPublic(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { ticker } = req.params;

      if (!ticker) {
        throw new AppError('Ticker symbol is required');
      }

      const prediction = await stockService.predictStock({ ticker });
      res.json(prediction);
    } catch (error) {
      next(error);
    }
  }

  // Authenticated endpoint: saves to user's history
  async predictStock(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { ticker } = req.params;

      if (!ticker) {
        throw new AppError('Ticker symbol is required');
      }

      if (!req.userId) {
        throw new AppError('User not authenticated');
      }

      const prediction = await stockService.predictStock({
        ticker,
        userId: req.userId,
      });

      res.json(prediction);
    } catch (error) {
      next(error);
    }
  }

  async getPredictionHistory(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.userId) {
        throw new AppError('User not authenticated');
      }

      const limit = parseInt(req.query.limit as string) || 50;
      const history = await stockService.getPredictionHistory(req.userId, limit);
      res.json(history);
    } catch (error) {
      next(error);
    }
  }
}

