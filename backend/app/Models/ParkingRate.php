<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ParkingRate extends Model
{
    protected $guarded = ['id'];

    protected $casts = [
        'is_active' => 'boolean',
        'base_price' => 'integer',
        'additional_price' => 'integer',
        'capacity' => 'integer',
    ];

    public function location(): BelongsTo
    {
        return $this->belongsTo(ParkingLocation::class, 'parking_location_id');
    }

    public function vehicleType(): BelongsTo
    {
        return $this->belongsTo(VehicleType::class);
    }

    public function calculatePrice(int $durationMinutes): int
    {
        if ($durationMinutes <= 0) {
            return 0;
        }

        $unit = max(1, $this->duration_unit_minutes);
        $baseUnits = (int) ceil($durationMinutes / $unit);
        $price = $this->base_price;

        if ($baseUnits > 1) {
            $extraUnits = $baseUnits - 1;
            $extraBlock = max(1, $this->additional_unit_minutes);
            $price += (int) ceil($extraUnits * $unit / $extraBlock) * $this->additional_price;
        }

        return $price;
    }
}
