// query db histori keluar masuk gerbang perumahan
import { prisma } from '../config/database';

export const AccessLogModel = {
    findPaginated: (where: { gateId?: number; userId?: number }, skip: number, take: number) => {
        return prisma.$transaction([
            prisma.accessLog.findMany({
                where,
                include: {
                    user: { select: { id: true, name: true, email: true } },
                    gate: { select: { id: true, name: true, location: true } },
                },
                orderBy: { timestamp: 'desc' },
                skip,
                take,
            }),
            prisma.accessLog.count({ where }),
        ]);
    },

    findByUserId: (userId: number, take = 50) => {
        return prisma.accessLog.findMany({
            where: { userId },
            include: {
                gate: { select: { id: true, name: true, location: true } },
            },
            orderBy: { timestamp: 'desc' },
            take,
        });
    },

    countAll: () => prisma.accessLog.count(),

    countToday: () => {
        return prisma.accessLog.count({
            where: {
                timestamp: {
                    gte: new Date(new Date().setHours(0, 0, 0, 0)),
                },
            },
        });
    },

    findRecent: (take = 5) => {
        return prisma.accessLog.findMany({
            take,
            orderBy: { timestamp: 'desc' },
            include: {
                user: { select: { id: true, name: true } },
                gate: { select: { id: true, name: true } },
            },
        });
    },
};
