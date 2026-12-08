// query db tabel gate + log gerbang, biar controller ga kepenuhan prisma
import { prisma } from '../config/database';
import { Action, GateStatus } from '@prisma/client';

export const GateModel = {
    findAll: () => {
        return prisma.gate.findMany({
            orderBy: { createdAt: 'desc' },
        });
    },

    findById: (id: number) => {
        return prisma.gate.findUnique({ where: { id } });
    },

    findByIdWithLogs: (id: number) => {
        return prisma.gate.findUnique({
            where: { id },
            include: {
                accessLogs: {
                    take: 10,
                    orderBy: { timestamp: 'desc' },
                    include: { user: { select: { id: true, name: true, email: true } } },
                },
            },
        });
    },

    create: (data: { name: string; location: string; status?: GateStatus }) => {
        return prisma.gate.create({ data });
    },

    update: (id: number, data: { name?: string; location?: string; status?: GateStatus }) => {
        return prisma.gate.update({
            where: { id },
            data,
        });
    },

    delete: (id: number) => {
        return prisma.gate.delete({ where: { id } });
    },

    countAll: () => prisma.gate.count(),

    countByStatus: (status: GateStatus) => prisma.gate.count({ where: { status } }),

    updateStatusAndLog: (gateId: number, userId: number, status: GateStatus, action: Action) => {
        return prisma.$transaction([
            prisma.gate.update({
                where: { id: gateId },
                data: { status },
            }),
            prisma.accessLog.create({
                data: { userId, gateId, action },
                include: {
                    user: { select: { id: true, name: true } },
                    gate: { select: { id: true, name: true } },
                },
            }),
        ]);
    },
};
