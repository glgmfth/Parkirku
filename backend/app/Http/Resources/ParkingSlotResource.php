<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ParkingSlotResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'parking_location_id' => $this->parking_location_id,
            'vehicle_type_id' => $this->vehicle_type_id,
            'vehicle_type' => $this->whenLoaded('vehicleType', fn () => $this->vehicleType->name),
            'slot_code' => $this->slot_code,
            'status' => $this->status,
            'note' => $this->note,
        ];
    }
}
