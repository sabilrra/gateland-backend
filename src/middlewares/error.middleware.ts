// penangkap eror dadakan biar server ga langsung crash + balesan 404 kalo url salah ketik
import { Request, Response, NextFunction } from 'express';

// middleware penanganan error global
export const errorHandler = (
    err: Error,
    req: Request,
    res: Response,
    _next: NextFunction
): void => {
    console.error(`[ERROR] ${err.message}`);
    res.status(500).json({
        status: 'error',
        message: 'Terjadi kesalahan pada server.',
    });
};

// middleware untuk menangani route yang tidak ditemukan
export const notFoundHandler = (req: Request, res: Response): void => {
    res.status(404).json({
        status: 'error',
        message: `Route ${req.method} ${req.originalUrl} tidak ditemukan.`,
    });
};
