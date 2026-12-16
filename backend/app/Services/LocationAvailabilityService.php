<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\ParkingLocation;
use App\Models\ParkingRate;
use Carbon\CarbonInterface;
use Illuminate\Validation\ValidationException;

class LocationAvailabilityService
{
    public function bookedCount(ParkingLocation $location, ParkingRate $rate, CarbonInterface $start, CarbonInterface $end): int
    {
        return Booking::query()
            ->where('parking_location_id', $location->id)
            ->where('vehicle_type_id', $rate->vehicle_type_id)
            ->whereIn('status', Booking::HOLDING_STATUSES)
            ->where('start_time', '<', $end)
            ->where('end_time', '>', $start)
            ->count();
    }

    public function availableSlots(ParkingLocation $location, ParkingRate $rate, CarbonInterface $start, CarbonInterface $end): int
    {
        return max(0, (int) $rate->capacity - $this->bookedCount($location, $rate, $start, $end));
    }

    public function ensureAvailable(ParkingLocation $location, ParkingRate $rate, CarbonInterface $start, CarbonInterface $end): void
    {
        if ($this->availableSlots($location, $rate, $start, $end) <= 0) {
            throw ValidationException::withMessages([
                'start_time' => ['Kapasitas parkir untuk jenis kendaraan ini sudah penuh pada rentang waktu tersebut.'],
            ]);
        }
    }

    public function availabilityForLocation(ParkingLocation $location, CarbonInterface $start, CarbonInterface $end): array
    {
        $location->loadMissing(['rates.vehicleType']);
        $booked = Booking::query()
            ->where('parking_location_id', $location->id)
            ->whereIn('status', Booking::HOLDING_STATUSES)
            ->where('start_time', '<', $end)
            ->where('end_time', '>', $start)
            ->selectRaw('vehicle_type_id, COUNT(*) as total')
            ->groupBy('vehicle_type_id')
            ->pluck('total', 'vehicle_type_id');

        return $location->rates->map(function (ParkingRate $rate) use ($booked) {
            $used = (int) ($booked[$rate->vehicle_type_id] ?? 0);

            return [
                'parking_rate_id' => $rate->id,
                'vehicle_type_id' => $rate->vehicle_type_id,
                'vehicle_type' => $rate->vehicleType?->name,
                'capacity' => (int) $rate->capacity,
                'booked' => $used,
                'available' => max(0, (int) $rate->capacity - $used),
            ];
        })->values()->all();
    }
}
