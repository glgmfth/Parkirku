<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\ParkingLocation;
use App\Models\Provider;
use App\Models\User;

class AccessService
{
    public function providerFor(User $user): ?Provider
    {
        return $user->provider()->first();
    }

    public function canManageLocation(User $user, ParkingLocation $location): bool
    {
        if ($user->hasRole('admin')) {
            return true;
        }

        if ($user->hasRole('provider')) {
            return $location->provider?->user_id === $user->id;
        }

        return false;
    }

    public function canViewBooking(User $user, Booking $booking): bool
    {
        if ($user->hasRole('admin')) {
            return true;
        }

        if ($booking->user_id === $user->id) {
            return true;
        }

        $location = $booking->location;

        return $location !== null && $this->canManageLocation($user, $location);
    }

    public function canOperateBooking(User $user, Booking $booking): bool
    {
        if ($user->hasRole('admin')) {
            return true;
        }

        $location = $booking->location;

        return $location !== null && $this->canManageLocation($user, $location);
    }
}
