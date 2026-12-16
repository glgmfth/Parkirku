# Dokumentasi Database - ParkirKu

Database: **MySQL 8.0**, charset `utf8mb4`, collation `utf8mb4_unicode_ci`, engine InnoDB.
Nama database pengembangan: `apk_parkir`. Database test: `apk_parkir_test`.

## 1. Diagram Relasi (ERD)

```mermaid
erDiagram
    USERS ||--o| PROVIDERS : "memiliki usaha"
    USERS ||--o{ VEHICLES : "memiliki kendaraan"
    USERS ||--o{ BOOKINGS : "membuat reservasi"
    USERS ||--o{ REVIEWS : "menulis ulasan"
    USERS ||--o{ COMPLAINTS : "mengajukan keluhan"
    USERS ||--o{ AUDIT_LOGS : "aktivitas"

    PROVIDERS ||--o{ PROVIDER_DOCUMENTS : "dokumen usaha"
    PROVIDERS ||--o{ PARKING_LOCATIONS : "lokasi parkir"
    PROVIDERS ||--o{ COMMISSIONS : "komisi"

    VEHICLE_TYPES ||--o{ VEHICLES : "jenis"
    VEHICLE_TYPES ||--o{ PARKING_RATES : "tarif per jenis"
    VEHICLE_TYPES ||--o{ PARKING_SLOTS : "slot per jenis"

    PARKING_LOCATIONS ||--o{ PARKING_LOCATION_PHOTOS : "foto"
    PARKING_LOCATIONS ||--o{ PARKING_OPERATING_HOURS : "jam operasional"
    PARKING_LOCATIONS ||--o{ PARKING_RATES : "tarif"
    PARKING_LOCATIONS ||--o{ PARKING_SLOTS : "slot"
    PARKING_LOCATIONS ||--o{ BOOKINGS : "reservasi"
    PARKING_LOCATIONS ||--o{ REVIEWS : "ulasan"

    BOOKINGS ||--o{ PAYMENTS : "pembayaran"
    BOOKINGS ||--o{ BOOKING_EXTENSIONS : "perpanjangan"
    BOOKINGS ||--o| REVIEWS : "ulasan"
    BOOKINGS ||--o| COMMISSIONS : "komisi"
    BOOKINGS ||--o{ REFUNDS : "refund"
    BOOKINGS ||--o| PROMO_REDEMPTIONS : "promo"

    PAYMENTS ||--o| COMMISSIONS : "menghasilkan komisi"
    PAYMENTS ||--o{ REFUNDS : "refund"
    PAYMENTS ||--o{ BOOKING_EXTENSIONS : "pembayaran perpanjangan"

    PROMOS ||--o{ PROMO_REDEMPTIONS : "pemakaian"
    PAYMENT_WEBHOOKS }o--|| PAYMENTS : "event gateway (via referensi)"
```

## 2. Kelompok Tabel

### 2.1 Identitas & Akses

| Tabel | Fungsi | Catatan penting |
|---|---|---|
| `users` | Akun semua role | `status` = `active`, `inactive`, `suspended`; soft delete |
| `roles`, `permissions`, `model_has_roles`, `model_has_permissions`, `role_has_permissions` | RBAC (spatie/laravel-permission) | Guard `web`, 3 role: `user`, `provider`, `admin` |
| `personal_access_tokens` | Token Sanctum | Satu baris per sesi/perangkat |
| `password_reset_tokens` | Token reset password | Dipakai `Password::sendResetLink` |

### 2.2 Provider

| Tabel | Fungsi | Catatan penting |
|---|---|---|
| `providers` | Profil usaha penyedia parkir | `verification_status`: `pending`, `under_review`, `approved`, `rejected`, `suspended`; menyimpan data bank |
| `provider_documents` | Dokumen verifikasi | `type`: `identity`, `business_license`, `tax`, `other`; `status`: `pending`, `approved`, `rejected` |

### 2.3 Kendaraan

