import { Router } from 'express';
import { register, login, adminLogin, getMe, updateMe } from '../controllers/auth.controller';
import { authMiddleware } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { registerSchema, loginSchema, updateProfileSchema } from '../validators/schemas';

const router = Router();

// post /api/auth/register
router.post('/register', validate(registerSchema), register);

// post /api/auth/login — login untuk mobile app (user & guard saja)
router.post('/login', validate(loginSchema), login);

// post /api/auth/admin/login — login khusus website admin (admin saja)
router.post('/admin/login', validate(loginSchema), adminLogin);

// get /api/auth/me — perlu login
router.get('/me', authMiddleware, getMe);

// put /api/auth/me — update profil warga yang sedang login
router.put('/me', authMiddleware, validate(updateProfileSchema), updateMe);

export default router;
