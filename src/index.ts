// file utama buat nyalain server express, socket.io, cors, sm gabungin semua rute api
import express from 'express';
import path from 'path';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import config from './config';

// routes
import gitaRoutes from './routes/gita.routes';
import authRoutes from './routes/auth.routes';
import gateRoutes from './routes/gate.routes';
import userRoutes from './routes/user.routes';
import accessLogRoutes from './routes/accessLog.routes';
import statsRoutes from './routes/stats.routes';
import announcementRoutes from './routes/announcement.routes';
import paymentRoutes from './routes/payment.routes';
import otpRoutes from './routes/otp.routes';

// middlewares
import { errorHandler, notFoundHandler } from './middlewares/error.middleware';

const app = express();
const httpServer = createServer(app);

// socket.io untuk real-time status gerbang
export const io = new Server(httpServer, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST'],
    },
});

io.on('connection', (socket) => {
    console.log(`[Socket.IO] Client terhubung: ${socket.id}`);

    socket.on('disconnect', () => {
        console.log(`[Socket.IO] Client terputus: ${socket.id}`);
    });
});

// middleware cors
app.use(cors({
    origin: (origin, callback) => {
        // izinkan semua origin (localhost, ip eksternal, mobile app, postman)
        callback(null, true);
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
}));

// body parser
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));

// buka akses folder uploads biar foto profil & bukti bayar bisa dibuka lewat browser
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// routing api
app.use('/', gitaRoutes);                          // Health check
app.use('/api/auth', authRoutes);                  // Login, Register, Me
app.use('/api/gates', gateRoutes);                 // Gate CRUD + Aksi
app.use('/api/users', userRoutes);                 // User management (Admin)
app.use('/api/access-logs', accessLogRoutes);      // Log akses
app.use('/api/stats', statsRoutes);                // Statistik dashboard
app.use('/api/announcements', announcementRoutes);  // Pengumuman klaster
app.use('/api/payments', paymentRoutes);            // Pembayaran QRIS & Tagihan
app.use('/api/otp', otpRoutes);                    // OTP untuk lupa kata sandi

// error handling
app.use(notFoundHandler);
app.use(errorHandler);

// jalankan server
httpServer.listen(config.port, '0.0.0.0', () => {
    console.log(`\n🚀 Server GateLand berjalan di http://localhost:${config.port}`);
    console.log(`📡 Socket.IO siap untuk real-time connection`);
    console.log(`\n📋 API Endpoints:`);
    console.log(`   GET  /                         — Health check`);
    console.log(`   GET  /api/status               — Status API`);
    console.log(`   POST /api/auth/register        — Register`);
    console.log(`   POST /api/auth/login           — Login (Mobile: USER & GUARD)`);
    console.log(`   POST /api/auth/admin/login     — Login (Website Admin: ADMIN)`);
    console.log(`   GET  /api/auth/me              — Profil user`);
    console.log(`   GET  /api/gates                — Semua gate`);
    console.log(`   POST /api/gates/:id/action     — Aksi gerbang`);
    console.log(`   GET  /api/access-logs          — Log akses`);
    console.log(`   GET  /api/stats                — Statistik\n`);
});
