// query db akun warga/admin/satpam (password sengaja ga ikut diambil pas cek profil)
import { prisma } from '../config/database';
import { Prisma, Role } from '@prisma/client';

export const userProfileSelect = {
    id: true,
    name: true,
    email: true,
    whatsapp: true,
    address: true,
    role: true,
    isVerified: true,
    nik: true,
    birthPlaceDate: true,
    residencyStatus: true,
    familyCount: true,
    emergencyContactName: true,
    emergencyContactPhone: true,
    rwArea: true,
    occupancyStatus: true,
    ownershipType: true,
    powerWater: true,
    vehicles: true,
    photoUrl: true,
    createdAt: true,
} as const;

export const UserModel = {
    findAllWithLogCount: () => {
        return prisma.user.findMany({
            select: {
                ...userProfileSelect,
                _count: { select: { accessLogs: true } },
            },
            orderBy: { createdAt: 'desc' },
        });
    },

    findResidents: () => {
        return prisma.user.findMany({
            where: { role: 'USER' },
            select: { id: true, name: true, address: true },
        });
    },

    findRecentNonAdmin: (take = 5) => {
        return prisma.user.findMany({
            where: { role: { not: 'ADMIN' } },
            take,
            orderBy: { createdAt: 'desc' },
            select: {
                id: true,
                name: true,
                email: true,
                whatsapp: true,
                address: true,
                isVerified: true,
                createdAt: true,
            },
        });
    },

    countNonAdmin: () => {
        return prisma.user.count({ where: { role: { not: 'ADMIN' } } });
    },

    findById: (id: number) => {
        return prisma.user.findUnique({ where: { id } });
    },

    findByIdBasic: (id: number) => {
        return prisma.user.findUnique({
            where: { id },
            select: { id: true, name: true, address: true },
        });
    },

    findByIdProfile: (id: number) => {
        return prisma.user.findUnique({
            where: { id },
            select: userProfileSelect,
        });
    },

    findByIdWithLogs: (id: number) => {
        return prisma.user.findUnique({
            where: { id },
            select: {
                ...userProfileSelect,
                accessLogs: {
                    take: 10,
                    orderBy: { timestamp: 'desc' },
                    include: { gate: { select: { id: true, name: true, location: true } } },
                },
            },
        });
    },

    findByEmail: (email: string) => {
        return prisma.user.findUnique({ where: { email } });
    },

    findByWhatsapp: (whatsapp: string) => {
        return prisma.user.findFirst({ where: { whatsapp } });
    },

    create: (data: Prisma.UserCreateInput) => {
        return prisma.user.create({
            data,
            select: userProfileSelect,
        });
    },

    updateById: <T extends Prisma.UserSelect>(id: number, data: Prisma.UserUpdateInput, select?: T) => {
        return prisma.user.update({
            where: { id },
            data,
            ...(select ? { select } : {}),
        });
    },

    updateByEmail: (email: string, data: Prisma.UserUpdateInput) => {
        return prisma.user.update({
            where: { email },
            data,
        });
    },

    updateRole: (id: number, role: Role) => {
        return prisma.user.update({
            where: { id },
            data: { role },
            select: { id: true, name: true, email: true, role: true },
        });
    },

    delete: (id: number) => {
        return prisma.user.delete({ where: { id } });
    },
};
