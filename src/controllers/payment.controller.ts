// ngurus tagihan warga, bikin qris, transfer manual, sampe acc pembayaran dr admin
import { Request, Response } from 'express';
import { UserModel } from '../models/user.model';
import { BillModel } from '../models/bill.model';
import { TransactionModel } from '../models/transaction.model';
import { AuditLogModel } from '../models/auditLog.model';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { simpanGambarUpload } from '../utils/simpan_upload';
import { io } from '../index';

// get /api/payments/my-bill
// mengambil tagihan aktif milik user yang login (user baru default rp 0 / none)
export const getMyBill = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;

        if (!userId) {
            res.json({
                status: 'success',
                data: {
                    id: null,
                    userId: null,
                    residentName: 'Warga',
                    unit: '-',
                    month: 'Periode Aktif',
                    amount: 0,
                    totalAmount: 0,
                    status: 'NONE',
                    dueDate: '-',
                    bills: [],
                    transactions: [],
                },
            });
            return;
        }

        const user = await UserModel.findByIdBasic(userId);

        const residentName = user?.name || req.user?.name || 'Warga';
        const residentUnit = user?.address || '-';

        // query tagihan strictly berdasarkan userid (tanpa auto-create rp 175.000)
        const userBills = await BillModel.findByUserIdWithLatestTx(userId);

        const unpaidBills = userBills.filter((b) => b.status === 'UNPAID');
        const paidBills = userBills.filter((b) => b.status === 'PAID');

        if (unpaidBills.length > 0) {
            const totalUnpaid = unpaidBills.reduce((sum, b) => sum + b.amount, 0);
            const primaryBill = unpaidBills[0]!;
            res.json({
                status: 'success',
                data: {
                    ...primaryBill,
                    residentName,
                    unit: primaryBill.unit || residentUnit,
                    amount: totalUnpaid,
                    totalAmount: totalUnpaid,
                    bills: userBills,
                },
            });
            return;
        }

        if (paidBills.length > 0) {
            const latestPaid = paidBills[0]!;
            res.json({
                status: 'success',
                data: {
                    ...latestPaid,
                    residentName,
                    unit: latestPaid.unit || residentUnit,
                    totalAmount: 0,
                    bills: userBills,
                },
            });
            return;
        }

        // user baru atau belum memiliki tagihan dari admin -> total tagihan rp 0
        res.json({
            status: 'success',
            data: {
                id: null,
                userId,
                residentName,
                unit: residentUnit,
                month: 'Periode Aktif',
                amount: 0,
                totalAmount: 0,
                status: 'NONE',
                dueDate: '-',
                bills: [],
                transactions: [],
            },
        });
    } catch (err: any) {
        res.status(500).json({
            status: 'error',
            message: err.message || 'Gagal mengambil tagihan.',
        });
    }
};

