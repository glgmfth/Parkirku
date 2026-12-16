# Dokumentasi API - ParkirKu

Base URL pengembangan: `http://127.0.0.1:8000/api/v1`
Autentikasi: **Bearer Token** (Laravel Sanctum).
Format: JSON (`Accept: application/json`).

Platform hanya memakai **tiga role**: `admin`, `provider`, dan `user`. Role staf dan super admin tidak lagi tersedia; provider memproses check-in/check-out sendiri, sedangkan admin menangani verifikasi provider, moderasi, operasional, dan pengaturan platform.

## 1. Konvensi Respons

### Sukses

```json
{
  "message": "Login berhasil.",
  "token": "1|xxxxxxxx",
  "user": { "id": 3, "name": "Andi Pratama", "role": "user" }
}
```

Resource tunggal: `{ "data": { ... } }`
Koleksi: `{ "data": [ ... ], "links": { ... }, "meta": { ... } }`

### Error Validasi (422)

```json
{
  "message": "The given data was invalid.",
  "errors": {
    "email": ["Email atau password tidak sesuai."]
  }
}
```

### Status Umum

| Status | Arti |
|---|---|
| 200 | Berhasil |
| 201 | Resource dibuat |
| 401 | Belum login / token tidak valid |
| 403 | Role tidak berhak atau akun nonaktif |
| 404 | Resource tidak ditemukan atau sudah dihapus |
| 422 | Validasi gagal |
| 429 | Rate limit terlampaui |

Rate limit global: 120 permintaan/menit per pengguna terautentikasi dan 60 permintaan/menit per IP untuk tamu. Endpoint sensitif punya batas tambahan:

| Endpoint | Batas |
|---|---|
| `POST /auth/login` | 10/menit |
| `POST /auth/register` | 6/menit |
| `POST /auth/forgot-password`, `POST /auth/reset-password` | 5/menit |
| `POST /promos/validate` | 30/menit |
| `POST /payments/webhook/*` | 120/menit |

## 2. Publik

| Method | Endpoint | Deskripsi |
|---|---|---|
| GET | `/health` | Status aplikasi dan koneksi database |
| POST | `/auth/register` | Registrasi pengguna (`role=user`) atau penyedia (`role=provider`) |
| POST | `/auth/login` | Login, mengembalikan token |
| POST | `/auth/forgot-password` | Kirim tautan reset password |
| POST | `/auth/reset-password` | Reset password dengan token |
| GET | `/vehicle-types` | Jenis kendaraan aktif |
| GET | `/locations` | Cari lokasi parkir (filter kota, jenis kendaraan, kata kunci, paginasi) |
| GET | `/locations/{slug}` | Detail lokasi beserta tarif, fasilitas, dan ulasan |
| GET | `/locations/{slug}/reviews` | Ulasan publik lokasi |
| GET | `/locations/{slug}/availability` | Ketersediaan slot pada rentang waktu |
| GET | `/promos` | Promo yang sedang aktif |
| POST | `/promos/validate` | Validasi kode promo sebelum booking |
| POST | `/payments/webhook/midtrans` | Callback pembayaran Midtrans |
| POST | `/payments/webhook/mock` | Callback pembayaran driver Mock |

**Payload registrasi user**

```json
{
  "name": "Pengguna Baru",
  "email": "pengguna@example.com",
  "phone": "081234567890",
  "password": "password123",
  "password_confirmation": "password123",
  "role": "user",
  "terms": true
}
```

Registrasi provider menambahkan `business_name`, `business_address`, `city`, dan opsional `province`. Profil provider otomatis dibuat dengan `verification_status = pending` dan harus disetujui admin sebelum lokasi dapat tayang. Registrasi dengan `role=admin` ditolak (422).

**Payload login**

```json
{ "email": "user@apkparkir.test", "password": "password", "device_name": "web" }
```

Token ada di properti `token` pada respons.

## 3. Semua Role Terautentikasi

| Method | Endpoint | Deskripsi |
|---|---|---|
| GET | `/auth/me` | Profil akun yang sedang login |
| POST | `/auth/logout` | Hapus token sesi saat ini |
| GET | `/dashboard` | Ringkasan dashboard sesuai role |
| GET | `/user/profile` | Detail profil |
| PUT | `/user/profile` | Ubah `name` dan `phone` |
| PUT | `/user/password` | Ubah password; sesi lain dikeluarkan |
| GET | `/notifications` | Daftar notifikasi |
| GET | `/notifications/unread-count` | Jumlah notifikasi belum dibaca |
| POST | `/notifications/read-all` | Tandai semua notifikasi terbaca |
| POST | `/notifications/{notification}/read` | Tandai satu notifikasi terbaca |
| DELETE | `/notifications/{notification}` | Hapus notifikasi |
| GET | `/complaints` | Komplain milik pengguna |
| POST | `/complaints` | Kirim komplain |
| GET | `/complaints/{complaint}` | Detail komplain |

