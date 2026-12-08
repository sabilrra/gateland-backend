//routes menghubungkan alamat url dengan controller yang menanganinya
import { Router } from 'express';
import { getAccessLogs, getMyAccessLogs } from '../controllers/accessLog.controller';
import { authMiddleware, roleGuard } from '../middlewares/auth.middleware';

const router = Router();

// semua log perlu login
router.use(authMiddleware);

// get /api/access-logs/my — log milik user yang login
router.get('/my', getMyAccessLogs);

// get /api/access-logs — semua log (admin & guard)
router.get('/', roleGuard('ADMIN', 'GUARD'), getAccessLogs);

export default router;
