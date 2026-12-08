// buat liat riwayat keluar masuk gate (bisa buat admin maupun riwayat pribadi warga)
import { Response } from 'express';
import { AccessLogModel } from '../models/accessLog.model';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';

// get /api/access-logs — semua log
export const getAccessLogs = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { page = '1', limit = '20', gateId, userId } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    const where = {
        ...(gateId && { gateId: parseInt(gateId as string) }),
        ...(userId && { userId: parseInt(userId as string) }),
    };

    const [logs, total] = await AccessLogModel.findPaginated(where, skip, limitNum);

    res.json({
        status: 'success',
        data: logs,
        meta: {
            total,
            page: pageNum,
            limit: limitNum,
            totalPages: Math.ceil(total / limitNum),
        },
    });
};

// get /api/access-logs/my — log milik user yang login
export const getMyAccessLogs = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const logs = await AccessLogModel.findByUserId(req.user!.id, 50);
    res.json({ status: 'success', data: logs });
};
