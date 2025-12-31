import numpy as np
import pandas as pd
from typing import Dict
import logging
from app.services.model_service import ModelService
from app.services.data_service import DataService

logger = logging.getLogger(__name__)


class StockPredictor:
    def __init__(self, model_service: ModelService, data_service: DataService):
        self.model_service = model_service
        self.data_service = data_service

    async def predict(self, ticker: str) -> Dict:
        """Predict next day stock price"""
        try:
            # Using linear regression; no model loading or training required

            # Fetch 1 year of historical data
            raw_data = await self.data_service.fetch_stock_data(ticker, period="1y")
            df = pd.DataFrame(raw_data)

            if df.empty:
                raise ValueError(f"No data found for {ticker}")

            df["Date"] = pd.to_datetime(df["date"])
            df.set_index("Date", inplace=True)
            df.drop(columns=["date"], inplace=True)

            # Normalize column names to match feature expectations
            df.rename(columns={
                "open": "Open",
                "high": "High",
                "low": "Low",
                "close": "Close",
                "volume": "Volume",
            }, inplace=True)

            # Current price
            current_price = float(df["Close"].iloc[-1])

            # Prepare features
            df = self.data_service.prepare_features(df)

            # Get usable feature columns
            feature_cols = self.data_service.get_feature_columns()
            available_cols = [col for col in feature_cols if col in df.columns]

            data = df[available_cols].values

            # Predict price
            predicted_price = self.model_service.predict_next_price(data)

            # Confidence estimate
            recent_returns = df["Close"].pct_change().tail(20)
            volatility = recent_returns.std()
            confidence = max(0.5, min(0.95, 1 - volatility * 10))

            return {
                "ticker": ticker,
                "current_price": current_price,
                "predicted_price": predicted_price,
                "confidence": confidence,
                "model_version": "1.0",
            }

        except Exception as e:
            logger.error(f"Error predicting for {ticker}: {e}")
            raise
