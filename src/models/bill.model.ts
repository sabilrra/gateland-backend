// query db buat tagihan iuran bulanan warga
import { prisma } from '../config/database';
import { BillStatus, Prisma } from '@prisma/client';

export const BillModel = {
    findAll: () => {
        return prisma.bill.findMany({
            orderBy: { createdAt: 'desc' },
        });
    },

    findAllWithTransactions: () => {
        return prisma.bill.findMany({
            orderBy: { createdAt: 'desc' },
            include: { transactions: true },
        });
    },

    findByUserId: (userId: number) => {
        return prisma.bill.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
        });
    },

    findByUserIdWithLatestTx: (userId: number) => {
        return prisma.bill.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
            include: {
                transactions: {
                    orderBy: { createdAt: 'desc' },
                    take: 1,
                },
            },
        });
    },

    findByUserIds: (userIds: number[]) => {
        return prisma.bill.findMany({
            where: { userId: { in: userIds } },
            orderBy: { createdAt: 'desc' },
        });
    },

    findById: (id: number) => {
        return prisma.bill.findUnique({ where: { id } });
    },

    findFirstUnpaidByUser: (userId: number) => {
        return prisma.bill.findFirst({
            where: { userId, status: 'UNPAID' },
        });
    },

    create: (data: Prisma.BillUncheckedCreateInput) => {
        return prisma.bill.create({ data });
    },

    createManyInTransaction: (items: Prisma.BillUncheckedCreateInput[]) => {
        return prisma.$transaction(
            items.map((data) => prisma.bill.create({ data }))
        );
    },

    updateStatus: (id: number, status: BillStatus) => {
        return prisma.bill.update({
            where: { id },
            data: { status },
        });
    },
};
