import { Router } from 'express';
import { sendOtp, verifyOtp } from '../controllers/otp.controller';

const router = Router();

// post /api/otp/send    — kirim kode otp ke email terdaftar
router.post('/send', sendOtp);

// post /api/otp/verify  — verifikasi otp dan reset kata sandi
router.post('/verify', verifyOtp);

export default router;