## 4. Khusus User

| Method | Endpoint | Deskripsi |
|---|---|---|
| GET/POST | `/vehicles` | Daftar dan tambah kendaraan |
| GET/PUT/DELETE | `/vehicles/{vehicle}` | Detail, ubah, hapus kendaraan |
| POST | `/vehicles/{vehicle}/primary` | Jadikan kendaraan utama |
| GET | `/bookings` | Reservasi milik pengguna |
| POST | `/bookings` | Buat reservasi (promo divalidasi lebih dulu) |
| GET | `/bookings/{booking}` | Detail reservasi dan tiket QR |
| POST | `/bookings/{booking}/cancel` | Batalkan reservasi |
| POST | `/bookings/{booking}/extend` | Ajukan perpanjangan parkir |
| POST | `/bookings/{booking}/pay` | Buat transaksi pembayaran |
| POST | `/bookings/{booking}/extensions/{extension}/pay` | Bayar perpanjangan |
| GET | `/payments` | Riwayat pembayaran |
| GET | `/payments/{payment}` | Detail pembayaran |
| POST | `/payments/{payment}/mock-pay` | Simulasi pembayaran driver Mock |
| GET | `/reviews` | Ulasan milik pengguna |
| POST | `/reviews` | Kirim ulasan untuk reservasi selesai |

## 5. Khusus Provider

| Method | Endpoint | Deskripsi |
|---|---|---|
| GET/PUT | `/provider/profile` | Profil usaha (jumlah lokasi dan dokumen) |
| POST | `/provider/profile/submit-verification` | Ajukan verifikasi ke admin |
| GET/POST | `/provider/documents` | Daftar dan unggah dokumen |
| DELETE | `/provider/documents/{document}` | Hapus dokumen |
| GET/POST | `/provider/locations` | Daftar dan tambah lokasi |
| GET/PUT/DELETE | `/provider/locations/{location}` | Detail, ubah, hapus lokasi |
| POST | `/provider/locations/{location}/submit` | Ajukan lokasi untuk moderasi admin |
| POST | `/provider/locations/{location}/photos` | Unggah foto lokasi |
| DELETE | `/provider/locations/{location}/photos/{photo}` | Hapus foto |
| POST | `/provider/locations/{location}/photos/{photo}/cover` | Jadikan foto utama |
| PUT | `/provider/locations/{location}/hours` | Atur jam operasional |
| GET/POST | `/provider/locations/{location}/rates` | Daftar dan tambah tarif |
| PUT/DELETE | `/provider/locations/{location}/rates/{rate}` | Ubah dan hapus tarif |
| GET | `/provider/locations/{location}/slots` | Daftar slot |
| POST | `/provider/locations/{location}/slots/generate` | Buat slot massal |
| PUT/DELETE | `/provider/locations/{location}/slots/{slot}` | Ubah dan hapus slot |
| GET | `/provider/bookings/validate-qr` | Cari reservasi lewat token QR atau kode booking |
| GET | `/provider/bookings` | Reservasi masuk di lokasi provider |
| GET | `/provider/bookings/{booking}` | Detail reservasi |
| POST | `/provider/bookings/{booking}/check-in` | Proses kendaraan masuk |
| POST | `/provider/bookings/{booking}/check-out` | Proses kendaraan keluar |
| GET | `/provider/reports/summary` | Ringkasan pendapatan provider |
| GET | `/provider/reports/revenue` | Pendapatan per periode (`group_by=day|month`) |
| GET | `/provider/commissions` | Daftar komisi platform |
| GET | `/provider/commissions/summary` | Ringkasan komisi |
| GET | `/provider/reviews` | Ulasan pada lokasi provider |
| GET | `/provider/complaints` | Komplain terkait lokasi provider |
| GET | `/provider/complaints/{complaint}` | Detail komplain |

## 6. Khusus Admin

