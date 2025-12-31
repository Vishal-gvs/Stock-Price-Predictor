import yfinance as yf
import pandas as pd
import numpy as np
from typing import List, Dict, Tuple
import logging

logger = logging.getLogger(__name__)


def sma(series, length):
    return series.rolling(window=length).mean()


def ema(series, length):
    return series.ewm(span=length, adjust=False).mean()


def rsi(series, length=14):
    delta = series.diff()
    gain = delta.clip(lower=0)
    loss = -delta.clip(upper=0)

    avg_gain = gain.rolling(length).mean()
    avg_loss = loss.rolling(length).mean()

    rs = avg_gain / avg_loss
    return 100 - (100 / (1 + rs))


def macd(series):
    ema12 = ema(series, 12)
    ema26 = ema(series, 26)
    macd_line = ema12 - ema26
    signal = ema(macd_line, 9)
    hist = macd_line - signal

    return macd_line, signal, hist


def bollinger_bands(series, length=20, std_mult=2):
    mid = sma(series, length)
    std = series.rolling(length).std()
    upper = mid + std_mult * std
    lower = mid - std_mult * std
    return upper, mid, lower


class DataService:
    def __init__(self):
        self.sequence_length = 60

    async def fetch_stock_data(self, ticker: str, period: str = "1y") -> List[Dict]:
        # Fetch 1 year of daily data using direct Yahoo Finance API
        # Use requests.get()
        # Add User-Agent header
        # Convert timestamps to YYYY-MM-DD
        # Return processed list of dicts
        # Raise ValueError if data missing
        import requests
        from datetime import datetime, timezone

        try:
            # Map period to Yahoo Finance range parameter; default to 1y if unsupported
            supported_ranges = {"1d", "5d", "1mo", "3mo", "6mo", "1y", "2y", "5y", "10y", "ytd", "max"}
            yf_range = period if period in supported_ranges else "1y"

            url = f"https://query1.finance.yahoo.com/v8/finance/chart/{ticker}"
            params = {"range": yf_range, "interval": "1d"}
            headers = {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
            }

            resp = requests.get(url, params=params, headers=headers, timeout=15)
            if resp.status_code != 200:
                raise ValueError(f"Yahoo Finance API error: HTTP {resp.status_code} for ticker {ticker}")

            payload = resp.json()
            chart = payload.get("chart") if isinstance(payload, dict) else None
            if not chart or chart.get("error"):
                raise ValueError(f"Yahoo Finance chart error for ticker {ticker}: {chart.get('error') if chart else 'No chart in response'}")

            result_list = chart.get("result")
            if not result_list or not isinstance(result_list, list):
                raise ValueError(f"Invalid Yahoo Finance response for ticker {ticker}: missing result")

            result = result_list[0]
            timestamps = result.get("timestamp") or []
            indicators = result.get("indicators") or {}
            quote_list = indicators.get("quote") or []
            if not timestamps or not quote_list:
                raise ValueError(f"No data found for {ticker}")

            quote = quote_list[0]
            opens = quote.get("open") or []
            highs = quote.get("high") or []
            lows = quote.get("low") or []
            closes = quote.get("close") or []
            volumes = quote.get("volume") or []

            n = len(timestamps)
            if not all(len(arr) == n for arr in [opens, highs, lows, closes, volumes]):
                raise ValueError(f"Mismatched data lengths in Yahoo Finance response for {ticker}")

            data: List[Dict] = []
            for i in range(n):
                ts = timestamps[i]
                o, h, l, c, v = opens[i], highs[i], lows[i], closes[i], volumes[i]
                # Some entries may be None (market holidays/partial data); skip those
                if any(x is None for x in (ts, o, h, l, c, v)):
                    continue
                try:
                    # Convert epoch seconds to UTC date string YYYY-MM-DD
                    dt = datetime.fromtimestamp(int(ts), tz=timezone.utc).strftime("%Y-%m-%d")
                except Exception:
                    continue

                data.append({
                    "date": dt,
                    "open": float(o),
                    "high": float(h),
                    "low": float(l),
                    "close": float(c),
                    "volume": int(v),
                })

            if not data:
                raise ValueError(f"No valid OHLCV rows found for {ticker}")

            return data
        except Exception as e:
            logger.error(f"Error fetching data for {ticker}: {e}")
            raise

    def prepare_features(self, df: pd.DataFrame) -> pd.DataFrame:
        """Add technical indicators WITHOUT pandas_ta"""

        # SMAs
        df['SMA_20'] = sma(df['Close'], 20)
        df['SMA_50'] = sma(df['Close'], 50)

        # EMAs
        df['EMA_12'] = ema(df['Close'], 12)
        df['EMA_26'] = ema(df['Close'], 26)

        # RSI
        df['RSI'] = rsi(df['Close'], 14)

        # MACD
        df['MACD'], df['MACD_signal'], df['MACD_hist'] = macd(df['Close'])

        # Bollinger Bands
        df['BB_upper'], df['BB_middle'], df['BB_lower'] = bollinger_bands(df['Close'], 20)

        # Volume SMA
        df['Volume_SMA'] = sma(df['Volume'], 20)

        # Price Features
        df['Price_change'] = df['Close'].pct_change()
        df['High_Low_pct'] = (df['High'] - df['Low']) / df['Low']

        # Fill NaN
        df = df.bfill().ffill().fillna(0)

        return df

    def create_sequences(self, data: np.ndarray, sequence_length: int) -> Tuple[np.ndarray, np.ndarray]:
        X, y = [], []
        for i in range(sequence_length, len(data)):
            X.append(data[i - sequence_length:i])
            y.append(data[i])
        return np.array(X), np.array(y)

    def get_feature_columns(self) -> List[str]:
        return [
            'Open', 'High', 'Low', 'Close', 'Volume',
            'SMA_20', 'SMA_50', 'EMA_12', 'EMA_26', 'RSI',
            'MACD', 'MACD_signal', 'MACD_hist',
            'BB_upper', 'BB_middle', 'BB_lower',
            'Volume_SMA', 'Price_change', 'High_Low_pct'
        ]
