// buat nyimpen gambar kiriman warga (foto profil / bukti transfer) ke folder fisik uploads/
import fs from 'fs';
import path from 'path';

export function simpanGambarUpload(
    rawInput: unknown,
    subFolder: 'profiles' | 'proofs',
    prefix: string
): string | null {
    if (typeof rawInput !== 'string') return null;
    const trimmed = rawInput.trim();
    if (!trimmed) return null;

    // kalo bukan gambar base64 (misal udah berupa link url / path biasa), biarin apa adanya
    const match = trimmed.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i);
    if (!match) {
        return trimmed;
    }

    const ext = match[1]!.toLowerCase() === 'jpeg' ? 'jpg' : match[1]!.toLowerCase();
    const base64Body = match[2]!;
    const buffer = Buffer.from(base64Body, 'base64');

    const targetDir = path.join(process.cwd(), 'uploads', subFolder);
    if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
    }

    const fileName = `${prefix}_${Date.now()}.${ext}`;
    const filePath = path.join(targetDir, fileName);
    fs.writeFileSync(filePath, buffer);

    return `/uploads/${subFolder}/${fileName}`;
}
