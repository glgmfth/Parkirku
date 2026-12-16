<?php

namespace App\Services;

use App\Models\Commission;
use App\Models\Refund;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class RefundService
{
    public function __construct(private readonly NotificationService $notifications) {}

    public function approve(Refund $refund, User $actor): Refund
    {
        if (! in_array($refund->status, ['requested'], true)) {
            throw ValidationException::withMessages(['refund' => ['Refund ini tidak dapat disetujui pada status saat ini.']]);
        }

        $refund->forceFill(['status' => 'approved'])->save();

        $this->notifications->send(
            $refund->booking->user,
            'Refund disetujui',
            'Permintaan refund untuk booking '.$refund->booking->booking_code.' telah disetujui dan akan diproses.',
            ['refund_id' => $refund->id],
            '/app/bookings'
        );

        return $refund;
    }

    public function reject(Refund $refund, User $actor, ?string $reason = null): Refund
    {
        if (! in_array($refund->status, ['requested', 'approved'], true)) {
            throw ValidationException::withMessages(['refund' => ['Refund ini tidak dapat ditolak pada status saat ini.']]);
        }

        $refund->forceFill([
            'status' => 'rejected',
            'reason' => trim(($refund->reason ? $refund->reason.' - ' : '').($reason ?: 'Ditolak admin')),
        ])->save();

        $this->notifications->send(
            $refund->booking->user,
            'Refund ditolak',
            'Permintaan refund untuk booking '.$refund->booking->booking_code.' ditolak. '.($reason ?: ''),
            ['refund_id' => $refund->id],
            '/app/bookings'
        );

        return $refund;
    }

    public function process(Refund $refund, User $actor): Refund
    {
        if ($refund->status !== 'approved') {
            throw ValidationException::withMessages(['refund' => ['Refund harus disetujui sebelum diproses.']]);
        }

        DB::transaction(function () use ($refund, $actor) {
            $refund->forceFill([
                'status' => 'processed',
                'processed_at' => now(),
                'processed_by' => $actor->id,
            ])->save();

            $payment = $refund->payment;
            $payment->forceFill(['status' => 'refunded'])->save();

            $refund->booking->forceFill(['status' => 'refunded'])->save();

            Commission::query()
                ->where('payment_id', $payment->id)
                ->update(['status' => 'cancelled']);
        });

        $this->notifications->send(
            $refund->booking->user,
            'Refund diproses',
            'Refund sebesar Rp '.number_format($refund->amount, 0, ',', '.').' untuk booking '.$refund->booking->booking_code.' telah diproses.',
            ['refund_id' => $refund->id],
            '/app/bookings'
        );

        return $refund->fresh(['booking', 'payment']);
    }
}
