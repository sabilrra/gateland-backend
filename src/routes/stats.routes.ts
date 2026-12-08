import { Router } from 'express';
import { getStats } from '../controllers/stats.controller';
import { authMiddleware, roleGuard } from '../middlewares/auth.middleware';

const router = Router();

// get /api/stats — hanya admin
router.get('/', authMiddleware, roleGuard('ADMIN'), getStats);

export default router;
