// query db buat nyimpen riwayat chat & hasil analisis pertanyaan ke gita ai
import { prisma } from '../config/database';

export const AiLogModel = {
    create: (data: {
        userId: number | null;
        queryCategory: string;
        userMessage: string;
        aiReply: string;
        source: string;
        modelUsed: string;
        responseTimeMs: number;
    }) => {
        return prisma.aiChatLog.create({ data });
    },

    findRecentByUser: (userId: number, take = 20) => {
        return prisma.aiChatLog.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
            take,
        });
    },

    countByCategory: () => {
        return prisma.aiChatLog.groupBy({
            by: ['queryCategory'],
            _count: { id: true },
        });
    },
};