// post /api/payments/create-qris
// membuat transaksi qris baru (sandbox/demo engine)
export const createQrisTransaction = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
        const { billId, amount, residentName, unit } = req.body;
        const user = req.user?.id
            ? await UserModel.findByIdBasic(req.user.id)
            : null;

        const parsedAmount = amount !== undefined && amount !== null ? parseInt(String(amount), 10) : 0;
        const targetAmount = Number.isNaN(parsedAmount) ? 0 : parsedAmount;
        const name = residentName || user?.name || req.user?.name || 'Warga';
        const targetUnit = unit || user?.address || '-';

        // buat id transaksi unik ala qris sandbox midtrans/xendit
        const transactionId = `TRX-QRIS-${Date.now()}`;
        
        // dummy data qris standar (emvco payload simulation)
        const qrisData = `00020101021226600016ID.GATELAND.WWW01189360091100202608050215GATELANDPAY010303UME51440014ID.LINKAJA.WWW0215202608101750005204581253033605406${targetAmount}5802ID5913GATELAND RT046007BANDUNG62170713${transactionId}6304`;

        const transaction = await TransactionModel.create({
            id: transactionId,
            billId: billId ? parseInt(String(billId), 10) : null,
            userId: req.user?.id || null,
            residentName: name,
            unit: targetUnit,
            amount: targetAmount,
            paymentChannel: 'QRIS',
            status: 'PENDING',
            qrisData,
        });

        // beritahu admin lewat socket.io bahwa ada transaksi qris sedang dibuka
        io.emit('payment:created', {
            id: transaction.id,
            residentName: transaction.residentName,
            unit: transaction.unit,
            amount: transaction.amount,
            channel: 'QRIS',
            status: 'PENDING',
            createdAt: transaction.createdAt
        });

        res.json({
            status: 'success',
            message: 'Transaksi QRIS berhasil dibuat',
            data: {
                transactionId: transaction.id,
                amount: transaction.amount,
                residentName: transaction.residentName,
                unit: transaction.unit,
                qrisData: transaction.qrisData,
                status: transaction.status,
                createdAt: transaction.createdAt
            }
        });
    } catch (err: any) {
        res.status(500).json({
            status: 'error',
            message: err.message || 'Gagal membuat transaksi QRIS.'
        });
    }
};

// post /api/payments/simulate-pay
// simulasi pembayaran qris berhasil (demo simulator sandbox)
export const simulatePayQris = async (req: Request, res: Response): Promise<void> => {
    try {
        const { transactionId } = req.body;

        let transaction = null;

        if (transactionId) {
            transaction = await TransactionModel.findByIdWithBill(transactionId);
        } else {
            // ambil transaksi pending qris terbaru jika id tidak dikirim
            transaction = await TransactionModel.findLatestPendingQris();
        }

        if (!transaction) {
            // jika tidak ada transaksi pending, langsung buat transaksi simulasi lunas
            const newTrxId = `TRX-QRIS-${Date.now()}`;
            transaction = await TransactionModel.create(
                {
                    id: newTrxId,
                    residentName: 'Sabila Aulia',
                    unit: 'Unit 1',
                    amount: 175000,
                    paymentChannel: 'QRIS',
                    status: 'SETTLEMENT',
                    paidAt: new Date(),
                },
                true
            );
        } else {
            // update status transaksi menjadi settlement (paid)
            transaction = await TransactionModel.updateStatus(
                transaction.id,
                'SETTLEMENT',
                new Date(),
                true
            );

            // update tagihan terkait menjadi paid
            if (transaction.billId) {
                await BillModel.updateStatus(transaction.billId, 'PAID');
            } else if (transaction.userId) {
                // cari bill milik user ini yang masih unpaid
                const bill = await BillModel.findFirstUnpaidByUser(transaction.userId);
                if (bill) {
                    await BillModel.updateStatus(bill.id, 'PAID');
                }
            }
        }

        const payload = {
            id: transaction.id,
            residentName: transaction.residentName,
            unit: transaction.unit,
            postName: 'Iuran Kebersihan & Keamanan',
            amount: transaction.amount,
            channel: 'QRIS (Otomatis)',
            status: 'SETTLEMENT',
            submittedAgo: 'Baru saja',
            paidAt: transaction.paidAt || new Date(),
        };

        // pancarkan event real-time ke web admin dan mobile
        io.emit('payment:received', payload);
        io.emit('payment:settled', payload);

        res.json({
            status: 'success',
            message: 'Pembayaran QRIS berhasil dikonfirmasi (Settlement)',
            data: transaction
        });
    } catch (err: any) {
        res.status(500).json({
            status: 'error',
            message: err.message || 'Gagal memproses simulasi pembayaran.'
        });
    }
};

