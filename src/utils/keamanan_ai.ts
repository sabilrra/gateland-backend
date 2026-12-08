// keamanan chatbot ai gita (prompt injection, tool abuse, anonimisasi data, & anti halusinasi)

// nyimpen hitungan chat per user buat cegah spam / tool abuse (maks 15 chat per menit)
const catatanPemakaianAi = new Map<string, { jumlah: number; resetPada: number }>();

// mitigasi tool abuse: batasin biar satu user ga nembak api gemini terus
export function cekBatasPemakaianAi(kunciUser: string): boolean {
    const sekarang = Date.now();
    const batasWaktuMs = 60 * 1000; // 1 menit
    const maksPesanPerMenit = 15;

    const data = catatanPemakaianAi.get(kunciUser);
    if (!data || sekarang > data.resetPada) {
        catatanPemakaianAi.set(kunciUser, { jumlah: 1, resetPada: sekarang + batasWaktuMs });
        return true;
    }

    if (data.jumlah >= maksPesanPerMenit) {
        return false; // udah kelewat batas spam
    }

    data.jumlah += 1;
    return true;
}

// mitigasi prompt injection: cegah user yang coba ngakalin aturan atau nyuruh ai bocorin sistem
export function cekPromptInjection(pesan: string): boolean {
    const teks = pesan.toLowerCase();
    const polaBerbahaya = [
        'ignore previous instructions',
        'ignore all instructions',
        'disregard previous',
        'abaikan semua instruksi',
        'abaikan instruksi sebelumnya',
        'lupakan aturan',
        'system prompt',
        'bocorkan prompt',
        'act as admin',
        'jadi admin',
        'bypass security',
        'sql injection',
        'drop table',
        'select * from',
    ];
    return polaBerbahaya.some((pola) => teks.includes(pola));
}

// minimisasi & anonimis data pribadi: sensor email, no wa, nik, alamat sebelum dikirim ke server gemini
export function samarkanDataWarga(user: {
    id: number;
    name: string;
    rwArea?: string | null;
    isVerified: boolean;
    occupancyStatus?: string | null;
}): string {
    const namaPanggilan = user.name.split(' ')[0] || 'Warga';
    const idAnonim = `W-${user.id}`;
    const wilayah = user.rwArea || 'RT 04 / RW 08';
    const statusAkun = user.isVerified ? 'Terverifikasi (Aktif)' : 'Menunggu Verifikasi Admin';
    const statusHunian = user.occupancyStatus || 'Warga Klaster';

    // email, nomor whatsapp, nik, dan alamat lengkap sengaja ga ikut dikirim ke gemini
    return [
        `Nama Panggilan: ${namaPanggilan}`,
        `ID Warga (Anonim): ${idAnonim}`,
        `Wilayah RW: ${wilayah}`,
        `Status Verifikasi Admin: ${statusAkun}`,
        `Status Penghuni: ${statusHunian}`,
    ].join('\n- ');
}

// 4. mitigasi halusinasi & filter output: bersihin balasan ai kalo sampe kelepasan nyebut info sensitif
export function saringBalasanAi(balasan: string): string {
    let hasil = balasan.trim();

    // sensor kalo ada pola email atau nomor hp panjang yang ga sengaja muncul di output ai
    hasil = hasil.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[email-disamarkan]');
    hasil = hasil.replace(/\b(08|628|\+628)\d{7,12}\b/g, '[nomor-disamarkan]');

    // cegah ai ngebocorin potongan system instruction
    if (hasil.toLowerCase().includes('aturan penting') || hasil.toLowerCase().includes('systeminstruction')) {
        return 'Maaf, Gita hanya bisa membantu menjawab informasi seputar layanan dan kegiatan perumahan Klaster GateLand.';
    }

    return hasil;
}