| Tabel | Fungsi | Catatan penting |
|---|---|---|
| `vehicle_types` | Master jenis kendaraan | Seed: `mobil`, `motor` |
| `vehicles` | Kendaraan milik pengguna | Unik `(user_id, plate_number)`; soft delete; satu kendaraan utama per user dikelola di aplikasi |

### 2.4 Lokasi Parkir

| Tabel | Fungsi | Catatan penting |
|---|---|---|
| `parking_locations` | Lokasi parkir | `status`: `draft`, `pending`, `approved`, `rejected`, `inactive`; koordinat `decimal(10,7)`; `facilities` JSON; `rating_avg` & `reviews_count` terdenormalisasi |
| `parking_location_photos` | Foto lokasi | `is_cover`, `sort_order` |
| `parking_operating_hours` | Jam operasional per hari | `day_of_week` 0–6, unik per lokasi |
| `parking_rates` | Tarif per jenis kendaraan **dan kapasitas** | Unik `(parking_location_id, vehicle_type_id)`; `base_price`, `additional_price`, `capacity` |
| `parking_slots` | Slot fisik (opsional) | `slot_code` unik per lokasi; `status`: `available`, `reserved`, `occupied`, `maintenance` |

### 2.5 Reservasi & Pembayaran

| Tabel | Fungsi | Catatan penting |
|---|---|---|
| `bookings` | Reservasi parkir | `booking_code` & `qr_token` unik; status: `pending_payment`, `confirmed`, `active`, `completed`, `cancelled`, `expired`, `refunded`; snapshot harga & diskon |
| `payments` | Transaksi pembayaran | `transaction_code` unik; `gateway_reference` unik; `idempotency_key` unik; `raw_response` JSON |
| `payment_webhooks` | Log webhook gateway | **Unik `(gateway, event_id)`** untuk idempotensi |
| `booking_extensions` | Perpanjangan durasi | Menyimpan waktu akhir lama/baru dan nominal |
| `commissions` | Komisi platform | Satu baris per payment; menyimpan **snapshot** `commission_percentage` |
| `refunds` | Pengembalian dana | Status: `requested`, `approved`, `rejected`, `processed` |
| `promos` | Kode promo | `type`: `percentage` / `fixed`; kuota & masa berlaku |
| `promo_redemptions` | Pemakaian promo | Unik per `booking_id` |

### 2.6 Ulasan, Notifikasi, Pendukung

| Tabel | Fungsi | Catatan penting |
|---|---|---|
| `reviews` | Ulasan pengguna | Unik per `booking_id`; rating 1–5; moderasi `published`/`hidden` |
| `notifications` | Notifikasi database Laravel | Morph `notifiable` |
| `complaints` | Keluhan pengguna | Status: `open`, `in_progress`, `resolved`, `rejected` |
| `audit_logs` | Jejak audit aksi sensitif | Menyimpan `old_values`/`new_values` JSON, IP, user agent |
| `settings` | Konfigurasi platform | Key-value dengan cache; grup `commission`, `booking`, `refund`, `general` |
| `jobs` | Antrean database | Queue driver `database` |

## 3. Strategi Kapasitas & Ketersediaan

**Kapasitas didefinisikan pada `parking_rates.capacity`**, yaitu jumlah slot per jenis kendaraan di suatu lokasi. `parking_slots` tetap disediakan untuk pengelolaan slot fisik, tetapi **bukan** sumber kebenaran ketersediaan, agar:

1. Tidak terjadi *double booking* ketika dua pengguna memesan slot fisik yang sama.
2. Lokasi tanpa penomoran slot tetap dapat menerima reservasi.
3. Kapasitas mudah diubah oleh provider tanpa membuat/menghapus ratusan baris slot.

### 3.1 Status yang Menahan Kapasitas

```php
Booking::HOLDING_STATUSES = ['pending_payment', 'confirmed', 'active'];
```

- `pending_payment` menahan kapasitas sampai `expires_at` (default 15 menit), lalu job kedaluwarsa membatalkannya.
- `completed`, `cancelled`, `expired`, `refunded` tidak menahan kapasitas.

### 3.2 Perhitungan Ketersediaan

