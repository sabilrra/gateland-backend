// satpam pengecek token jwt sebelum user dibolehin masuk ke endpoint tertentu
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import config from '../config';

// extend request type agar bisa menyimpan data user
export interface AuthenticatedRequest extends Request {
    user?: {
        id: number;
        email: string;
        role: string;
        name?: string;
    };
}

// verifikasi jwt token
export const authMiddleware = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
): void => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({
            status: 'error',
            message: 'Akses ditolak. Token tidak ditemukan.',
        });
        return;
    }

    const token = authHeader.split(' ')[1];

    if (!token) {
        res.status(401).json({
            status: 'error',
            message: 'Akses ditolak. Token tidak valid.',
        });
        return;
    }

    try {
        const decoded = jwt.verify(token, config.jwtSecret as string) as unknown as {
            id: number;
            email: string;
            role: string;
        };
        req.user = decoded;
        next();
    } catch {
        res.status(401).json({
            status: 'error',
            message: 'Token tidak valid atau sudah expired.',
        });
    }
};

// optional auth — coba decode token jika ada, tetapi tidak memblokir jika tidak ada
export const optionalAuthMiddleware = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
): void => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.split(' ')[1];
        if (token) {
            try {
                const decoded = jwt.verify(token, config.jwtSecret as string) as unknown as {
                    id: number;
                    email: string;
                    role: string;
                    name?: string;
                };
                req.user = decoded;
            } catch {
                // ignore error, proceed without req.user
            }
        }
    }
    next();
};

// role guard — hanya izinkan role tertentu
export const roleGuard = (...roles: string[]) => {
    return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
        if (!req.user) {
            res.status(401).json({
                status: 'error',
                message: 'Tidak terautentikasi.',
            });
            return;
        }

        if (!roles.includes(req.user.role)) {
            res.status(403).json({
                status: 'error',
                message: `Akses ditolak. Hanya ${roles.join(', ')} yang diizinkan.`,
            });
            return;
        }

        next();
    };
};
