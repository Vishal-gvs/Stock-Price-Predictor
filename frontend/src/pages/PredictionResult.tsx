import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from 'react-query';
import { stockService } from '../services/stockService';

export default function PredictionResult() {
  const { ticker } = useParams<{ ticker: string }>();
  const navigate = useNavigate();

  const { data: prediction, isLoading, error } = useQuery(
    ['prediction', ticker],
    () => stockService.predictStock(ticker!),
    { enabled: !!ticker }
  );

  if (isLoading) {
    return <div className="text-center py-8">Generating prediction...</div>;
  }

  if (error) {
    return (
      <div className="text-center py-8 text-red-600">
        Error generating prediction. Please try again.
      </div>
    );
  }

  if (!prediction) {
    return <div className="text-center py-8">No prediction available</div>;
  }

  const changePercent =
    ((prediction.predictedPrice - prediction.currentPrice) / prediction.currentPrice) * 100;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate(-1)}
          className="text-gray-600 hover:text-gray-900"
        >
          ← Back
        </button>
        <h1 className="text-3xl font-bold text-gray-900">Prediction for {ticker}</h1>
      </div>

      <div className="bg-white shadow rounded-lg p-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <h2 className="text-xl font-semibold mb-4">Current Price</h2>
            <p className="text-4xl font-bold text-gray-900">
              ${prediction.currentPrice.toFixed(2)}
            </p>
          </div>
          <div>
            <h2 className="text-xl font-semibold mb-4">Predicted Price</h2>
            <p className="text-4xl font-bold text-primary-600">
              ${prediction.predictedPrice.toFixed(2)}
            </p>
          </div>
        </div>

        <div className="mt-8 pt-8 border-t">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <p className="text-sm text-gray-500 mb-2">Expected Change</p>
              <p
                className={`text-3xl font-bold ${
                  changePercent > 0 ? 'text-green-600' : 'text-red-600'
                }`}
              >
                {changePercent > 0 ? '+' : ''}
                {changePercent.toFixed(2)}%
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-500 mb-2">Confidence</p>
              <p className="text-3xl font-bold">
                {prediction.confidence ? (prediction.confidence * 100).toFixed(1) : 'N/A'}%
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-500 mb-2">Model Version</p>
              <p className="text-lg font-semibold">{prediction.modelVersion || 'N/A'}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <p className="text-sm text-blue-800">
          <strong>Disclaimer:</strong> This prediction is for informational purposes only and
          should not be considered as financial advice. Stock prices are subject to market
          volatility and various external factors.
        </p>
      </div>

      <div className="flex gap-4">
        <button
          onClick={() => navigate(`/stock/${ticker}`)}
          className="px-6 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700"
        >
          View Chart
        </button>
        <button
          onClick={() => navigate('/history')}
          className="px-6 py-2 border border-gray-300 rounded-md hover:bg-gray-50"
        >
          View History
        </button>
      </div>
    </div>
  );
}

