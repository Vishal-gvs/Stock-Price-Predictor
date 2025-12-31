import { Router } from 'express';
import { UserController } from '../controllers/userController';
import { authenticateToken } from '../middleware/auth';

const router = Router();
const userController = new UserController();

router.get('/me', authenticateToken, userController.getMe.bind(userController));
router.put('/me', authenticateToken, userController.updateMe.bind(userController));

export default router;

