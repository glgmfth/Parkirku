# Panduan Deployment - ParkirKu

## 1. Prasyarat

| Komponen | Versi minimum | Catatan |
|---|---|---|
| PHP | 8.1 | Proyek dikembangkan pada PHP 8.1.10 (Laragon) |
| Ekstensi PHP | `pdo_mysql`, `mbstring`, `openssl`, `tokenizer`, `xml`, `ctype`, `json`, `bcmath`, `fileinfo`, `curl` | `pdo_sqlite` **tidak diperlukan** (test memakai MySQL) |
| MySQL | 8.0 | InnoDB, `utf8mb4` |
| Composer | 2.x | |
| Node.js | 18+ | Untuk build frontend Vite |
| Nginx/Apache | — | Document root diarahkan ke `backend/public` |

## 2. Setup Lokal (Laragon / Windows)

### 2.1 Database

```sql
CREATE DATABASE apk_parkir CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE apk_parkir_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Konfigurasi default: host `127.0.0.1`, port `3306`, user `root`, password kosong.

### 2.2 Backend

```powershell
cd backend
php C:\laragon\bin\composer\composer.phar install
copy .env.example .env
php artisan key:generate
php artisan migrate:fresh --seed
php artisan storage:link
php artisan serve --host=127.0.0.1 --port=8000
```

Jika `php` belum ada di `PATH`, gunakan path lengkap:
`C:\laragon\bin\php\php-8.1.10-Win32-vs16-x64\php.exe`.

### 2.3 Frontend

```powershell
cd frontend
npm install
npm run dev
```

Vite berjalan di `http://localhost:5173` dan mem-proxy `/api` ke `http://127.0.0.1:8000`.

### 2.4 Menjalankan Test

```powershell
cd backend
php artisan test
```

`phpunit.xml` menggunakan database `apk_parkir_test` (MySQL). Pastikan database tersebut ada dan server MySQL berjalan. Test menggunakan `RefreshDatabase`, sehingga **jangan** mengarahkan `DB_DATABASE` test ke database produksi.

## 3. Deployment Produksi

### 3.1 Backend

```bash
cd /var/www/apk-parkir/backend

composer install --no-dev --optimize-autoloader
cp .env.example .env
php artisan key:generate

# Isi kredensial produksi di .env, lalu:
php artisan migrate --force
php artisan storage:link
php artisan config:cache
php artisan route:cache
php artisan view:cache
```

**Contoh `.env` produksi (ringkas)**

```dotenv
APP_ENV=production
APP_DEBUG=false
APP_URL=https://api.apkparkir.id
FRONTEND_URL=https://apkparkir.id

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_DATABASE=apk_parkir
DB_USERNAME=apk_parkir
DB_PASSWORD=password-kuat

CACHE_DRIVER=file
QUEUE_CONNECTION=database
SESSION_DRIVER=file

MAIL_MAILER=smtp
MAIL_HOST=smtp.provider.com
MAIL_PORT=587
MAIL_USERNAME=no-reply@apkparkir.id
MAIL_PASSWORD=password-smtp
MAIL_ENCRYPTION=tls
MAIL_FROM_ADDRESS=no-reply@apkparkir.id

PAYMENT_GATEWAY=midtrans
MIDTRANS_MERCHANT_ID=...
MIDTRANS_CLIENT_KEY=...
MIDTRANS_SERVER_KEY=...
MIDTRANS_IS_PRODUCTION=true

PLATFORM_COMMISSION_PERCENTAGE=10
```

### 3.2 Queue Worker

Job kedaluwarsa booking, notifikasi, dan rekonsiliasi pembayaran membutuhkan worker:

```ini
; /etc/supervisor/conf.d/apk-parkir-worker.conf
[program:apk-parkir-worker]
process_name=%(program_name)s_%(process_num)02d
command=php /var/www/apk-parkir/backend/artisan queue:work --sleep=3 --tries=3 --max-time=3600
autostart=true
autorestart=true
user=www-data
numprocs=2
redirect_stderr=true
stdout_logfile=/var/www/apk-parkir/backend/storage/logs/worker.log
stopwaitsecs=3600
```