// get /api/payments/status/:id
// polling status transaksi oleh mobile app
export const checkPaymentStatus = async (req: Request, res: Response): Promise<void> => {
    try {
        const id = req.params['id'] as string;

        const transaction = await TransactionModel.findById(id);

        if (!transaction) {
            res.status(404).json({
                status: 'error',
                message: 'Transaksi tidak ditemukan'
            });
            return;
        }

        res.json({
            status: 'success',
            data: {
                id: transaction.id,
                status: transaction.status,
                isPaid: transaction.status === 'SETTLEMENT',
                paidAt: transaction.paidAt,
                amount: transaction.amount,
                residentName: transaction.residentName,
                unit: transaction.unit
            }
        });
    } catch (err: any) {
        res.status(500).json({
            status: 'error',
            message: err.message || 'Gagal memeriksa status pembayaran.'
        });
    }
};

// get /api/admin/payments
// mengambil daftar seluruh riwayat & status pembayaran untuk admin dashboard
export const getAdminPayments = async (req: Request, res: Response): Promise<void> => {
    try {
        const [transactions, bills] = await Promise.all([
            TransactionModel.findAll(50),
            BillModel.findAll(),
        ]);

        // hitung total terkumpul dari transaksi settlement
        const settled = transactions.filter((t) => t.status === 'SETTLEMENT');
        const totalCollected = settled.reduce((sum, t) => sum + t.amount, 0);
        const qrisCount = settled.filter((t) => t.paymentChannel.startsWith('QRIS')).length;

        const unpaidBills = bills.filter((b) => b.status === 'UNPAID');
        const paidBills = bills.filter((b) => b.status === 'PAID');
        const unpaidAmount = unpaidBills.reduce((sum, b) => sum + b.amount, 0);
        const totalBilledAmount = bills.reduce((sum, b) => sum + b.amount, 0);

        // map ke format pendingpayment / paymentverification yang dibutuhkan admin
        const formatted = transactions.map((t) => {
            const refDate = t.paidAt ? new Date(t.paidAt) : new Date(t.createdAt);
            const formattedDate = refDate.toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
            });
            const formattedTime = refDate.toLocaleTimeString('id-ID', {
                hour: '2-digit',
                minute: '2-digit',
            });
            const statusLabel =
                t.status === 'SETTLEMENT'
                    ? `Lunas • ${formattedDate}, ${formattedTime} WIB`
                    : t.status === 'FAILED'
                      ? `Ditolak • ${formattedDate}`
                      : `Menunggu Verifikasi • ${formattedDate}, ${formattedTime} WIB`;

            return {
                id: t.id,
                residentName: t.residentName,
                unit: t.unit,
                postName: 'Iuran Kebersihan & Keamanan',
                amount: t.amount,
                channel: t.paymentChannel === 'QRIS' ? 'QRIS (Otomatis)' : t.paymentChannel,
                status: t.status,
                submittedAgo: statusLabel,
                avatarTone: 'blue' as const,
                paidAt: t.paidAt,
            };
        });

        res.json({
            status: 'success',
            summary: {
                totalCollected,
                settledCount: settled.length,
                qrisCount,
                unpaidCount: unpaidBills.length,
                unpaidAmount,
                paidBillsCount: paidBills.length,
                totalBilledAmount,
                totalBillsCount: bills.length,
            },
            data: formatted,
        });
    } catch (err: any) {
        res.status(500).json({
            status: 'error',
            message: err.message || 'Gagal mengambil data pembayaran admin.',
        });
    }
};