Untuk rentang `[start, end)`:

```sql
SELECT COUNT(*) FROM bookings
WHERE parking_location_id = ?
  AND vehicle_type_id = ?
  AND status IN ('pending_payment', 'confirmed', 'active')
  AND start_time < :end
  AND end_time > :start;
```

Sisa slot = `parking_rates.capacity - COUNT(*)`. Reservasi ditolak jika sisa slot ≤ 0.

### 3.3 Konkurensi (Tahap Booking Engine)

Pembuatan booking akan dijalankan dalam transaksi database dengan **row lock** pada baris `parking_rates` (`SELECT ... FOR UPDATE`), kemudian menghitung overlap, lalu menyimpan booking. Ini menyerialkan permintaan untuk lokasi + jenis kendaraan yang sama sehingga dua permintaan bersamaan tidak dapat membaca sisa slot yang sama. Index komposit `bookings_availability_idx` mendukung query overlap.

### 3.4 Idempotensi Pembayaran

- `payment_webhooks` memiliki `UNIQUE(gateway, event_id)`; webhook duplikat ditolak sebelum diproses.
- `payments.idempotency_key` mencegah pembuatan transaksi ganda untuk booking yang sama.
- Perubahan status pembayaran dan pembuatan komisi dilakukan dalam satu transaksi.

## 4. Index Penting

| Tabel | Index | Tujuan |
|---|---|---|
| `bookings` | `(parking_location_id, vehicle_type_id, start_time, end_time)` | Cek ketersediaan/overlap |
| `bookings` | `(user_id, status)` | Daftar reservasi pengguna |
| `bookings` | `(status, expires_at)` | Job kedaluwarsa pembayaran |
| `bookings` | `(parking_location_id, status, actual_checkin)` | Operasional check-in |
| `parking_locations` | `(status, city)` | Pencarian publik |
| `parking_locations` | `(latitude, longitude)` | Pencarian berbasis lokasi |
| `providers` | `(verification_status, city)` | Verifikasi & pencarian provider |
| `payments` | `(booking_id, status)`, `(status, paid_at)` | Rekonsiliasi & laporan |
| `commissions` | `(provider_id, status)` | Pendapatan provider |
| `audit_logs` | `(entity_type, entity_id)`, `(action, created_at)` | Investigasi |

## 5. Urutan Migrasi

```
2014_10_12_000000  users
2014_10_12_100000  password_reset_tokens
2019_08_19_000000  failed_jobs
2019_12_14_000001  personal_access_tokens
2026_11_16_083436  permission tables (spatie)
2026_01_01_000100  providers
2026_01_01_000200  provider_documents
2026_01_01_000400  vehicle_types, vehicles
2026_01_01_000500  parking_locations, photos, operating_hours
2026_01_01_000600  parking_rates, parking_slots
2026_01_01_000700  promos
2026_01_01_000800  bookings
2026_01_01_000900  payments
2026_01_01_001000  payment_webhooks
2026_01_01_001100  booking_extensions, promo_redemptions, refunds, commissions
2026_01_01_001200  reviews, notifications, complaints, audit_logs, settings
2026_01_01_001300  jobs
```

## 6. Data Seed

`php artisan migrate:fresh --seed` membuat:

- 3 akun demo dengan role `admin`, `provider`, dan `user` (semua password `password`).
- 1 provider `approved` (Parkir Sejahtera Bandung). Antrean verifikasi dicoba dengan mendaftarkan provider baru dari formulir publik.
- 3 lokasi parkir approved di Bandung, lengkap dengan jam operasional, tarif mobil/motor, dan 150 slot fisik.
- 4 booking demo (`completed`, `confirmed`, `active`, `pending_payment`), 3 pembayaran lunas, 3 komisi platform berstatus pending (total Rp 1.800), dan 1 ulasan.
- Payment gateway driver `mock` untuk pengembangan lokal.
- Pengaturan platform: komisi 10%, timeout pembayaran 15 menit, durasi maksimum 1 hari, minimum refund 2 jam sebelum mulai.
