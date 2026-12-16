<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\BookingExtension;
use App\Models\Commission;
use App\Models\Payment;
use App\Models\Setting;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

class PaymentService
{
    public function __construct(private readonly NotificationService $notifications) {}

    public function createForBooking(Booking $booking, string $method = 'qris'): Payment
    {
        if ($booking->status !== Booking::STATUS_PENDING_PAYMENT) {
            throw ValidationException::withMessages([
                'booking' => ['Reservasi ini tidak berada pada tahap menunggu pembayaran.'],
            ]);
        }

        if ($booking->expires_at && $booking->expires_at->isPast()) {
            throw ValidationException::withMessages([
                'booking' => ['Batas waktu pembayaran telah habis. Silakan buat reservasi baru.'],
            ]);
        }

        $existing = $booking->payments()
            ->where('status', Payment::STATUS_PENDING)
            ->where(function ($query) {
                $query->whereNull('expires_at')->orWhere('expires_at', '>', now());
            })
            ->latest()
            ->first();

        if ($existing) {
            return $existing;
        }

        $payment = DB::transaction(function () use ($booking, $method) {
            $payment = Payment::create([
                'booking_id' => $booking->id,
                'transaction_code' => $this->generateTransactionCode(),
                'gateway' => config('payment.gateway', 'mock'),
                'payment_method' => $method,
                'amount' => $booking->total_price,
                'status' => Payment::STATUS_PENDING,
                'idempotency_key' => hash('sha256', 'booking-'.$booking->id.'-'.Str::uuid()),
                'expires_at' => $booking->expires_at ?? now()->addMinutes(15),
            ]);

            $this->initiate($payment);

            return $payment->fresh();
        });

        return $payment;
    }

    public function createForExtension(BookingExtension $extension, string $method = 'qris'): Payment
    {
        if ($extension->status !== 'pending') {
            throw ValidationException::withMessages([
                'extension' => ['Perpanjangan ini tidak menunggu pembayaran.'],
            ]);
        }

        $booking = $extension->booking;

        $payment = DB::transaction(function () use ($booking, $extension, $method) {
            $payment = Payment::create([
                'booking_id' => $booking->id,
                'transaction_code' => $this->generateTransactionCode('EXT'),
                'gateway' => config('payment.gateway', 'mock'),
                'payment_method' => $method,
                'amount' => $extension->amount,
                'status' => Payment::STATUS_PENDING,
                'idempotency_key' => hash('sha256', 'extension-'.$extension->id.'-'.Str::uuid()),
                'expires_at' => now()->addMinutes(15),
            ]);

            $extension->forceFill(['payment_id' => $payment->id])->save();
            $this->initiate($payment);

            return $payment->fresh();
        });

        return $payment;
    }

    public function markPaid(Payment $payment, array $payload = [], ?string $gateway = null): Payment
    {
        if ($payment->fresh()?->status === Payment::STATUS_PAID) {
            return $payment->fresh(['booking.location.provider', 'booking.user', 'commission']);
        }

        $payment = DB::transaction(function () use ($payment, $payload, $gateway) {
            $payment = Payment::query()->lockForUpdate()->findOrFail($payment->id);

            if ($payment->status === Payment::STATUS_PAID) {
                return $payment;
            }

            $payment->forceFill([
                'status' => Payment::STATUS_PAID,
                'paid_at' => now(),
                'gateway' => $gateway ?: $payment->gateway,
                'raw_response' => array_merge($payment->raw_response ?? [], $payload),
            ])->save();

            $extension = $payment->bookingExtension;

            if ($extension && $extension->status !== 'paid') {
                $booking = $extension->booking;
                $extension->forceFill(['status' => 'paid'])->save();
                $booking->forceFill([
                    'end_time' => $extension->new_end_time,
                    'extension_amount' => $booking->extension_amount + $extension->amount,
                    'total_price' => $booking->total_price + $extension->amount,
                ])->save();
                $payment->setRelation('booking', $booking);
            } else {
                $booking = $payment->booking;

                if ($booking->status === Booking::STATUS_PENDING_PAYMENT) {
                    $booking->forceFill(['status' => Booking::STATUS_CONFIRMED])->save();
                }

                $payment->setRelation('booking', $booking);
            }

            $this->createCommission($payment);

            return $payment->fresh(['booking.location.provider', 'booking.user', 'commission']);
        });

        $booking = $payment->booking;

        if ($payment->bookingExtension) {
            $this->notifications->sendToBookingUser(
                $booking,
                'Perpanjangan berhasil',
                "Perpanjangan parkir {$booking->booking_code} telah dibayar. Waktu selesai baru: {$booking->end_time->format('d M Y H:i')}."
            );
        } else {
            $this->notifications->sendToBookingUser(
                $booking,
                'Pembayaran berhasil',
                "Pembayaran {$payment->transaction_code} diterima. Reservasi {$booking->booking_code} telah dikonfirmasi."
            );
        }

        $this->notifications->sendToProvider(
            $booking->location?->provider,
            'Pembayaran diterima',
            "Booking {$booking->booking_code} telah dibayar sebesar Rp ".number_format($payment->amount, 0, ',', '.').'.',
            ['booking_id' => $booking->id],
            '/app/provider/bookings'
        );

        return $payment;
    }

