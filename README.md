# GateLand Backend — REST API, Database MySQL & AI Service

Repository ini merupakan server backend terpusat untuk ekosistem **GateLand** yang melayani **Aplikasi Mobile Warga (Flutter)** dan **Dashboard Web Admin (Next.js)** menggunakan satu sumber data MySQL yang sama.

---

## Anggota Kelompok (Joker Team)

| Nama Lengkap | NIM |
| :--- | :--- |
| **Sabila Rahma Aulia** | 253140707111120 |
| **Bunga Fienya Rochma** | 253140707111091 |
| **Clara Tri Dianingsih** | 253140707111112 |

---

## Deskripsi & Fitur Backend

* **Autentikasi & Otorisasi (JWT + Bcrypt):** Register, Login terpisah untuk Mobile (`USER`/`GUARD`) dan Web Admin (`ADMIN`), hash password satu arah, serta `authMiddleware` dan `roleGuard`.
* **Sistem OTP Lupa Kata Sandi:** Pengiriman kode OTP 6 digit melalui **Email (Nodemailer)** dan **WhatsApp (Fonnte API)**.
* **Manajemen Tagihan & Pembayaran:** Pembuatan tagihan per warga atau massal per blok, pembuatan transaksi QRIS, transfer manual, verifikasi admin, dan notifikasi real-time via **Socket.IO**.
* **Manajemen Gerbang, Pengumuman & Statistik:** CRUD gerbang, pencatatan log keluar-masuk (`access_logs`), broadcast pengumuman real-time, dan ringkasan statistik dashboard.
* **Penyimpanan File Upload (`uploads/`):** Foto profil warga otomatis tersimpan di `uploads/profiles/` dan bukti transfer di `uploads/proofs/`, dapat diakses melalui route statis `/uploads/...`.
* **AI Assistant "Gita" (`@google/genai`):** Endpoint `POST /api/gita/chat` yang menyuntikkan konteks data nyata MySQL dengan pengamanan berlapis di `src/utils/keamanan_ai.ts` (anonimisasi data pribadi, mitigasi *prompt injection*, rate limit 15 pesan/menit untuk mencegah *tool abuse*, aturan anti-halusinasi, dan *rule-based fallback*).

---

## Arsitektur Backend

Struktur folder dipisahkan berdasarkan tanggung jawab (Controller–Model–Routes):

```text
gateland-backend/
├── docker-compose.yml         # Container MySQL 8.0 & phpMyAdmin
├── prisma/
│   ├── schema.prisma          # Skema 9 tabel database + indexing
│   ├── seed.ts                # Data awal (admin, guard, warga, gerbang)
│   └── seed500.ts             # Generator 500+ data dummy untuk load test
├── uploads/
│   ├── profiles/              # File foto profil warga
│   └── proofs/                # File bukti transfer pembayaran
└── src/
    ├── index.ts               # Entry point server Express, CORS, Socket.IO, static uploads
    ├── config/                # Konfigurasi environment & koneksi Prisma/MariaDB pool
    ├── routes/                # Definisi endpoint API
    ├── middlewares/           # Cek JWT, validasi Zod, dan error handler global
    ├── validators/            # Skema validasi input (Zod)
    ├── controllers/           # Pengatur logika HTTP, Socket.IO, dan AI Gita
    ├── models/                # Lapisan query database Prisma (terpisah dari controller)
    └── utils/                 # Helper nomor WA, keamanan AI, dan simpan file upload
```

---

## Kategori Tabel Database & Indexing (`schema.prisma`)

1. **Data Pengguna & Peran:** `users`
2. **Data Master:** `gates`, `announcements`
3. **Data Transaksi & Aktivitas:** `bills`, `transactions`, `access_logs`, `otp_codes`
4. **Data Hasil Analisis AI:** `ai_chat_logs`
5. **Data Log Audit / Observability:** `audit_logs`

Seluruh tabel utama dilengkapi `@@index` (seperti `bills(userId, status)`, `transactions(userId, status)`, `otp_codes(email, used)`, `ai_chat_logs(userId, createdAt)`, dan `audit_logs(entity, action)`) agar query tetap cepat.

---

## Daftar Library Utama

* `express` & `cors` — Web framework REST API
* `@prisma/client`, `prisma`, `@prisma/adapter-mariadb`, `mariadb` — ORM dan driver koneksi MySQL
* `socket.io` — Komunikasi real-time antara backend, admin, dan mobile
* `jsonwebtoken` & `bcryptjs` — Autentikasi token JWT dan hashing password
* `zod` — Validasi input request body
* `nodemailer` — Pengiriman OTP lewat Email
* `@google/genai` — Integrasi Google Gemini API untuk asisten Gita

---

## Panduan Menjalankan Backend

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Buat file `.env`** di root `gateland-backend` (jangan di-commit ke GitHub):
   ```env
   PORT=3000
   DATABASE_URL="mysql://root:rootpassword@127.0.0.1:3306/gateland_db"
   JWT_SECRET="isi_kunci_rahasia_anda"
   JWT_EXPIRES_IN="7d"
   FRONTEND_URL="http://localhost:3001"
   EMAIL_USER="email_pengirim@gmail.com"
   EMAIL_PASS="app_password_gmail"
   FONNTE_TOKEN="token_fonnte_whatsapp"
   GEMINI_API_KEY="api_key_gemini_anda"
   GEMINI_MODEL="gemini-3.5-flash-lite"
   ```
3. **Nyalakan Docker MySQL & phpMyAdmin:**
   ```bash
   docker compose up -d
   ```
4. **Sinkronkan tabel Prisma & isi data awal:**
   ```bash
   npx prisma db push
   npm run seed
   ```
   *(Opsional untuk load test 500+ data dummy: `npm run seed500`).*
5. **Jalankan server development:**
   ```bash
   npm run dev
   ```
   Server aktif di `http://localhost:3000`, phpMyAdmin di `http://localhost:8080`, dan Prisma Studio dapat dibuka via `npx prisma studio`.

---

## Pengujian & Verifikasi

* Pengecekan tipe TypeScript (`npx tsc --noEmit`): **0 error**.
* Pengujian beban database (`npm run seed500`): **667 baris data** (user, tagihan, transaksi, pengumuman, log gerbang) berhasil dimuat dan ditampilkan di Web Admin.
* Pengujian keamanan AI: pesan di luar topik GateLand ditolak, *prompt injection* diblokir dan tercatat di `audit_logs`, serta email/WA tidak dikirim ke Gemini API.
