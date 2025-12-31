import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from 'react-query';
import { stockService } from '../services/stockService';
import {
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';

export default function StockChart() {
  const { ticker } = useParams<{ ticker: string }>();
  const navigate = useNavigate();

  const { data: stockData, isLoading, error } = useQuery(
    ['stock', ticker],
    () => stockService.getStockPrice(ticker!),
    { enabled: !!ticker }
  );

  const { data: prediction, isLoading: predicting } = useQuery(
    ['prediction', ticker],
    () => stockService.predictStock(ticker!),
    { enabled: !!ticker }
  );

  const handlePredict = () => {
    if (ticker) {
      navigate(`/prediction/${ticker}`);
    }
  };

  if (isLoading) {
    return <div className="text-center py-8">Loading stock data...</div>;
  }

  if (error) {
    return (
      <div className="text-center py-8 text-red-600">
        Error loading stock data. Please try again.
      </div>
    );
  }

  if (!stockData || stockData.length === 0) {
    return <div className="text-center py-8">No data available for {ticker}</div>;
  }

  // Prepare chart data
  const chartData = stockData.slice(-60).map((item) => ({
    date: new Date(item.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    open: item.open,
    high: item.high,
    low: item.low,
    close: item.close,
    volume: item.volume,
  }));

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-gray-900">{ticker}</h1>
        <button
          onClick={handlePredict}
          disabled={predicting}
          className="px-6 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
        >
          {predicting ? 'Predicting...' : 'Get Prediction'}
        </button>
      </div>

      {prediction && (
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-xl font-semibold mb-4">Current Prediction</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <p className="text-sm text-gray-500">Current Price</p>
              <p className="text-2xl font-bold">${prediction.currentPrice.toFixed(2)}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Predicted Price</p>
              <p className="text-2xl font-bold text-primary-600">
                ${prediction.predictedPrice.toFixed(2)}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Change</p>
              <p
                className={`text-2xl font-bold ${
                  prediction.predictedPrice > prediction.currentPrice
                    ? 'text-green-600'
                    : 'text-red-600'
                }`}
              >
                {(
                  ((prediction.predictedPrice - prediction.currentPrice) /
                    prediction.currentPrice) *
                  100
                ).toFixed(2)}
                %
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Confidence</p>
              <p className="text-2xl font-bold">
                {prediction.confidence ? (prediction.confidence * 100).toFixed(1) : 'N/A'}%
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white shadow rounded-lg p-6">
        <h2 className="text-xl font-semibold mb-4">Price Chart</h2>
        <ResponsiveContainer width="100%" height={400}>
          <ComposedChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="date" />
            <YAxis />
            <Tooltip />
            <ReferenceLine
              y={prediction?.predictedPrice}
              stroke="#3b82f6"
              strokeDasharray="5 5"
              label="Predicted"
            />
            <Line type="monotone" dataKey="close" stroke="#3b82f6" strokeWidth={2} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

