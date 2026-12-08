import { Router } from 'express';
import {
    getGates,
    getGateById,
    createGate,
    updateGate,
    deleteGate,
    gateAction,
} from '../controllers/gate.controller';
import { authMiddleware, roleGuard } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { createGateSchema, updateGateSchema, gateActionSchema } from '../validators/schemas';

const router = Router();

// semua route gate perlu login
router.use(authMiddleware);

// get /api/gates
router.get('/', getGates);

// get /api/gates/:id
router.get('/:id', getGateById);

// post /api/gates — hanya admin
router.post('/', roleGuard('ADMIN'), validate(createGateSchema), createGate);

// put /api/gates/:id — hanya admin
router.put('/:id', roleGuard('ADMIN'), validate(updateGateSchema), updateGate);

// delete /api/gates/:id — hanya admin
router.delete('/:id', roleGuard('ADMIN'), deleteGate);

// post /api/gates/:id/action — admin & guard
router.post('/:id/action', roleGuard('ADMIN', 'GUARD'), validate(gateActionSchema), gateAction);

export default router;