```bash
sudo supervisorctl reread
sudo supervisorctl update
sudo supervisorctl start apk-parkir-worker:*
```

### 3.3 Scheduler

Tambahkan cron:

```cron
* * * * * cd /var/www/apk-parkir/backend && php artisan schedule:run >> /dev/null 2>&1
```

### 3.4 Frontend

```bash
cd /var/www/apk-parkir/frontend
npm ci
VITE_API_URL=https://api.apkparkir.id/api/v1 npm run build
```

Hasil build ada di `frontend/dist`. Sajikan sebagai static site (Nginx, CDN, atau hosting statis). Pastikan fallback SPA diarahkan ke `index.html`.

### 3.5 Nginx (contoh)

```nginx
server {
    listen 443 ssl http2;
    server_name api.apkparkir.id;

    root /var/www/apk-parkir/backend/public;
    index index.php;

    location / {
        try_files $uri $uri/ /index.php?$query_string;
    }

    location ~ \.php$ {
        fastcgi_pass unix:/run/php/php8.2-fpm.sock;
        fastcgi_param SCRIPT_FILENAME $realpath_root$fastcgi_script_name;
        include fastcgi_params;
    }

    location ~ /\.(?!well-known).* {
        deny all;
    }
}
```

### 3.6 Izin Direktori

```bash
sudo chown -R www-data:www-data /var/www/apk-parkir/backend/storage /var/www/apk-parkir/backend/bootstrap/cache
sudo chmod -R ug+rwX /var/www/apk-parkir/backend/storage /var/www/apk-parkir/backend/bootstrap/cache
```

## 4. Checklist Keamanan

- [ ] `APP_DEBUG=false` dan `APP_ENV=production`.
- [ ] HTTPS aktif; token Sanctum hanya dikirim melalui HTTPS.
- [ ] `config/cors.php` dibatasi ke origin frontend produksi (bukan `*`).
- [ ] Password database kuat dan user database tidak menggunakan `root`.
- [ ] Rate limit login/register aktif (sudah dikonfigurasi di route).
- [ ] `storage/` dan `backend/.env` tidak dapat diakses publik.
- [ ] Backup database harian + retensi 7–30 hari.
- [ ] Log aplikasi dipantau; `AuditLogger` mencatat aksi sensitif.
- [ ] Webhook payment gateway memverifikasi signature dan idempotensi (`payment_webhooks`).
- [ ] Rotasi `MIDTRANS_SERVER_KEY` dan kredensial email secara berkala.

## 5. Keterbatasan Diketahui

### 5.1 Laravel 10 telah melewati masa dukungan keamanan

Lingkungan pengembangan dibatasi PHP 8.1.10, sehingga digunakan Laravel 10.50.4 (Laravel 11+ membutuhkan PHP ≥ 8.2). `composer audit` melaporkan 5 advisory Laravel yang perbaikannya hanya tersedia di rilis 12.x/13.x.

**Mitigasi saat ini:**

- `APP_DEBUG=false` di produksi (mencegah XSS pada halaman debug).
- Aplikasi tidak menggunakan signed URL untuk akses file sensitif.
- Input divalidasi melalui FormRequest; output frontend di-escape React.
- CORS dan rate limit dikonfigurasi.
- Webhook wajib signature valid + idempotensi.

**Rekomendasi lanjutan:** upgrade ke PHP 8.2/8.3 dan Laravel 12 LTS sebelum go-live produksi jangka panjang. Struktur kode (service, resource, policy) dibuat agar migrasi tetap sederhana.

### 5.2 PHP 8.1 sudah EOL

PHP 8.1 tidak lagi menerima patch keamanan. Produksi sebaiknya memakai PHP 8.2 atau 8.3. Kode tidak memakai fitur khusus 8.1 sehingga kompatibel.

### 5.3 Penyimpanan file

Dokumen provider dan foto lokasi direncanakan memakai disk `public` lokal. Untuk produksi multi-server, gunakan object storage (S3) dan sesuaikan `FILESYSTEM_DISK`.

### 5.4 Realtime

Notifikasi masih berbasis database polling. Broadcast driver `log`; WebSocket/Pusher dapat ditambahkan pada tahap hardening.
