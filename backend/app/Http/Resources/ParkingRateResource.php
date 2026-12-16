<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ParkingRateResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'parking_location_id' => $this->parking_location_id,
            'vehicle_type_id' => $this->vehicle_type_id,
            'vehicle_type' => new VehicleTypeResource($this->whenLoaded('vehicleType')),
            'base_price' => $this->base_price,
            'duration_unit_minutes' => $this->duration_unit_minutes,
            'additional_price' => $this->additional_price,
            'additional_unit_minutes' => $this->additional_unit_minutes,
            'capacity' => $this->capacity,
            'is_active' => $this->is_active,
        ];
    }
}
