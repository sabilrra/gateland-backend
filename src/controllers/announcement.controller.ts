// crud pengumuman warga, sekalian broadcast ke mobile pas ada pengumuman baru
import { Request, Response } from 'express';
import { AnnouncementModel } from '../models/announcement.model';
import { UserModel } from '../models/user.model';
import { AuditLogModel } from '../models/auditLog.model';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { io } from '../index';

// get /api/announcements — ambil semua riwayat pengumuman
export const getAnnouncements = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
        const announcements = await AnnouncementModel.findAll();

        res.json({
            status: 'success',
            data: announcements,
        });
    } catch (err: any) {
        res.status(500).json({
            status: 'error',
            message: err.message || 'Gagal mengambil data pengumuman.',
        });
    }
};

// post /api/announcements — buat pengumuman baru
export const createAnnouncement = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
        const { judul, title, kategori, category, urgensi, urgency, isi, content, lokasi, location, tanggal, eventDate, jam, eventTime, target_warga, targetWarga, authorName } = req.body;

        const announcementTitle = title || judul;
        const announcementCategory = category || kategori;
        const announcementUrgency = urgency || urgensi || 'biasa';
        const announcementContent = content || isi;
        const announcementLocation = location || lokasi || null;
        const announcementEventDate = eventDate || tanggal || null;
        const announcementEventTime = eventTime || jam || null;
        const announcementTarget = targetWarga || target_warga || 'Seluruh Warga RT 04';

        if (!announcementTitle || !announcementCategory || !announcementContent) {
            res.status(400).json({
                status: 'error',
                message: 'Judul, kategori, dan isi pengumuman wajib diisi.',
            });
            return;
        }

        // tentukan nama author
        let resolvedAuthor = authorName || 'Admin';
        if (req.user?.id) {
            const user = await UserModel.findByIdBasic(req.user.id);
            if (user?.name) {
                resolvedAuthor = user.name;
            }
        }

        const newAnnouncement = await AnnouncementModel.create({
            title: announcementTitle,
            category: announcementCategory,
            urgency: announcementUrgency,
            content: announcementContent,
            location: announcementLocation,
            eventDate: announcementEventDate,
            eventTime: announcementEventTime,
            targetWarga: announcementTarget,
            authorName: resolvedAuthor,
        });

        // broadcast real-time utk menghubungkan pengumuman ke semua user
        try {
            io.emit('announcement:created', newAnnouncement);
        } catch {
            // abaikan jika socket error
        }

        await AuditLogModel.recordSafe({
            actorId: req.user?.id ?? null,
            actorRole: req.user?.role ?? 'ADMIN',
            action: 'CREATE_ANNOUNCEMENT',
            entity: 'Announcement',
            entityId: String(newAnnouncement.id),
            details: `Buat pengumuman: ${newAnnouncement.title}`,
        });

        res.status(201).json({
            status: 'success',
            message: 'Pengumuman berhasil diterbitkan.',
            data: newAnnouncement,
        });
    } catch (err: any) {
        res.status(500).json({
            status: 'error',
            message: err.message || 'Gagal menerbitkan pengumuman.',
        });
    }
};

// delete /api/announcements/:id — hapus pengumuman
export const deleteAnnouncement = async (req: Request, res: Response): Promise<void> => {
    try {
        const id = parseInt(req.params['id'] as string, 10);
        if (isNaN(id)) {
            res.status(400).json({ status: 'error', message: 'ID pengumuman tidak valid.' });
            return;
        }

        await AnnouncementModel.delete(id);

        res.json({
            status: 'success',
            message: 'Pengumuman berhasil dihapus.',
        });
    } catch (err: any) {
        res.status(500).json({
            status: 'error',
            message: err.message || 'Gagal menghapus pengumuman.',
        });
    }
};

// put /api/announcements/:id — edit pengumuman
export const updateAnnouncement = async (req: Request, res: Response): Promise<void> => {
    try {
        const id = parseInt(req.params['id'] as string, 10);
        if (isNaN(id)) {
            res.status(400).json({ status: 'error', message: 'ID pengumuman tidak valid.' });
            return;
        }

        const { title, judul, category, kategori, urgency, urgensi, content, isi, location, lokasi, eventDate, tanggal, eventTime, jam, targetWarga, target_warga } = req.body;

        const updated = await AnnouncementModel.update(id, {
            ...(title || judul ? { title: title || judul } : {}),
            ...(category || kategori ? { category: category || kategori } : {}),
            ...(urgency || urgensi ? { urgency: urgency || urgensi } : {}),
            ...(content || isi ? { content: content || isi } : {}),
            ...(location !== undefined || lokasi !== undefined ? { location: location ?? lokasi } : {}),
            ...(eventDate !== undefined || tanggal !== undefined ? { eventDate: eventDate ?? tanggal } : {}),
            ...(eventTime !== undefined || jam !== undefined ? { eventTime: eventTime ?? jam } : {}),
            ...(targetWarga !== undefined || target_warga !== undefined ? { targetWarga: targetWarga ?? target_warga } : {}),
        });

        res.json({
            status: 'success',
            message: 'Pengumuman berhasil diperbarui.',
            data: updated,
        });
    } catch (err: any) {
        res.status(500).json({
            status: 'error',
            message: err.message || 'Gagal memperbarui pengumuman.',
        });
    }
};


