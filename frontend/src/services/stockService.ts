import { api } from './api';

export interface OHLCData {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface PredictionResponse {
  ticker: string;
  currentPrice: number;
  predictedPrice: number;
  confidence?: number;
  modelVersion?: string;
}

export interface PredictionHistory {
  id: string;
  ticker: string;
  currentPrice: number;
  predictedPrice: number;
  confidence?: number;
  modelVersion?: string;
  createdAt: string;
}

export const stockService = {
  async getStockPrice(ticker: string): Promise<OHLCData[]> {
    const response = await api.get<OHLCData[]>(`/stocks/${ticker}/price`);
    return response.data;
  },

  async predictStock(ticker: string): Promise<PredictionResponse> {
    const response = await api.post<PredictionResponse>(`/stocks/${ticker}/predict`);
    return response.data;
  },

  async getPredictionHistory(limit = 50): Promise<PredictionHistory[]> {
    const response = await api.get<PredictionHistory[]>(`/stocks/history?limit=${limit}`);
    return response.data;
  },
};

