// ngitung angka ringkasan buat dashboard admin (total gerbang, warga, log akses)
import { Response } from 'express';
import { GateModel } from '../models/gate.model';
import { UserModel } from '../models/user.model';
import { AccessLogModel } from '../models/accessLog.model';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';

// get /api/stats — dashboard statistik
export const getStats = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const [
        totalGates,
        openGates,
        closedGates,
        maintenanceGates,
        totalUsers,
        recentUsers,
        totalLogs,
        todayLogs,
        recentLogs,
    ] = await Promise.all([
        GateModel.countAll(),
        GateModel.countByStatus('OPEN'),
        GateModel.countByStatus('CLOSED'),
        GateModel.countByStatus('MAINTENANCE'),
        UserModel.countNonAdmin(),
        UserModel.findRecentNonAdmin(5),
        AccessLogModel.countAll(),
        AccessLogModel.countToday(),
        AccessLogModel.findRecent(5),
    ]);

    res.json({
        status: 'success',
        data: {
            gates: {
                total: totalGates,
                open: openGates,
                closed: closedGates,
                maintenance: maintenanceGates,
            },
            users: { total: totalUsers, recent: recentUsers },
            accessLogs: {
                total: totalLogs,
                today: todayLogs,
                recent: recentLogs,
            },
        },
    });
};
