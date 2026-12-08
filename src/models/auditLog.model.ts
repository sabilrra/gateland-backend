// query db buat nyatet jejak aktivitas penting (audit log) biar gampang dilacak kalo ada masalah
import { prisma } from '../config/database';

export const AuditLogModel = {
    create: (data: {
        actorId?: number | null;
        actorRole?: string;
        action: string;
        entity: string;
        entityId?: string | null;
        details?: string | null;
        status?: string;
    }) => {
        return prisma.auditLog.create({ data });
    },

    // helper aman biar kalo gagal nyatet log, proses utama ga ikut eror
    recordSafe: async (data: {
        actorId?: number | null;
        actorRole?: string;
        action: string;
        entity: string;
        entityId?: string | null;
        details?: string | null;
        status?: string;
    }) => {
        try {
            await prisma.auditLog.create({ data });
        } catch (err) {
            console.warn('[audit] gagal nyatet log:', err);
        }
    },

    findRecent: (take = 50) => {
        return prisma.auditLog.findMany({
            orderBy: { createdAt: 'desc' },
            take,
        });
    },
};
