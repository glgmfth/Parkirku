<?php

namespace App\Console\Commands;

use App\Services\BookingService;
use Illuminate\Console\Command;

class ExpireUnpaidBookings extends Command
{
    protected $signature = 'bookings:expire-unpaid';

    protected $description = 'Batalkan reservasi yang melewati batas waktu pembayaran';

    public function handle(BookingService $bookingService): int
    {
        $count = $bookingService->expirePending();

        $this->info("{$count} reservasi kedaluwarsa diproses.");

        return self::SUCCESS;
    }
}
