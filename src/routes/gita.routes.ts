// jalur endpoint buat ngecek server nyala apa ngga sama endpoint chat ke gita
import { Router } from 'express';
import { getHome, getStatus, chatWithGita } from '../controllers/gita.controller';
import { optionalAuthMiddleware } from '../middlewares/auth.middleware';

const router = Router();

// endpoint utama (tes koneksi)
router.get('/', getHome);

// endpoint khusus untuk tes dari aplikasi mobile/gita
router.get('/api/status', getStatus);

// endpoint percakapan cerdas gita ai assistant
router.post('/api/gita/chat', optionalAuthMiddleware, chatWithGita);

export default router;