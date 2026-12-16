<?php

namespace Tests\Concerns;

use App\Models\Booking;
use App\Models\ParkingLocation;
use App\Models\ParkingRate;
use App\Models\Provider;
use App\Models\User;
use App\Models\Vehicle;
use App\Models\VehicleType;
use App\Services\BookingService;
use App\Services\PaymentService;
use Carbon\CarbonInterface;

trait CreatesParkingFixtures
{
    protected function vehicleType(string $name = 'Mobil', string $slug = 'mobil'): VehicleType
    {
        return VehicleType::firstOrCreate(
            ['slug' => $slug],
            ['name' => $name, 'icon' => 'car', 'is_active' => true]
        );
    }

    /**
     * @return array{0: User, 1: Provider}
     */
    protected function providerAccount(string $status = 'approved'): array
    {
        $user = $this->userWithRole('provider');

        $provider = Provider::create([
            'user_id' => $user->id,
            'business_name' => 'Parkir '.$user->name,
            'owner_name' => $user->name,
            'business_address' => 'Jl. Uji No. 1',
            'city' => 'Bandung',
            'province' => 'Jawa Barat',
            'phone' => '081234567890',
            'verification_status' => $status,
            'verified_at' => $status === 'approved' ? now() : null,
        ]);

        return [$user, $provider];
    }

    protected function locationFor(Provider $provider, array $attributes = []): ParkingLocation
    {
        $name = $attributes['name'] ?? 'Parkir Uji';

        return ParkingLocation::create([
            'provider_id' => $provider->id,
            'name' => $name,
            'slug' => ParkingLocation::generateUniqueSlug($name),
            'description' => 'Lokasi parkir pengujian.',
            'address' => 'Jl. Pengujian No. 10',
            'city' => 'Bandung',
            'province' => 'Jawa Barat',
            'latitude' => -6.914744,
            'longitude' => 107.609810,
            'phone' => '081234567890',
            'is_24_hours' => true,
            'opening_time' => '00:00:00',
            'closing_time' => '23:59:00',
            'facilities' => ['CCTV', 'Lampu'],
            'status' => 'approved',
            'rating_avg' => 0,
            'reviews_count' => 0,
            ...$attributes,
        ]);
    }

    protected function rateFor(ParkingLocation $location, VehicleType $type, array $attributes = []): ParkingRate
    {
        return ParkingRate::create([
            'parking_location_id' => $location->id,
            'vehicle_type_id' => $type->id,
            'base_price' => 5000,
            'duration_unit_minutes' => 60,
            'additional_price' => 3000,
            'additional_unit_minutes' => 60,
            'capacity' => 10,
            'is_active' => true,
            ...$attributes,
        ]);
    }

    protected function vehicleFor(User $user, VehicleType $type, array $attributes = []): Vehicle
    {
        return Vehicle::create([
            'user_id' => $user->id,
            'vehicle_type_id' => $type->id,
            'brand' => 'Toyota',
            'model' => 'Avanza',
            'color' => 'Hitam',
            'plate_number' => 'B '.fake()->unique()->numerify('####').' XYZ',
            'is_primary' => true,
            ...$attributes,
        ]);
    }

    protected function paidBooking(
        User $user,
        Vehicle $vehicle,
        ParkingLocation $location,
        ?CarbonInterface $start = null,
        int $duration = 60
    ): Booking {
        $booking = app(BookingService::class)->create($user, [
            'vehicle_id' => $vehicle->id,
            'parking_location_id' => $location->id,
            'start_time' => ($start ?? now()->addHours(3))->toDateTimeString(),
            'duration_minutes' => $duration,
        ]);

        $payment = app(PaymentService::class)->createForBooking($booking, 'qris');
        app(PaymentService::class)->markPaid($payment);

        return $booking->fresh(['location.provider', 'vehicle', 'latestPayment']);
    }
}