    public function markFailed(Payment $payment, array $payload = []): Payment
    {
        if ($payment->status === Payment::STATUS_PAID) {
            return $payment;
        }

        $payment->forceFill([
            'status' => Payment::STATUS_FAILED,
            'raw_response' => array_merge($payment->raw_response ?? [], $payload),
        ])->save();

        return $payment;
    }

    public function markExpired(Payment $payment): Payment
    {
        if ($payment->status === Payment::STATUS_PAID) {
            return $payment;
        }

        $payment->forceFill(['status' => Payment::STATUS_EXPIRED])->save();

        return $payment;
    }

    public function createCommission(Payment $payment): ?Commission
    {
        if ($payment->status !== Payment::STATUS_PAID) {
            return null;
        }

        $booking = $payment->booking;
        $provider = $booking?->location?->provider;

        if (! $provider) {
            return null;
        }

        $percentage = (float) Setting::get('commission_percentage', config('payment.commission_percentage', 10));
        $commissionAmount = (int) round($payment->amount * $percentage / 100);

        return Commission::firstOrCreate(
            ['payment_id' => $payment->id],
            [
                'booking_id' => $booking->id,
                'provider_id' => $provider->id,
                'commission_percentage' => $percentage,
                'commission_amount' => $commissionAmount,
                'provider_amount' => max(0, $payment->amount - $commissionAmount),
                'status' => 'pending',
            ]
        );
    }

    private function initiate(Payment $payment): void
    {
        if ($payment->gateway === 'midtrans') {
            $this->initiateMidtrans($payment);

            return;
        }

        $payment->forceFill([
            'raw_response' => [
                'driver' => 'mock',
                'instructions' => [
                    'type' => $payment->payment_method,
                    'message' => 'Pembayaran simulasi. Gunakan tombol "Bayar Sekarang" pada mode development.',
                ],
                'expires_at' => $payment->expires_at?->toIso8601String(),
            ],
        ])->save();
    }

    private function initiateMidtrans(Payment $payment): void
    {
        $serverKey = config('payment.midtrans.server_key');

        if (! $serverKey) {
            throw ValidationException::withMessages([
                'payment' => ['MIDTRANS_SERVER_KEY belum dikonfigurasi.'],
            ]);
        }

        \Midtrans\Config::$serverKey = $serverKey;
        \Midtrans\Config::$isProduction = (bool) config('payment.midtrans.is_production');
        \Midtrans\Config::$isSanitized = (bool) config('payment.midtrans.is_sanitized');
        \Midtrans\Config::$is3ds = (bool) config('payment.midtrans.is_3ds');

        $booking = $payment->booking;

        try {
            $transaction = \Midtrans\Snap::createTransaction([
                'transaction_details' => [
                    'order_id' => $payment->transaction_code,
                    'gross_amount' => $payment->amount,
                ],
                'item_details' => [[
                    'id' => (string) $booking->id,
                    'price' => $payment->amount,
                    'quantity' => 1,
                    'name' => Str::limit('Parkir '.$booking->location->name, 50),
                ]],
                'customer_details' => [
                    'first_name' => $booking->user->name,
                    'email' => $booking->user->email,
                    'phone' => $booking->user->phone,
                ],
                'callbacks' => [
                    'finish' => rtrim(config('services.frontend_url'), '/').'/app/bookings',
                ],
            ]);

            $payment->forceFill([
                'raw_response' => [
                    'driver' => 'midtrans',
                    'token' => $transaction->token ?? null,
                    'redirect_url' => $transaction->redirect_url ?? null,
                    'client_key' => config('payment.midtrans.client_key'),
                    'is_production' => (bool) config('payment.midtrans.is_production'),
                ],
            ])->save();
        } catch (Throwable $exception) {
            report($exception);

            throw ValidationException::withMessages([
                'payment' => ['Gagal membuat transaksi Midtrans: '.$exception->getMessage()],
            ]);
        }
    }

    private function generateTransactionCode(string $prefix = 'TRX'): string
    {
        do {
            $code = $prefix.'-'.now()->format('ymd').'-'.strtoupper(Str::random(8));
        } while (Payment::where('transaction_code', $code)->exists());

        return $code;
    }
}
