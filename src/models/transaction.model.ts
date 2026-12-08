// query db nyatet transaksi bayar iuran (qris atau transfer manual)
import { prisma } from '../config/database';
import { Prisma, TransactionStatus } from '@prisma/client';

export const TransactionModel = {
    findAll: (take?: number) => {
        return prisma.transaction.findMany({
            orderBy: { createdAt: 'desc' },
            ...(take ? { take } : {}),
        });
    },

    findByUserId: (userId: number, take?: number) => {
        return prisma.transaction.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
            ...(take ? { take } : {}),
        });
    },

    findByUserIds: (userIds: number[]) => {
        return prisma.transaction.findMany({
            where: { userId: { in: userIds } },
            orderBy: { createdAt: 'desc' },
        });
    },

    findById: (id: string) => {
        return prisma.transaction.findUnique({ where: { id } });
    },

    findByIdWithBill: (id: string) => {
        return prisma.transaction.findUnique({
            where: { id },
            include: { bill: true },
        });
    },

    findLatestPendingQris: () => {
        return prisma.transaction.findFirst({
            where: {
                paymentChannel: 'QRIS',
                status: 'PENDING',
            },
            orderBy: { createdAt: 'desc' },
            include: { bill: true },
        });
    },

    create: (data: Prisma.TransactionUncheckedCreateInput, includeBill = false) => {
        return prisma.transaction.create({
            data,
            ...(includeBill ? { include: { bill: true } } : {}),
        });
    },

    updateStatus: (id: string, status: TransactionStatus, paidAt: Date | null, includeBill = false) => {
        return prisma.transaction.update({
            where: { id },
            data: { status, paidAt },
            ...(includeBill ? { include: { bill: true } } : {}),
        });
    },
};
