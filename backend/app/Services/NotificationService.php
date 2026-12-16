<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\Provider;
use App\Models\User;
use App\Notifications\PlatformNotification;
use Throwable;

class NotificationService
{
    public function send(?User $user, string $title, string $message, array $data = [], ?string $url = null): void
    {
        if (! $user) {
            return;
        }

        try {
            $user->notify(new PlatformNotification($title, $message, $data, $url));
        } catch (Throwable $exception) {
            report($exception);
        }
    }

    public function sendToProvider(?Provider $provider, string $title, string $message, array $data = [], ?string $url = null): void
    {
        if (! $provider) {
            return;
        }

        $this->send($provider->user, $title, $message, $data, $url);
    }

    public function sendToBookingUser(Booking $booking, string $title, string $message, ?string $url = null): void
    {
        $this->send($booking->user, $title, $message, [
            'booking_id' => $booking->id,
            'booking_code' => $booking->booking_code,
        ], $url ?? '/app/bookings');
    }
}
