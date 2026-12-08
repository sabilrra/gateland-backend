// perkakas kecil buat ngerapiin format nomor wa (jadi 628...) sm nyensor nomor buat tampilan otp
export function normalizeWhatsapp(raw?: string | null): string | null {
    if (!raw) return null;
    const digits = raw.replace(/\D/g, '');
    if (digits.length < 9) return null;
    if (digits.startsWith('62')) return digits;
    if (digits.startsWith('0')) return `62${digits.slice(1)}`;
    if (digits.startsWith('8')) return `62${digits}`;
    return digits;
}

// sensor sebagian angka tengah nomor wa (contoh: +62812****7890)
export function maskWhatsapp(normalized: string): string {
    if (normalized.length <= 6) return normalized;
    const prefix = normalized.slice(0, 5);
    const suffix = normalized.slice(-4);
    return `+${prefix}${'*'.repeat(Math.max(2, normalized.length - 9))}${suffix}`;
}