// post /api/payments/bills
// membuat tagihan baru oleh admin
export const createBill = async (req: Request, res: Response): Promise<void> => {
    try {
        const { residentName, unit, month, amount, dueDate, userId, sasaran, description } = req.body;
        const parsedAmount = amount ? parseInt(amount.toString(), 10) : 175000;
        const billMonth = month || 'November 2026';
        const billDueDate = dueDate || 'Sesuai batas waktu';
        const billDescription =
            typeof description === 'string' && description.trim().length > 0 ? description.trim() : null;

        if (userId) {
            const targetUserId = parseInt(userId.toString(), 10);
            const targetUser = await UserModel.findByIdBasic(targetUserId);

            const bill = await BillModel.create({
                residentName: residentName || targetUser?.name || 'Warga GateLand',
                unit: unit || targetUser?.address || 'GateLand',
                month: billMonth,
                description: billDescription,
                amount: parsedAmount,
                dueDate: billDueDate,
                status: 'UNPAID',
                userId: targetUserId,
            });

            try {
                io.emit('bill:created', bill);
            } catch {
                // abaikan error socket
            }

            res.status(201).json({
                status: 'success',
                message: 'Tagihan baru berhasil dibuat.',
                data: bill,
            });
            return;
        }

        // tagihan massal dari admin untuk warga terdaftar saat ini
        const residentUsers = await UserModel.findResidents();

        let targetUsers = residentUsers;
        if (sasaran === 'blok' || (residentName === 'Warga Blok Terpilih' && unit)) {
            let blocks: string[] = [];
            try {
                const parsed = typeof unit === 'string' && unit.startsWith('[') ? JSON.parse(unit) : null;
                if (Array.isArray(parsed)) {
                    blocks = parsed.map((b) => String(b).trim().toLowerCase()).filter(Boolean);
                }
            } catch {
                blocks = String(unit).split(',').map((b) => b.trim().toLowerCase()).filter(Boolean);
            }
            if (blocks.length > 0) {
                const matched = residentUsers.filter((u) => {
                    const addr = (u.address || '').toLowerCase();
                    return blocks.some((b) => addr.includes(`blok ${b}`) || addr.includes(b));
                });
                if (matched.length > 0) {
                    targetUsers = matched;
                }
            }
        }

        if (targetUsers.length > 0) {
            const createdBills = await BillModel.createManyInTransaction(
                targetUsers.map((u) => ({
                    userId: u.id,
                    residentName: u.name,
                    unit: u.address || (unit && !String(unit).startsWith('[') ? String(unit) : 'GateLand'),
                    month: billMonth,
                    description: billDescription,
                    amount: parsedAmount,
                    dueDate: billDueDate,
                    status: 'UNPAID' as const,
                }))
            );

            try {
                createdBills.forEach((b) => io.emit('bill:created', b));
            } catch {
                // abaikan error socket
            }

            res.status(201).json({
                status: 'success',
                message: `Tagihan baru berhasil dibuat untuk ${createdBills.length} warga.`,
                data: createdBills,
            });
            return;
        }

        const bill = await BillModel.create({
            residentName: residentName || 'Warga GateLand',
            unit: unit || 'GateLand',
            month: billMonth,
            description: billDescription,
            amount: parsedAmount,
            dueDate: billDueDate,
            status: 'UNPAID',
            userId: null,
        });

        try {
            io.emit('bill:created', bill);
        } catch {
            // abaikan error socket
        }

        res.status(201).json({
            status: 'success',
            message: 'Tagihan baru berhasil dibuat.',
            data: bill,
        });
    } catch (err: any) {
        res.status(500).json({
            status: 'error',
            message: err.message || 'Gagal membuat tagihan.',
        });
    }
};

// get /api/payments/bills
// mengambil semua daftar tagihan
export const getBills = async (req: Request, res: Response): Promise<void> => {
    try {
        const bills = await BillModel.findAllWithTransactions();
        res.json({
            status: 'success',
            data: bills
        });
    } catch (err: any) {
        res.status(500).json({
            status: 'error',
            message: err.message || 'Gagal mengambil tagihan.'
        });
    }
};

