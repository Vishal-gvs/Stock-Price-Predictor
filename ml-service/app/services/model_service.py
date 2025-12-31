import torch
import torch.nn as nn
import numpy as np
import pandas as pd
from pathlib import Path
import joblib
import logging
from typing import Dict, Optional, Tuple
from sklearn.preprocessing import MinMaxScaler
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_squared_error, mean_absolute_error, r2_score
from app.services.data_service import DataService

logger = logging.getLogger(__name__)


class LSTMModel(nn.Module):
    """LSTM model for stock price prediction"""

    def __init__(self, input_size: int, hidden_size: int = 64, num_layers: int = 2):
        super(LSTMModel, self).__init__()
        self.hidden_size = hidden_size
        self.num_layers = num_layers

        self.lstm = nn.LSTM(
            input_size, hidden_size, num_layers, batch_first=True, dropout=0.2
        )
        self.fc = nn.Linear(hidden_size, 1)

    def forward(self, x):
        out, _ = self.lstm(x)
        out = self.fc(out[:, -1, :])  # Take the last output
        return out


class ModelService:
    def __init__(self, model_path: str = "./models"):
        self.model_path = Path(model_path)
        self.model_path.mkdir(exist_ok=True)
        self.data_service = DataService()
        self.scaler = MinMaxScaler()
        self.model: Optional[LSTMModel] = None
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        logger.info(f"Using device: {self.device}")

    def get_model_path(self, ticker: str) -> Path:
        return self.model_path / f"{ticker}_model.pt"

    def get_scaler_path(self, ticker: str) -> Path:
        return self.model_path / f"{ticker}_scaler.joblib"

    async def load_model(self, ticker: str) -> bool:
        model_path = self.get_model_path(ticker)
        scaler_path = self.get_scaler_path(ticker)

        if not model_path.exists() or not scaler_path.exists():
            return False

        try:
            self.scaler = joblib.load(scaler_path)

            checkpoint = torch.load(model_path, map_location=self.device)
            input_size = checkpoint.get('input_size', 19)

            self.model = LSTMModel(input_size=input_size)
            self.model.load_state_dict(checkpoint['model_state_dict'])
            self.model.to(self.device)
            self.model.eval()

            logger.info(f"Loaded model for {ticker}")
            return True
        except Exception as e:
            logger.error(f"Error loading model for {ticker}: {e}")
            return False

    async def train_model(self, ticker: str, epochs: int = 50, batch_size: int = 32) -> Dict:
        """Train model for a ticker"""
        try:
            # Fetch stock data (2 years)
            raw_data = await self.data_service.fetch_stock_data(ticker, period="2y")
            df = pd.DataFrame(raw_data)

            if df.empty:
                raise ValueError(f"No data found for {ticker}")

            # Format dataframe
            df["Date"] = pd.to_datetime(df["date"])
            df.set_index("Date", inplace=True)
            df.drop(columns=["date"], inplace=True)

            # Normalize columns to match feature expectations
            df.rename(columns={
                "open": "Open",
                "high": "High",
                "low": "Low",
                "close": "Close",
                "volume": "Volume",
            }, inplace=True)

            # Prepare features
            df = self.data_service.prepare_features(df)

            # Feature columns
            feature_cols = self.data_service.get_feature_columns()
            available_cols = [col for col in feature_cols if col in df.columns]

            data = df[available_cols].values
            data_scaled = self.scaler.fit_transform(data)

            sequence_length = 60
            X, y = self.data_service.create_sequences(data_scaled, sequence_length)

            split_idx = int(len(X) * 0.8)
            X_train, X_test = X[:split_idx], X[split_idx:]
            y_train, y_test = y[:split_idx], y[split_idx:]

            # Close column index
            try:
                close_idx = available_cols.index("Close")
            except:
                close_idx = min(3, len(available_cols) - 1)

            X_train = torch.FloatTensor(X_train).to(self.device)
            y_train = torch.FloatTensor(y_train[:, close_idx]).to(self.device)
            X_test = torch.FloatTensor(X_test).to(self.device)
            y_test = torch.FloatTensor(y_test[:, close_idx]).to(self.device)

            input_size = X_train.shape[2]
            self.model = LSTMModel(input_size=input_size).to(self.device)
            criterion = nn.MSELoss()
            optimizer = torch.optim.Adam(self.model.parameters(), lr=0.001)

            # Training loop
            self.model.train()
            for epoch in range(epochs):
                optimizer.zero_grad()
                outputs = self.model(X_train)
                loss = criterion(outputs.squeeze(), y_train)
                loss.backward()
                optimizer.step()

                if (epoch + 1) % 10 == 0:
                    logger.info(f"Epoch [{epoch+1}/{epochs}], Loss: {loss.item():.4f}")

            # Evaluate
            self.model.eval()
            with torch.no_grad():
                test_outputs = self.model(X_test)
                test_loss = criterion(test_outputs.squeeze(), y_test)
                
                # Convert to numpy for metrics calculation
                y_pred = test_outputs.squeeze().cpu().numpy()
                y_true = y_test.cpu().numpy()
                
                # Calculate performance metrics
                mse = mean_squared_error(y_true, y_pred)
                rmse = np.sqrt(mse)
                mae = mean_absolute_error(y_true, y_pred)
                r2 = r2_score(y_true, y_pred)
                
                # Print metrics to terminal
                print("\n" + "="*50)
                print(f"MODEL PERFORMANCE METRICS FOR {ticker}")
                print("="*50)
                print(f"MSE:  {mse:.6f}")
                print(f"RMSE: {rmse:.6f}")
                print(f"MAE:  {mae:.6f}")
                print(f"R²:   {r2:.6f}")
                
                # Calculate directional accuracy
                y_true_diff = np.diff(y_true)
                y_pred_diff = np.diff(y_pred)
                directional_accuracy = np.mean((y_true_diff > 0) == (y_pred_diff > 0)) * 100
                print(f"Directional Accuracy: {directional_accuracy:.2f}%")
                print("="*50 + "\n")

            # Save model
            model_path = self.get_model_path(ticker)
            scaler_path = self.get_scaler_path(ticker)

            torch.save(
                {
                    "model_state_dict": self.model.state_dict(),
                    "input_size": input_size,
                    "epochs": epochs,
                },
                model_path,
            )
            joblib.dump(self.scaler, scaler_path)

            return {
                "ticker": ticker,
                "status": "success",
                "train_loss": loss.item(),
                "test_loss": test_loss.item(),
                "epochs": epochs,
            }

        except Exception as e:
            logger.error(f"Error training model for {ticker}: {e}")
            raise

    def predict_next_price(self, data: np.ndarray) -> float:
        """Predict next price using linear regression on recent window.
        We fit a simple linear regression over the last N closes and extrapolate the next step.
        """
        # Determine Close column index (defaults to 3 if at least 4 features)
        close_idx = min(3, data.shape[1] - 1)

        # Use last W closes
        W = min(60, len(data)) if len(data) > 0 else 0
        if W < 10:
            raise ValueError("Insufficient data for linear regression prediction")

        closes = data[-W:, close_idx]

        # Fit linear regression on time vs closes
        X = np.arange(W).reshape(-1, 1)
        y = closes.reshape(-1, 1)
        model = LinearRegression()
        model.fit(X, y)

        # Predict next step (W index)
        next_price = model.predict(np.array([[W]]))[0, 0]
        return float(next_price)
