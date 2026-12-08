import { Router } from 'express';
import { 
    getAnnouncements, 
    createAnnouncement, 
    deleteAnnouncement, 
    updateAnnouncement 
} from '../controllers/announcement.controller';
import { authMiddleware, roleGuard } from '../middlewares/auth.middleware';

const router = Router();

// get /api/announcements — publik / terautentikasi
router.get('/', getAnnouncements);

// post /api/announcements — admin
router.post('/', authMiddleware, roleGuard('ADMIN'), createAnnouncement);

// put /api/announcements/:id — admin
router.put('/:id', updateAnnouncement);

// delete /api/announcements/:id — admin
router.delete('/:id', deleteAnnouncement);

export default router;

