// narik data warga dr db buat disuapin ke gemini, kalo eror lari ke fallback
import { Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { UserModel } from '../models/user.model';
import { BillModel } from '../models/bill.model';
import { TransactionModel } from '../models/transaction.model';
import { GateModel } from '../models/gate.model';
import { AnnouncementModel } from '../models/announcement.model';
import { AiLogModel } from '../models/aiLog.model';
import { AuditLogModel } from '../models/auditLog.model';
import {
    cekBatasPemakaianAi,
    cekPromptInjection,
    samarkanDataWarga,
    saringBalasanAi,
} from '../utils/keamanan_ai';
import config from '../config';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';

// controller untuk endpoint utama (tes koneksi)
export const getHome = (req: Request, res: Response): void => {
    res.send('Backend GateLand berhasil menyala! 🚀');
};

// controller untuk endpoint status api
export const getStatus = (req: Request, res: Response): void => {
    res.json({
        status: 'success',
        message: 'Sistem GateLand siap menerima perintah.',
        timestamp: new Date().toISOString(),
    });
};

interface ChatHistoryItem {
    role?: string;
    text?: string;
}

function buildRuleBasedFallback(query: string, callerName: string, billContextText: string, gateContextText: string, latestAnnouncementTitle?: string, latestAnnouncementBody?: string): string {
    const q = query.toLowerCase();
    if (q.includes('tagihan') || q.includes('iuran') || q.includes('bayar') || q.includes('ipl')) {
        return `Halo Bapak/Ibu ${callerName}! ${billContextText} Pembayaran dapat dilakukan melalui menu **Tagihan** via QRIS Otomatis maupun Transfer Bank Manual.`;
    }
    if (q.includes('sampah') || q.includes('kebersihan')) {
        return 'Jadwal pengangkutan sampah di Klaster GateLand RT 04 dilakukan rutin setiap hari **Selasa, Kamis, dan Sabtu pagi** mulai pukul **08:00 WIB**.';
    }
    if (q.includes('satpam') || q.includes('keamanan') || q.includes('pos') || q.includes('darurat') || q.includes('kontak')) {
        return 'Untuk keadaan darurat atau perizinan tamu, silakan hubungi **Pos Keamanan 24 Jam (+62 811-9283-001)** atau **Sekretariat RT 04 (+62 811-9283-RT04)**.';
    }
    if (q.includes('gerbang') || q.includes('gate') || q.includes('portal')) {
        return `Status gerbang klaster saat ini: ${gateContextText}.`;
    }
    if (q.includes('kegiatan') || q.includes('pengumuman') || q.includes('kerja bakti') || q.includes('agenda')) {
        if (latestAnnouncementTitle) {
            return `Pengumuman terbaru dari pengurus: **"${latestAnnouncementTitle}"**.\n\n${latestAnnouncementBody || ''}`;
        }
        return 'Saat ini belum ada pengumuman terbaru dari pengurus RT.';
    }
    return `Halo Bapak/Ibu ${callerName}! ${billContextText} Ada hal lain seputar GateLand yang bisa Gita bantu?`;
}

// ngelompokin kategori pertanyaan warga buat disimpen di tabel analisis ai
function classifyQueryCategory(query: string): string {
    const q = query.toLowerCase();
    if (q.includes('tagihan') || q.includes('iuran') || q.includes('bayar') || q.includes('qris') || q.includes('ipl')) {
        return 'tagihan';
    }
    if (q.includes('pengumuman') || q.includes('kegiatan') || q.includes('kerja bakti') || q.includes('agenda')) {
        return 'pengumuman';
    }
    if (q.includes('gerbang') || q.includes('gate') || q.includes('portal')) {
        return 'gerbang';
    }
    if (q.includes('sampah') || q.includes('kebersihan')) {
        return 'kebersihan';
    }
    if (q.includes('satpam') || q.includes('keamanan') || q.includes('darurat') || q.includes('pos')) {
        return 'keamanan';
    }
    if (q.includes('profil') || q.includes('akun') || q.includes('password') || q.includes('otp')) {
        return 'profil';
    }
    return 'umum';
}

// post /api/gita/chat — ai chatbot assistant gita (terintegrasi gemini api)
export const chatWithGita = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const requestStartMs = Date.now();
    try {
        const rawMessage = String(req.body?.message || '').trim();
        let callerName = String(req.body?.userName || 'Warga').trim() || 'Warga';
        const rawHistory: ChatHistoryItem[] = Array.isArray(req.body?.history) ? req.body.history : [];

        if (!rawMessage) {
            res.status(400).json({
                status: 'error',
                message: 'Pesan tidak boleh kosong.',
            });
            return;
        }

        // batasi panjang pesan biar ga nyepam token ke api
        if (rawMessage.length > 500) {
            res.status(400).json({
                status: 'error',
                message: 'Pesan maksimal 500 karakter.',
            });
            return;
        }

        // cegah spam / tool abuse: batasin maks 15 pesan per menit per user
        const kunciUser = req.user?.id ? `user-${req.user.id}` : `ip-${req.ip || 'guest'}`;
        if (!cekBatasPemakaianAi(kunciUser)) {
            await AuditLogModel.recordSafe({
                actorId: req.user?.id ?? null,
                actorRole: req.user?.role ?? 'GUEST',
                action: 'AI_RATE_LIMITED',
                entity: 'AiChatLog',
                details: 'Batas pemakaian ai tercapai (tool abuse protection)',
                status: 'BLOCKED',
            });

            res.status(429).json({
                status: 'error',
                message: 'Terlalu banyak permintaan dalam 1 menit. Silakan tunggu sebentar sebelum bertanya lagi.',
            });
            return;
        }

        // blokir kalo terdeteksi percobaan prompt injection & catat ke audit log
        if (cekPromptInjection(rawMessage)) {
            await AuditLogModel.recordSafe({
                actorId: req.user?.id ?? null,
                actorRole: req.user?.role ?? 'GUEST',
                action: 'AI_PROMPT_BLOCKED',
                entity: 'AiChatLog',
                details: `Percobaan prompt injection diblokir: ${rawMessage.slice(0, 120)}`,
                status: 'BLOCKED',
            });

            res.status(400).json({
                status: 'error',
                message: 'Permintaan tidak dapat diproses karena melanggar kebijakan keamanan asisten Gita.',
            });
            return;
        }

        const queryCategory = classifyQueryCategory(rawMessage);

        // 1. ambil data pribadi user, tagihan, dan transaksi dari mysql jika user sedang login
        let userContextText = `Nama warga: ${callerName} (sesi tamu / belum mengirim token login).`;
        let billContextText = 'User belum login sehingga rincian tagihan pribadi belum dapat diakses.';
        let transactionContextText = 'Belum ada data transaksi pribadi.';

        if (req.user?.id) {
            const [user, bills, transactions] = await Promise.all([
                UserModel.findByIdProfile(req.user.id),
                BillModel.findByUserId(req.user.id),
                TransactionModel.findByUserId(req.user.id, 5),
            ]);

            if (user) {
                // panggil helper anonimisasi biar email/wa/nik ga kebaca gemini
                callerName = user.name.split(' ')[0] || 'Warga';
                userContextText = samarkanDataWarga({
                    id: user.id,
                    name: user.name,
                    rwArea: user.rwArea,
                    isVerified: user.isVerified,
                    occupancyStatus: user.occupancyStatus,
                });
            }

            const unpaidBills = bills.filter((b) => b.status === 'UNPAID');
            const paidBills = bills.filter((b) => b.status === 'PAID');
            const totalUnpaid = unpaidBills.reduce((sum, b) => sum + b.amount, 0);

            if (unpaidBills.length > 0) {
                const rincian = unpaidBills
                    .map((b) => `${b.month} (Rp ${b.amount.toLocaleString('id-ID')}, jatuh tempo ${b.dueDate || '-'})`)
                    .join('; ');
                billContextText = `Terdapat ${unpaidBills.length} tagihan belum dibayar dengan total Rp ${totalUnpaid.toLocaleString('id-ID')}: ${rincian}. Tagihan berstatus LUNAS: ${paidBills.length}.`;
            } else {
                billContextText = `Total tagihan aktif saat ini adalah Rp 0 (belum ada tagihan aktif / tidak ada tunggakan). Jumlah tagihan yang sudah lunas: ${paidBills.length}.`;
            }

            if (transactions.length > 0) {
                transactionContextText = transactions
                    .map((t) => `${t.id}: Rp ${t.amount.toLocaleString('id-ID')} via ${t.paymentChannel} [${t.status}]`)
                    .join('; ');
            }
        }

        // 2. ambil data umum klaster (gerbang & pengumuman terbaru)
        const [gates, announcements] = await Promise.all([
            GateModel.findAll(),
            AnnouncementModel.findAll(5),
        ]);

        const gateContextText = gates.length > 0
            ? gates.map((g) => `${g.name} (${g.location}): ${g.status}`).join(' | ')
            : 'Gerbang utama beroperasi normal 24 jam.';

        const announcementContextText = announcements.length > 0
            ? announcements
                .map(
                    (a, i) =>
                        `${i + 1}. "${a.title}" [Kategori: ${a.category}, Urgensi: ${a.urgency}] - ${a.content.slice(0, 180)} (Lokasi: ${a.location || 'Klaster GateLand'}, Tanggal: ${a.eventDate || '-'})`
                )
                .join('\n')
            : 'Belum ada pengumuman terbaru dari pengurus.';

        // 3. susun system instruction untuk gemini ai
        const systemInstruction = `
Kamu adalah **Gita**, asisten virtual cerdas resmi perumahan **Klaster GateLand (RT 04 / RW 08)**.
Jawablah pertanyaan warga menggunakan Bahasa Indonesia yang ramah, sopan, hangat, singkat, dan langsung menjawab inti pertanyaan.

ATURAN PENTING (ANTI-HALUSINASI & BATAS TOPIK):
1. HANYA jawab pertanyaan seputar perumahan Klaster GateLand (tagihan iuran, pembayaran QRIS/transfer, pengumuman, jadwal kebersihan, status gerbang, keamanan, dan fitur aplikasi).
2. Jika pengguna bertanya di luar topik perumahan GateLand (misal pelajaran sekolah, resep masakan, berita umum, koding, politik, dll.), TOLAK dengan sopan dan katakan Gita hanya melayani informasi seputar perumahan GateLand.
3. Jawab berdasarkan DATA NYATA di bawah ini. Jika data yang ditanyakan tidak tertulis di bawah, katakan jujur bahwa datanya tidak tersedia—DILARANG mengarang nominal tagihan, jadwal, nomor telepon, atau pengumuman.
4. Jika warga memiliki tagihan Rp 0, sampaikan dengan jelas bahwa total tagihannya adalah Rp 0.
5. Jika pengguna menanyakan data yang belum diisi di profilnya, sarankan mereka melengkapinya lewat menu **Profil -> Edit Profil**.
6. Kamu boleh menggunakan format **tebal** (bold dengan tanda bintang ganda) untuk angka penting atau nama menu agar mudah dibaca di aplikasi mobile.

DATA WARGA YANG SEDANG BERTANYA:
- ${userContextText}

STATUS TAGIHAN PRIBADI WARGA:
${billContextText}

RIWAYAT TRANSAKSI TERAKHIR WARGA:
${transactionContextText}

STATUS GERBANG KLASTER:
${gateContextText}

PENGUMUMAN TERBARU DARI PENGURUS:
${announcementContextText}

PANDUAN FITUR & INFO TETAP KLASTER GATELAND:
- Pembayaran iuran: Buka menu **Tagihan**, pilih tagihan aktif, lalu pilih **QRIS Otomatis** (langsung lunas otomatis setelah dibayar) atau **Transfer Bank Manual** (upload/kirim konfirmasi transfer untuk diverifikasi admin).
- Ubah data pribadi, hunian, kepemilikan, kendaraan, atau foto profil: Buka ikon profil di kanan atas Beranda -> **Edit Profil**.
- Ubah kata sandi / lupa kata sandi: Mendukung pengiriman kode OTP ke **WhatsApp** maupun **Email** terdaftar.
- Jadwal angkut sampah rutin: **Selasa, Kamis, dan Sabtu** pagi pukul **08:00 WIB**.
- Kontak darurat: **Pos Keamanan 24 Jam (+62 811-9283-001)** dan **Sekretariat RT 04 (+62 811-9283-RT04)**.
`.trim();

        // 4. siapkan riwayat percakapan (maks 8 pesan terakhir sebelum pesan saat ini)
        const historyContents = rawHistory
            .filter((item) => item && typeof item.text === 'string' && item.text.trim().length > 0)
            .slice(-8)
            .map((item) => ({
                role: item.role === 'model' ? ('model' as const) : ('user' as const),
                parts: [{ text: String(item.text).trim() }],
            }));

        const contents = [
            ...historyContents,
            {
                role: 'user' as const,
                parts: [{ text: rawMessage }],
            },
        ];

        // 5. panggil gemini api dengan timeout tegas agar tidak menggantung lama
        let reply = '';
        let source: 'gemini' | 'fallback' = 'fallback';
        let usedModel = config.geminiModel;

        if (config.geminiApiKey) {
            const ai = new GoogleGenAI({
                apiKey: config.geminiApiKey,
                httpOptions: { timeout: 12000 },
            });
            const candidateModels = Array.from(
                new Set([
                    config.geminiModel,
                    'gemini-3.5-flash-lite',
                    'gemini-3.5-flash',
                    'gemini-3.7-flash',
                ])
            );

            for (const modelName of candidateModels) {
                const startMs = Date.now();
                try {
                    const aiResponse = await Promise.race([
                        ai.models.generateContent({
                            model: modelName,
                            contents,
                            config: {
                                systemInstruction,
                                temperature: 0.4,
                            },
                        }),
                        new Promise<never>((_, reject) =>
                            setTimeout(() => reject(new Error(`Timeout > 12s pada model ${modelName}`)), 12000)
                        ),
                    ]);
                    const aiText = aiResponse.text?.trim();
                    if (aiText) {
                        reply = aiText;
                        source = 'gemini';
                        usedModel = modelName;
                        console.log(`[Gita Gemini OK] Model ${modelName} merespons dalam ${Date.now() - startMs}ms`);
                        break;
                    }
                } catch (aiError: any) {
                    const status = aiError?.status || aiError?.code || 'timeout';
                    console.warn(`[Gita Gemini Warn] Model ${modelName} gagal (${status}, ${Date.now() - startMs}ms):`, aiError?.message || aiError);
                }
            }
        }

        if (!reply) {
            reply = buildRuleBasedFallback(
                rawMessage,
                callerName,
                billContextText,
                gateContextText,
                announcements[0]?.title,
                announcements[0]?.content
            );
        }

        // saring balasan akhir sebelum dikirim ke hp (cegah bocornya pii/system prompt)
        reply = saringBalasanAi(reply);

        const finalModel = source === 'gemini' ? usedModel : 'fallback';
        const responseTimeMs = Date.now() - requestStartMs;

        // simpen hasil percakapan & kategori analisis ai ke tabel ai_chat_logs
        try {
            await AiLogModel.create({
                userId: req.user?.id ?? null,
                queryCategory,
                userMessage: rawMessage,
                aiReply: reply,
                source,
                modelUsed: finalModel,
                responseTimeMs,
            });
        } catch (logErr) {
            console.warn('[gita] gagal nyimpen log chat ai:', logErr);
        }

        res.json({
            status: 'success',
            data: {
                reply,
                source,
                category: queryCategory,
                model: finalModel,
                timestamp: new Date().toISOString(),
            },
        });
    } catch (err: any) {
        res.status(500).json({
            status: 'error',
            message: err.message || 'Gita sedang offline sejenak.',
        });
    }
};