| Method | Endpoint | Deskripsi |
|---|---|---|
| GET | `/admin/users` | Daftar pengguna (filter `search`, `role`, `status`, paginasi) |
| GET/PUT/DELETE | `/admin/users/{user}` | Detail, ubah status, hapus akun |
| GET | `/admin/providers` | Daftar provider dan status verifikasi |
| GET | `/admin/providers/{provider}` | Detail provider |
| POST | `/admin/providers/{provider}/verify` | Setujui atau tolak provider |
| GET | `/admin/providers/{provider}/documents` | Dokumen provider |
| GET | `/admin/locations` | Daftar lokasi untuk moderasi |
| GET | `/admin/locations/{location}` | Detail lokasi |
| POST | `/admin/locations/{location}/moderate` | Setujui atau tolak lokasi |
| GET | `/admin/bookings` | Seluruh reservasi platform |
| GET | `/admin/bookings/{booking}` | Detail reservasi |
| GET | `/admin/payments` | Seluruh pembayaran |
| GET | `/admin/payments/{payment}` | Detail pembayaran |
| GET | `/admin/refunds` | Daftar refund |
| POST | `/admin/refunds/{refund}/approve` | Setujui refund |
| POST | `/admin/refunds/{refund}/reject` | Tolak refund |
| POST | `/admin/refunds/{refund}/process` | Proses refund |
| GET | `/admin/commissions` | Daftar komisi platform |
| GET | `/admin/commissions/summary` | Ringkasan komisi |
| POST | `/admin/commissions/settle` | Settle komisi terpilih |
| GET/POST | `/admin/promos` | Daftar dan tambah promo |
| PUT/DELETE | `/admin/promos/{promo}` | Ubah dan hapus promo |
| GET | `/admin/reviews` | Daftar ulasan untuk moderasi |
| POST | `/admin/reviews/{review}/moderate` | Setujui atau sembunyikan ulasan |
| GET | `/admin/complaints` | Daftar komplain |
| GET | `/admin/complaints/{complaint}` | Detail komplain |
| POST | `/admin/complaints/{complaint}/respond` | Tanggapi komplain |
| GET | `/admin/reports/summary` | Ringkasan pengguna, reservasi, dan pendapatan |
| GET | `/admin/reports/revenue` | Pendapatan per periode |
| GET | `/admin/reports/top-providers` | Provider dengan pendapatan tertinggi |
| GET | `/admin/reports/locations-by-city` | Sebaran lokasi per kota |
| GET | `/admin/audit-logs` | Jejak audit tindakan admin |
| GET/PUT | `/admin/settings` | Baca dan ubah pengaturan platform |
| GET/POST | `/admin/admins` | Daftar dan tambah akun administrator |
| PUT/DELETE | `/admin/admins/{user}` | Ubah dan hapus akun administrator |

Admin tidak dapat menonaktifkan atau menghapus akun sendiri, dan sistem menolak penghapusan akun administrator terakhir.

## 7. Dashboard per Role

`GET /dashboard` mengembalikan `{ data: { role, cards[], provider? } }`.

| Role | Kartu |
|---|---|
| `user` | Reservasi aktif, booking mendatang, menunggu pembayaran, parkir selesai |
| `provider` | Jumlah lokasi, total kapasitas, reservasi hari ini, pendapatan hari ini |
| `admin` | Total pengguna, total provider, provider menunggu verifikasi, total reservasi, transaksi hari ini, komisi platform, total pendapatan |

Setiap kartu berformat:

```json
{ "key": "today_revenue", "label": "Pendapatan Hari Ini", "value": 15000, "display": "Rp 15.000", "hint": "Pembayaran lunas" }
```

## 8. Akun Demo

Semua password: **`password`**

| Email | Role | Keterangan |
|---|---|---|
| `admin@apkparkir.test` | `admin` | Verifikasi provider, moderasi, operasional, dan pengaturan platform |
| `provider@apkparkir.test` | `provider` | Parkir Sejahtera Bandung (approved, 3 lokasi) |
| `user@apkparkir.test` | `user` | 4 reservasi demo dan 2 kendaraan |

Antrean verifikasi provider didemokan dengan mendaftarkan provider baru lewat formulir publik, lalu memprosesnya di menu **Verifikasi Provider** sebagai admin.

## 9. Contoh Pemakaian

### Login & dashboard (curl)

```bash
TOKEN=$(curl -s -X POST http://127.0.0.1:8000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@apkparkir.test","password":"password"}' | jq -r .token)

curl -s http://127.0.0.1:8000/api/v1/dashboard \
  -H "Authorization: Bearer $TOKEN" | jq
```

### PowerShell

```powershell
$login = Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:8000/api/v1/auth/login" `
  -ContentType "application/json" `
  -Body (@{ email = "user@apkparkir.test"; password = "password" } | ConvertTo-Json)

Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/v1/dashboard" `
  -Headers @{ Authorization = "Bearer $($login.token)" }
```
