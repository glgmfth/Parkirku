# ParkirKu - Smart Parking Platform

Platform parkir digital: pengguna dapat mencari lokasi, melihat ketersediaan, memesan slot, membayar digital, dan check-in dengan QR. Provider mengelola lokasi, tarif, slot, validasi QR, dan pendapatan. Admin memverifikasi provider, memoderasi lokasi, dan memantau platform.

Platform memakai **tiga role** saja: `admin`, `provider`, dan `user`. Tidak ada role staf maupun super admin; provider memproses check-in/check-out sendiri dan admin memegang seluruh kewenangan platform.

**Stack:** Laravel 10 REST API + Sanctum · MySQL 8 · React 18 + Vite 5 + Tailwind CSS · Leaflet/OpenStreetMap · Midtrans Sandbox (plus driver Mock).

## Status Pengerjaan

| Fase | Cakupan | Status |
|---|---|---|
| **1** | Fondasi proyek, skema database lengkap + seeder, autentikasi, RBAC 3 role, profil, dashboard | ✅ Selesai |
| **2** | Kendaraan, verifikasi provider/dokumen, CRUD lokasi/tarif/slot, pencarian publik + peta, booking engine + uji konkurensi | ✅ Selesai |
| **3** | Pembayaran Midtrans/Mock, webhook idempoten, komisi, check-in/out QR oleh provider, perpanjangan, refund | ✅ Selesai |
| **4** | Notifikasi, ulasan, promo, keluhan, laporan, audit log, pengaturan, hardening, deployment | ✅ Selesai |

## Struktur Proyek

```
Aplikasi Parkir/
├── backend/                 # Laravel 10 REST API
│   ├── app/                 # Controller, model, service, policy, request, resource
│   ├── database/migrations/ # 17 migrasi skema
│   ├── database/seeders/    # Data demo (user, provider, lokasi, booking)
│   ├── routes/api.php       # Semua route /api/v1
│   └── tests/               # 11 berkas test fitur (auth, RBAC, booking, pembayaran, admin)
├── frontend/                # React + Vite
│   └── src/
│       ├── pages/           # Landing, auth, dashboard per role
│       ├── layouts/         # Auth & dashboard shell
│       ├── stores/          # Zustand auth store
│       └── routes/          # Routing + guard role
├── docs/
│   ├── database.md          # ERD, tabel, strategi kapasitas
│   ├── api.md               # Endpoint, contoh, akun demo
│   ├── deployment.md        # Setup lokal & produksi
│   └── delivery-gate.md     # Hasil verifikasi akhir
└── README.md
```

## Menjalankan Aplikasi

### 1. Prasyarat

- PHP 8.1+ dengan ekstensi `pdo_mysql`, `mbstring`, `openssl`, `bcmath`, `fileinfo`, `curl`
- MySQL 8.0
- Composer 2
- Node.js 18+

### 2. Database

```sql
CREATE DATABASE apk_parkir CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE apk_parkir_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 3. Backend

```powershell
cd backend
composer install
copy .env.example .env
php artisan key:generate
php artisan migrate:fresh --seed
php artisan storage:link
php artisan serve --host=127.0.0.1 --port=8000
```

Cek API: <http://127.0.0.1:8000/api/v1/health>

### 4. Frontend

```powershell
cd frontend
npm install
npm run dev
```

Buka <http://localhost:5173>. Vite mem-proxy `/api` ke backend.

## Akun Demo

Semua password: **`password`**

| Email | Role | Keterangan |
|---|---|---|
| `admin@apkparkir.test` | Admin | Verifikasi provider, moderasi, operasional, pengaturan platform |
| `provider@apkparkir.test` | Provider | Parkir Sejahtera Bandung (terverifikasi, 3 lokasi) |
| `user@apkparkir.test` | Pengguna | 4 booking demo dan 2 kendaraan |

Untuk mencoba alur verifikasi provider, daftarkan provider baru lewat formulir publik, lalu setujui sebagai admin di menu **Verifikasi Provider**.

## Test

```powershell
cd backend
php artisan test
```

Hasil terakhir: **57 passed (229 assertions)**. Pemeriksaan gaya kode: `vendor\bin\pint --test` (201 berkas).

Test menggunakan MySQL `apk_parkir_test` (bukan SQLite) karena lingkungan PHP ini tidak memiliki `pdo_sqlite`. Konfigurasi ada di `backend/phpunit.xml`.

## Dokumentasi

- [Database & ERD](docs/database.md)
- [API & akun demo](docs/api.md)
- [Deployment](docs/deployment.md)
- [Delivery Gate & hasil verifikasi](docs/delivery-gate.md)

## Catatan Penting

- Lingkungan memakai **PHP 8.1.10**, sehingga Laravel 10 dipilih (Laravel 11+ membutuhkan PHP ≥ 8.2).
- Laravel 10 dan PHP 8.1 sudah melewati masa dukungan keamanan; `composer audit` melaporkan advisory yang perbaikannya hanya ada di Laravel 12/13. Mitigasi dan rencana upgrade dijelaskan di [docs/deployment.md](docs/deployment.md).
- Payment gateway default `mock` agar alur pembayaran dapat diuji tanpa kredensial. Midtrans Sandbox diaktifkan lewat `.env`.
- Kapasitas parkir dihitung dari `parking_rates.capacity` + overlap booking aktif, bukan status `parking_slots` — detail di [docs/database.md](docs/database.md).
