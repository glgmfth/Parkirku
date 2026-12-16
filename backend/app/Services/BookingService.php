<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\BookingExtension;
use App\Models\ParkingLocation;
use App\Models\ParkingRate;
use App\Models\Promo;
use App\Models\PromoRedemption;
use App\Models\Refund;
use App\Models\Setting;
use App\Models\User;
use App\Models\Vehicle;
use Carbon\Carbon;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class BookingService
{
    public function __construct(
        private readonly LocationAvailabilityService $availability,
        private readonly NotificationService $notifications,
    ) {}

    public function create(User $user, array $data): Booking
    {
        $booking = DB::transaction(function () use ($user, $data) {
            $vehicle = Vehicle::query()
                ->where('user_id', $user->id)
                ->with('vehicleType')
                ->findOrFail($data['vehicle_id']);

            $location = ParkingLocation::query()
                ->approved()
                ->with('provider')
                ->findOrFail($data['parking_location_id']);

            if (! $location->provider?->isApproved()) {
                throw ValidationException::withMessages([
                    'parking_location_id' => ['Lokasi parkir belum terverifikasi.'],
                ]);
            }

            $rate = ParkingRate::query()
                ->where('parking_location_id', $location->id)
                ->where('vehicle_type_id', $vehicle->vehicle_type_id)
                ->where('is_active', true)
                ->lockForUpdate()
                ->first();

            if (! $rate || $rate->capacity <= 0) {
                throw ValidationException::withMessages([
                    'vehicle_id' => ['Jenis kendaraan ini tidak dilayani di lokasi tersebut.'],
                ]);
            }

            $start = Carbon::parse($data['start_time'], config('app.timezone'));
            $duration = (int) $data['duration_minutes'];
            $end = $start->copy()->addMinutes($duration);

            $maxDuration = (int) Setting::get('booking_max_duration_minutes', 1440);

            if ($start->lt(now()->subMinutes(5))) {
                throw ValidationException::withMessages([
                    'start_time' => ['Waktu mulai tidak boleh di masa lalu.'],
                ]);
            }

            if ($duration < 15 || $duration > $maxDuration) {
                throw ValidationException::withMessages([
                    'duration_minutes' => ["Durasi harus antara 15 sampai {$maxDuration} menit."],
                ]);
            }

            $this->assertLocationOpen($location, $start, $end);
            $this->availability->ensureAvailable($location, $rate, $start, $end);

            $baseAmount = $rate->calculatePrice($duration);

            [$promo, $discountAmount] = $this->resolvePromo($user, $data['promo_code'] ?? null, $baseAmount);

            $booking = Booking::create([
                'booking_code' => $this->generateBookingCode(),
                'qr_token' => hash('sha256', Str::uuid()->toString().Str::random(32)),
                'user_id' => $user->id,
                'vehicle_id' => $vehicle->id,
                'parking_location_id' => $location->id,
                'vehicle_type_id' => $vehicle->vehicle_type_id,
                'start_time' => $start,
                'end_time' => $end,
                'duration_minutes' => $duration,
                'base_amount' => $baseAmount,
                'discount_amount' => $discountAmount,
                'total_price' => max(0, $baseAmount - $discountAmount),
                'status' => Booking::STATUS_PENDING_PAYMENT,
                'expires_at' => now()->addMinutes((int) Setting::get('booking_payment_timeout_minutes', 15)),
                'notes' => $data['notes'] ?? null,
            ]);

            if ($promo) {
                PromoRedemption::create([
                    'promo_id' => $promo->id,
                    'user_id' => $user->id,
                    'booking_id' => $booking->id,
                    'discount_amount' => $discountAmount,
                ]);

                $promo->increment('used_count');
            }

            return $booking;
        });

        $booking->load(['location.provider', 'vehicle', 'vehicleType']);

        $this->notifications->sendToBookingUser(
            $booking,
            'Reservasi dibuat',
            "Booking {$booking->booking_code} di {$booking->location->name} menunggu pembayaran."
        );

        $this->notifications->sendToProvider(
            $booking->location->provider,
            'Reservasi baru',
            "Ada reservasi baru {$booking->booking_code} untuk {$booking->location->name}.",
            ['booking_id' => $booking->id],
            '/app/provider/bookings'
        );

        return $booking;
    }

    public function cancel(Booking $booking, User $actor, ?string $reason = null): Booking
    {
        if (! $booking->isCancellable()) {
            throw ValidationException::withMessages([
                'booking' => ['Reservasi ini tidak dapat dibatalkan.'],
            ]);
        }

        $refund = DB::transaction(function () use ($booking, $reason) {
            $paidPayment = $booking->payments()->paid()->latest('paid_at')->first();
            $refund = null;

            if ($paidPayment) {
                $minimumHours = (int) Setting::get('refund_min_hours_before_start', 2);

                if ($booking->start_time->gte(now()->addHours($minimumHours))) {
                    $refund = Refund::create([
                        'payment_id' => $paidPayment->id,
                        'booking_id' => $booking->id,
                        'amount' => $paidPayment->amount,
                        'reason' => $reason ?: 'Pembatalan oleh pengguna',
                        'status' => 'requested',
                    ]);
                }
            }

            $booking->payments()->where('status', 'pending')->update(['status' => 'expired']);

            $booking->forceFill([
                'status' => Booking::STATUS_CANCELLED,
                'cancelled_at' => now(),
                'cancel_reason' => $reason ?: 'Dibatalkan oleh pengguna',
            ])->save();

            $this->releasePromo($booking);

            return $refund;
        });

        $booking->load('location.provider', 'user');
        $this->notifications->sendToBookingUser($booking, 'Reservasi dibatalkan', "Booking {$booking->booking_code} telah dibatalkan.");

        if ($refund) {
            $this->notifications->sendToBookingUser(
                $booking,
                'Permintaan refund dibuat',
                'Refund sebesar Rp '.number_format($refund->amount, 0, ',', '.').' sedang ditinjau admin.'
            );
        }

        $this->notifications->sendToProvider(
            $booking->location?->provider,
            'Reservasi dibatalkan',
            "Booking {$booking->booking_code} dibatalkan oleh pengguna.",
            ['booking_id' => $booking->id],
            '/app/provider/bookings'
        );

        return $booking->fresh(['location', 'vehicle', 'payments', 'review']);
    }

    public function extend(Booking $booking, User $user, int $additionalMinutes): BookingExtension
    {
        if ($booking->user_id !== $user->id) {
            throw ValidationException::withMessages(['booking' => ['Anda tidak berhak memperpanjang reservasi ini.']]);
        }

        if (! in_array($booking->status, [Booking::STATUS_CONFIRMED, Booking::STATUS_ACTIVE], true)) {
            throw ValidationException::withMessages(['booking' => ['Reservasi ini tidak dapat diperpanjang.']]);
        }

        $rate = ParkingRate::query()
            ->where('parking_location_id', $booking->parking_location_id)
            ->where('vehicle_type_id', $booking->vehicle_type_id)
            ->where('is_active', true)
            ->firstOrFail();

        if ($additionalMinutes < 15) {
            throw ValidationException::withMessages(['duration_minutes' => ['Perpanjangan minimal 15 menit.']]);
        }

        $newEnd = $booking->end_time->copy()->addMinutes($additionalMinutes);
        $previousPrice = $rate->calculatePrice($booking->duration_minutes);
        $newPrice = $rate->calculatePrice($booking->duration_minutes + $additionalMinutes);
        $amount = max(0, $newPrice - $previousPrice);

        $this->availability->ensureAvailable($booking->location, $rate, $booking->end_time, $newEnd);

        $extension = DB::transaction(function () use ($booking, $additionalMinutes, $newEnd, $amount) {
            return BookingExtension::create([
                'booking_id' => $booking->id,
                'previous_end_time' => $booking->end_time,
                'new_end_time' => $newEnd,
                'duration_minutes' => $additionalMinutes,
                'amount' => $amount,
                'status' => 'pending',
            ]);
        });

        return $extension->load('booking');
    }

    public function checkIn(Booking $booking, User $actor): Booking
    {
        if ($booking->status !== Booking::STATUS_CONFIRMED) {
            throw ValidationException::withMessages([
                'booking' => ['Hanya reservasi terkonfirmasi yang dapat di-check-in.'],
            ]);
        }

        if (now()->lt($booking->start_time->copy()->subHour())) {
            throw ValidationException::withMessages([
                'booking' => ['Check-in dapat dilakukan paling cepat 1 jam sebelum waktu mulai.'],
            ]);
        }

        if (now()->gt($booking->end_time)) {
            throw ValidationException::withMessages([
                'booking' => ['Waktu parkir sudah berakhir. Perpanjang reservasi terlebih dahulu.'],
            ]);
        }

        $booking->forceFill([
            'status' => Booking::STATUS_ACTIVE,
            'actual_checkin' => now(),
            'checked_in_by' => $actor->id,
        ])->save();

        $booking->load('location.provider', 'user');
        $this->notifications->sendToBookingUser($booking, 'Check-in berhasil', "Selamat menikmati parkir di {$booking->location->name}.");

        return $booking->fresh(['location', 'vehicle', 'payments', 'review']);
    }

    public function checkOut(Booking $booking, User $actor): Booking
    {
        if ($booking->status !== Booking::STATUS_ACTIVE) {
            throw ValidationException::withMessages([
                'booking' => ['Hanya reservasi aktif yang dapat di-check-out.'],
            ]);
        }

        $booking->forceFill([
            'status' => Booking::STATUS_COMPLETED,
            'actual_checkout' => now(),
            'checked_out_by' => $actor->id,
        ])->save();

        $booking->load('location.provider', 'user');
        $this->notifications->sendToBookingUser(
            $booking,
            'Parkir selesai',
            "Terima kasih telah parkir di {$booking->location->name}. Bagikan ulasan Anda."
        );

        return $booking->fresh(['location', 'vehicle', 'payments', 'review']);
    }

    public function expirePending(): int
    {
        $expired = 0;

        Booking::query()
            ->where('status', Booking::STATUS_PENDING_PAYMENT)
            ->whereNotNull('expires_at')
            ->where('expires_at', '<', now())
            ->chunkById(100, function ($bookings) use (&$expired) {
                foreach ($bookings as $booking) {
                    $booking->forceFill(['status' => Booking::STATUS_EXPIRED])->save();
                    $booking->payments()->where('status', 'pending')->update(['status' => 'expired']);
                    $this->releasePromo($booking);
                    $booking->loadMissing('location.provider');
                    $this->notifications->sendToBookingUser(
                        $booking,
                        'Reservasi kedaluwarsa',
                        "Booking {$booking->booking_code} kedaluwarsa karena pembayaran tidak diselesaikan tepat waktu."
                    );
                    $expired++;
                }
            });

        return $expired;
    }

    private function releasePromo(Booking $booking): void
    {
        $redemption = PromoRedemption::query()->where('booking_id', $booking->id)->first();

        if (! $redemption) {
            return;
        }

        Promo::query()
            ->whereKey($redemption->promo_id)
            ->where('used_count', '>', 0)
            ->decrement('used_count');

        $redemption->delete();
    }

    public function assertLocationOpen(ParkingLocation $location, CarbonInterface $start, CarbonInterface $end): void
    {
        if ($location->is_24_hours) {
            return;
        }

        $start = Carbon::parse($start);
        $end = Carbon::parse($end);
        $hour = $location->operatingHours()->where('day_of_week', $start->dayOfWeek)->first();

        if (! $hour || $hour->is_closed || ! $hour->open_time || ! $hour->close_time) {
            throw ValidationException::withMessages([
                'start_time' => ['Lokasi parkir tutup pada hari tersebut.'],
            ]);
        }

        $open = Carbon::parse($start->toDateString().' '.$hour->open_time);
        $close = Carbon::parse($start->toDateString().' '.$hour->close_time);

        if ($close->lte($open)) {
            $close->addDay();
        }

        if ($start->lt($open) || $end->gt($close)) {
            throw ValidationException::withMessages([
                'start_time' => ["Lokasi parkir hanya buka pukul {$hour->open_time} sampai {$hour->close_time}."],
            ]);
        }
    }

    private function resolvePromo(User $user, ?string $code, int $baseAmount): array
    {
        if (! $code) {
            return [null, 0];
        }

        $promo = Promo::query()->where('code', strtoupper(trim($code)))->lockForUpdate()->first();

        if (! $promo || ! $promo->isCurrentlyValid()) {
            throw ValidationException::withMessages([
                'promo_code' => ['Kode promo tidak valid atau sudah kedaluwarsa.'],
            ]);
        }

        $alreadyUsed = PromoRedemption::query()
            ->where('promo_id', $promo->id)
            ->where('user_id', $user->id)
            ->exists();

        if ($alreadyUsed) {
            throw ValidationException::withMessages([
                'promo_code' => ['Anda sudah pernah menggunakan kode promo ini.'],
            ]);
        }

        if ($baseAmount < $promo->min_transaction) {
            throw ValidationException::withMessages([
                'promo_code' => ['Minimal transaksi untuk promo ini adalah Rp '.number_format($promo->min_transaction, 0, ',', '.').'.'],
            ]);
        }

        return [$promo, $promo->calculateDiscount($baseAmount)];
    }

    private function generateBookingCode(): string
    {
        do {
            $code = 'BK-'.now()->format('ymd').'-'.strtoupper(Str::random(6));
        } while (Booking::withTrashed()->where('booking_code', $code)->exists());

        return $code;
    }
}
