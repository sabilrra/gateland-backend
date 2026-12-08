// urusan query db buat tabel pengumuman warga
import { prisma } from '../config/database';

export const AnnouncementModel = {
    findAll: (take?: number) => {
        return prisma.announcement.findMany({
            orderBy: { createdAt: 'desc' },
            ...(take ? { take } : {}),
        });
    },

    create: (data: {
        title: string;
        category: string;
        urgency: string;
        content: string;
        location: string | null;
        eventDate: string | null;
        eventTime: string | null;
        targetWarga: string;
        authorName: string;
    }) => {
        return prisma.announcement.create({ data });
    },

    update: (id: number, data: Record<string, unknown>) => {
        return prisma.announcement.update({
            where: { id },
            data,
        });
    },

    delete: (id: number) => {
        return prisma.announcement.delete({
            where: { id },
        });
    },
};
