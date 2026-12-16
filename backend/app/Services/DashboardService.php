<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\Commission;
use App\Models\ParkingRate;
use App\Models\Payment;
use App\Models\Provider;
use App\Models\User;

class DashboardService
{
    public function build(User $user): array
    {
        $role = $user->primaryRoleName();

        $cards = match ($role) {
            'provider' => $this->providerCards($user),
            'admin' => $this->adminCards(),
            default => $this->userCards($user),
        };

        return [
            'role' => $role,
            'cards' => $cards,
            'provider' => $user->provider ? [
                'id' => $user->provider->id,
                'business_name' => $user->provider->business_name,
                'verification_status' => $user->provider->verification_status,
            ] : null,
        ];
    }

    private function userCards(User $user): array
    {
        $bookings = Booking::query()->where('user_id', $user->id);

        return [
            $this->card('active_bookings', 'Reservasi Aktif', (clone $bookings)->where('status', Booking::STATUS_ACTIVE)->count(), 'Parkir sedang berlangsung'),
            $this->card('upcoming_bookings', 'Booking Mendatang', (clone $bookings)->where('status', Booking::STATUS_CONFIRMED)->where('start_time', '>', now())->count(), 'Sudah dikonfirmasi'),
            $this->card('pending_payment', 'Menunggu Pembayaran', (clone $bookings)->where('status', Booking::STATUS_PENDING_PAYMENT)->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))->count(), 'Selesaikan sebelum kedaluwarsa'),
            $this->card('completed_bookings', 'Parkir Selesai', (clone $bookings)->where('status', Booking::STATUS_COMPLETED)->count(), 'Total riwayat parkir'),
        ];
    }

    private function providerCards(User $user): array
    {
        $provider = $user->provider;

        if (! $provider) {
            return [
                $this->card('locations', 'Lokasi Parkir', 0, 'Lengkapi profil usaha terlebih dahulu'),
                $this->card('capacity', 'Total Kapasitas', 0, 'Belum ada lokasi'),
                $this->card('today_bookings', 'Reservasi Hari Ini', 0, 'Belum ada reservasi'),
                $this->card('today_revenue', 'Pendapatan Hari Ini', 0, 'Belum ada transaksi', 'Rp 0'),
            ];
        }

        $locationIds = $provider->locations()->select('id');

        return [
            $this->card('locations', 'Lokasi Parkir', $provider->locations()->count(), $provider->isApproved() ? 'Provider terverifikasi' : 'Menunggu verifikasi'),
            $this->card('capacity', 'Total Kapasitas', (int) ParkingRate::whereIn('parking_location_id', $locationIds)->sum('capacity'), 'Slot terdaftar'),
            $this->card('today_bookings', 'Reservasi Hari Ini', Booking::forProvider($provider)->whereDate('start_time', today())->count(), 'Semua status'),
            $this->card('today_revenue', 'Pendapatan Hari Ini', $this->providerRevenue($provider, today()->toDateString()), 'Pembayaran lunas', $this->rupiah($this->providerRevenue($provider, today()->toDateString()))),
        ];
    }

    private function adminCards(): array
    {
        return [
            $this->card('total_users', 'Total Pengguna', User::role('user')->count(), 'Akun pelanggan'),
            $this->card('total_providers', 'Total Provider', Provider::count(), 'Seluruh penyedia'),
            $this->card('pending_providers', 'Provider Menunggu Verifikasi', Provider::whereIn('verification_status', ['pending', 'under_review'])->count(), 'Perlu ditinjau'),
            $this->card('total_bookings', 'Total Reservasi', Booking::count(), 'Seluruh platform'),
            $this->card('today_transactions', 'Transaksi Hari Ini', Payment::paid()->whereDate('paid_at', today())->count(), 'Pembayaran lunas'),
            $this->card('platform_commission', 'Komisi Platform', (int) Commission::where('status', '!=', 'cancelled')->sum('commission_amount'), 'Akumulasi komisi', $this->rupiah((int) Commission::where('status', '!=', 'cancelled')->sum('commission_amount'))),
            $this->card('total_revenue', 'Total Pendapatan', (int) Payment::paid()->sum('amount'), 'Transaksi lunas', $this->rupiah((int) Payment::paid()->sum('amount'))),
        ];
    }

    private function providerRevenue(Provider $provider, string $date): int
    {
        return (int) Payment::paid()
            ->whereDate('paid_at', $date)
            ->whereHas('booking', fn ($query) => $query->forProvider($provider))
            ->sum('amount');
    }

    private function rupiah(int $value): string
    {
        return 'Rp '.number_format($value, 0, ',', '.');
    }

    private function card(string $key, string $label, int $value, ?string $hint = null, ?string $display = null): array
    {
        return [
            'key' => $key,
            'label' => $label,
            'value' => $value,
            'display' => $display,
            'hint' => $hint,
        ];
    }
}
