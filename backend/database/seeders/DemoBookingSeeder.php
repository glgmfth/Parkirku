<?php

namespace Database\Seeders;

use App\Models\Booking;
use App\Models\Commission;
use App\Models\ParkingLocation;
use App\Models\Payment;
use App\Models\Review;
use App\Models\User;
use App\Models\Vehicle;
use App\Models\VehicleType;
use Carbon\Carbon;
use Illuminate\Database\Seeder;

class DemoBookingSeeder extends Seeder
{
    public function run(): void
    {
        $user = User::where('email', 'user@apkparkir.test')->firstOrFail();
        $carType = VehicleType::where('slug', 'mobil')->firstOrFail();
        $motorType = VehicleType::where('slug', 'motor')->firstOrFail();

        $car = Vehicle::updateOrCreate(
            ['user_id' => $user->id, 'plate_number' => 'B 1234 XYZ'],
            [
                'vehicle_type_id' => $carType->id,
                'brand' => 'Toyota',
                'model' => 'Avanza',
                'color' => 'Hitam',
                'is_primary' => true,
            ]
        );

        $motor = Vehicle::updateOrCreate(
            ['user_id' => $user->id, 'plate_number' => 'D 5678 ABC'],
            [
                'vehicle_type_id' => $motorType->id,
                'brand' => 'Honda',
                'model' => 'Vario 125',
                'color' => 'Merah',
                'is_primary' => false,
            ]
        );

        $location = ParkingLocation::where('slug', 'parkir-basement-mall-central')->firstOrFail();
        $carRate = $location->rates()->where('vehicle_type_id', $carType->id)->firstOrFail();
        $motorRate = $location->rates()->where('vehicle_type_id', $motorType->id)->firstOrFail();
        $commissionPercentage = (float) \App\Models\Setting::get('commission_percentage', 10);

        $completedStart = now()->subDays(3)->setTime(10, 0);
        $completed = $this->createBooking([
            'booking_code' => 'BK-DEMO-0001',
            'user_id' => $user->id,
            'vehicle_id' => $car->id,
            'vehicle_type_id' => $carType->id,
            'parking_location_id' => $location->id,
            'start_time' => $completedStart,
            'end_time' => $completedStart->copy()->addHours(2),
            'duration_minutes' => 120,
            'base_amount' => $carRate->calculatePrice(120),
            'total_price' => $carRate->calculatePrice(120),
            'status' => Booking::STATUS_COMPLETED,
            'actual_checkin' => $completedStart,
            'actual_checkout' => $completedStart->copy()->addHours(2),
            'expires_at' => $completedStart->copy()->addMinutes(15),
        ]);
        $completedPayment = $this->createPayment($completed, 'TRX-DEMO-0001', 'SEED-0001', $completedStart->copy()->addMinutes(3));
        $this->createCommission($completedPayment, $completed, $commissionPercentage);

        $upcomingStart = now()->addDay()->setTime(9, 0);
        $upcoming = $this->createBooking([
            'booking_code' => 'BK-DEMO-0002',
            'user_id' => $user->id,
            'vehicle_id' => $car->id,
            'vehicle_type_id' => $carType->id,
            'parking_location_id' => $location->id,
            'start_time' => $upcomingStart,
            'end_time' => $upcomingStart->copy()->addHours(2),
            'duration_minutes' => 120,
            'base_amount' => $carRate->calculatePrice(120),
            'total_price' => $carRate->calculatePrice(120),
            'status' => Booking::STATUS_CONFIRMED,
            'expires_at' => now()->addHour(),
        ]);
        $upcomingPayment = $this->createPayment($upcoming, 'TRX-DEMO-0002', 'SEED-0002', now()->subMinutes(30));
        $this->createCommission($upcomingPayment, $upcoming, $commissionPercentage);

        $activeStart = now()->subMinutes(30);
        $active = $this->createBooking([
            'booking_code' => 'BK-DEMO-0003',
            'user_id' => $user->id,
            'vehicle_id' => $motor->id,
            'vehicle_type_id' => $motorType->id,
            'parking_location_id' => $location->id,
            'start_time' => $activeStart,
            'end_time' => $activeStart->copy()->addHours(2),
            'duration_minutes' => 120,
            'base_amount' => $motorRate->calculatePrice(120),
            'total_price' => $motorRate->calculatePrice(120),
            'status' => Booking::STATUS_ACTIVE,
            'actual_checkin' => $activeStart,
            'expires_at' => now()->subMinutes(20),
        ]);
        $activePayment = $this->createPayment($active, 'TRX-DEMO-0003', 'SEED-0003', now()->subMinutes(25));
        $this->createCommission($activePayment, $active, $commissionPercentage);

        $pendingStart = now()->addDay()->setTime(16, 0);
        $this->createBooking([
            'booking_code' => 'BK-DEMO-0004',
            'user_id' => $user->id,
            'vehicle_id' => $motor->id,
            'vehicle_type_id' => $motorType->id,
            'parking_location_id' => $location->id,
            'start_time' => $pendingStart,
            'end_time' => $pendingStart->copy()->addHours(2),
            'duration_minutes' => 120,
            'base_amount' => $motorRate->calculatePrice(120),
            'total_price' => $motorRate->calculatePrice(120),
            'status' => Booking::STATUS_PENDING_PAYMENT,
            'expires_at' => now()->addMinutes(15),
        ]);

        Review::updateOrCreate(
            ['booking_id' => $completed->id],
            [
                'user_id' => $user->id,
                'parking_location_id' => $location->id,
                'rating' => 5,
                'comment' => 'Lokasi strategis, petugas ramah, dan pembayaran QRIS sangat cepat.',
                'status' => 'published',
            ]
        );

        Review::refreshLocationRating($location);
    }

    private function createBooking(array $attributes): Booking
    {
        return Booking::updateOrCreate(
            ['booking_code' => $attributes['booking_code']],
            [
                ...$attributes,
                'qr_token' => hash('sha256', 'demo-booking-'.$attributes['booking_code']),
            ]
        );
    }

    private function createPayment(Booking $booking, string $transactionCode, string $idempotencyKey, Carbon $paidAt): Payment
    {
        return Payment::updateOrCreate(
            ['transaction_code' => $transactionCode],
            [
                'booking_id' => $booking->id,
                'gateway' => 'mock',
                'payment_method' => 'qris',
                'amount' => $booking->total_price,
                'status' => Payment::STATUS_PAID,
                'gateway_reference' => 'MOCK-'.$transactionCode,
                'idempotency_key' => $idempotencyKey,
                'paid_at' => $paidAt,
                'expires_at' => $paidAt->copy()->addMinutes(15),
            ]
        );
    }

    private function createCommission(Payment $payment, Booking $booking, float $percentage): void
    {
        $commissionAmount = (int) round($payment->amount * $percentage / 100);

        Commission::updateOrCreate(
            ['payment_id' => $payment->id],
            [
                'booking_id' => $booking->id,
                'provider_id' => $booking->location->provider_id,
                'commission_percentage' => $percentage,
                'commission_amount' => $commissionAmount,
                'provider_amount' => $payment->amount - $commissionAmount,
                'status' => 'pending',
            ]
        );
    }
}