// post /api/payments/verify/:id
// verifikasi / persetujuan pembayaran oleh admin (setujui / tolak)
export const verifyPayment = async (req: Request, res: Response): Promise<void> => {
    try {
        const id = req.params['id'] as string;
        const { decision } = req.body; // 'approved' | 'rejected'
        const status = decision === 'approved' ? 'SETTLEMENT' : 'FAILED';

        const transaction = await TransactionModel.findById(id);

        if (!transaction) {
            res.status(404).json({
                status: 'error',
                message: 'Transaksi tidak ditemukan.'
            });
            return;
        }

        const updated = await TransactionModel.updateStatus(
            id,
            status,
            decision === 'approved' ? new Date() : null
        );

        if (transaction.billId && decision === 'approved') {
            await BillModel.updateStatus(transaction.billId, 'PAID');
        }

        await AuditLogModel.recordSafe({
            actorRole: 'ADMIN',
            action: decision === 'approved' ? 'APPROVE_PAYMENT' : 'REJECT_PAYMENT',
            entity: 'Transaction',
            entityId: id,
            details: `Verifikasi pembayaran ${transaction.residentName} sebesar Rp ${transaction.amount}`,
        });

        try {
            io.emit('payment:verified', {
                id,
                status,
                residentName: transaction.residentName,
                billId: transaction.billId
            });
        } catch {
            // abaikan error socket
        }

        res.json({
            status: 'success',
            message: `Pembayaran berhasil ${decision === 'approved' ? 'disetujui' : 'ditolak'}.`,
            data: updated
        });
    } catch (err: any) {
        res.status(500).json({
            status: 'error',
            message: err.message || 'Gagal memverifikasi pembayaran.'
        });
    }
};

// get /api/payments/my-history
// mengambil riwayat transaksi pembayaran milik user / warga
export const getMyPaymentHistory = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            res.json({ status: 'success', data: [] });
            return;
        }

        const transactions = await TransactionModel.findByUserId(userId);

        res.json({
            status: 'success',
            data: transactions
        });
    } catch (err: any) {
        res.status(500).json({
            status: 'error',
            message: err.message || 'Gagal mengambil riwayat transaksi.'
        });
    }
};

// post /api/payments/manual-transfer
// submit bukti konfirmasi transfer manual bank dari mobile warga
export const submitManualTransfer = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
        const { billId, amount, residentName, unit, bankName, senderAccount, notes, proofUrl } = req.body;
        const user = req.user?.id
            ? await UserModel.findByIdBasic(req.user.id)
            : null;

        const parsedAmount = amount !== undefined && amount !== null ? parseInt(String(amount), 10) : 0;
        const targetAmount = Number.isNaN(parsedAmount) ? 0 : parsedAmount;
        const name = residentName || user?.name || req.user?.name || 'Warga';
        const targetUnit = unit || user?.address || '-';
        const channelName = bankName ? `${bankName} Transfer` : 'BCA Transfer';

        const transactionId = `TRX-TF-${Date.now()}`;

        // cari bill aktif milik user ini
        const activeBill = billId
            ? await BillModel.findById(parseInt(String(billId), 10))
            : req.user?.id
              ? await BillModel.findFirstUnpaidByUser(req.user.id)
              : null;

        const savedProofUrl = simpanGambarUpload(proofUrl, 'proofs', `bukti_${transactionId}`);

        const transaction = await TransactionModel.create({
            id: transactionId,
            billId: activeBill?.id || null,
            userId: req.user?.id || null,
            residentName: name,
            unit: targetUnit,
            amount: targetAmount,
            paymentChannel: channelName,
            status: 'PENDING',
            qrisData: notes || senderAccount || 'Konfirmasi Transfer Manual Warga',
            proofUrl: savedProofUrl,
        });

        // broadcast real-time ke admin website
        try {
            io.emit('payment:created', {
                id: transaction.id,
                residentName: transaction.residentName,
                unit: transaction.unit,
                amount: transaction.amount,
                channel: transaction.paymentChannel,
                status: 'PENDING',
                createdAt: transaction.createdAt
            });
        } catch {
            // abaikan error socket
        }

        res.status(201).json({
            status: 'success',
            message: 'Konfirmasi transfer berhasil dikirim. Menunggu verifikasi pengurus.',
            data: transaction
        });
    } catch (err: any) {
        res.status(500).json({
            status: 'error',
            message: err.message || 'Gagal mengirim konfirmasi transfer.'
        });
    }
};


