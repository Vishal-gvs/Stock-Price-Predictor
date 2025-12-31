import { Router } from 'express';
import { StockController } from '../controllers/stockController';
import { authenticateToken } from '../middleware/auth';

const router = Router();
const stockController = new StockController();

router.get('/:ticker/price', stockController.getStockPrice.bind(stockController));
router.get('/:ticker/predict', stockController.predictStockPublic.bind(stockController));
router.post('/:ticker/predict', stockController.predictStockPublic.bind(stockController));
router.get('/history', authenticateToken, stockController.getPredictionHistory.bind(stockController));

export default router;

