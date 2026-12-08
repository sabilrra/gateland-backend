// query db nyimpen & ngecek kode otp buat lupa password
import { prisma } from '../config/database';

export const OtpModel = {
    deleteUnusedByEmail: (email: string) => {
        return prisma.otpCode.deleteMany({
            where: { email, used: false },
        });
    },

    create: (data: {
        email: string;
        channel: string;
        target: string;
        code: string;
        expiresAt: Date;
    }) => {
        return prisma.otpCode.create({ data });
    },

    findValidOtp: (email: string, code: string) => {
        return prisma.otpCode.findFirst({
            where: {
                email,
                code,
                used: false,
                expiresAt: { gt: new Date() },
            },
            orderBy: { createdAt: 'desc' },
        });
    },

    markAsUsed: (id: number) => {
        return prisma.otpCode.update({
            where: { id },
            data: { used: true },
        });
    },
};
