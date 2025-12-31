from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import logging
from app.models.stock_predictor import StockPredictor
from app.services.data_service import DataService
from app.services.model_service import ModelService

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="StockVision ML Service", version="1.0.0")

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize services
data_service = DataService()
model_service = ModelService()
predictor = StockPredictor(model_service, data_service)


class PredictionRequest(BaseModel):
    ticker: str


class TrainingRequest(BaseModel):
    ticker: str
    epochs: int = 50


@app.get("/health")
async def health_check():
    return {"status": "ok", "service": "ml-service"}


@app.get("/stock-data/{ticker}")
async def get_stock_data(ticker: str):
    """Fetch historical stock data"""
    try:
        data = await data_service.fetch_stock_data(ticker)
        return data
    except Exception as e:
        logger.error(f"Error fetching stock data for {ticker}: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/predict")
async def predict(request: PredictionRequest):
    """Predict next day stock price"""
    try:
        ticker = request.ticker.upper()
        logger.info(f"Predicting stock price for {ticker}")

        result = await predictor.predict(ticker)
        return result
    except Exception as e:
        logger.error(f"Error predicting for {ticker}: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/train")
async def train_model(request: TrainingRequest):
    """Train/retrain model for a ticker"""
    try:
        ticker = request.ticker.upper()
        epochs = request.epochs
        logger.info(f"Training model for {ticker} with {epochs} epochs")

        result = await model_service.train_model(ticker, epochs=epochs)
        return result
    except Exception as e:
        logger.error(f"Error training model for {ticker}: {e}")
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)

