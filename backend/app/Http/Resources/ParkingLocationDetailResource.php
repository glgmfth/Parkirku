<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

class ParkingLocationDetailResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $availability = collect($this->availability ?? [])->keyBy('parking_rate_id');

        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'description' => $this->description,
            'address' => $this->address,
            'city' => $this->city,
            'province' => $this->province,
            'postal_code' => $this->postal_code,
            'latitude' => $this->latitude,
            'longitude' => $this->longitude,
            'phone' => $this->phone,
            'is_24_hours' => $this->is_24_hours,
            'opening_time' => $this->opening_time,
            'closing_time' => $this->closing_time,
            'facilities' => $this->facilities ?? [],
            'status' => $this->status,
            'rating_avg' => $this->rating_avg,
            'reviews_count' => $this->reviews_count,
            'is_open_now' => $this->isOpenNow(),
            'provider' => $this->whenLoaded('provider', fn () => [
                'id' => $this->provider->id,
                'business_name' => $this->provider->business_name,
                'phone' => $this->provider->phone,
                'verification_status' => $this->provider->verification_status,
            ]),
            'photos' => $this->whenLoaded('photos', fn () => $this->photos->map(fn ($photo) => [
                'id' => $photo->id,
                'url' => Storage::disk('public')->url($photo->path),
                'is_cover' => $photo->is_cover,
            ])),
            'operating_hours' => $this->whenLoaded('operatingHours', fn () => $this->operatingHours->sortBy('day_of_week')->map(fn ($hour) => [
                'day_of_week' => $hour->day_of_week,
                'is_closed' => $hour->is_closed,
                'open_time' => $hour->open_time,
                'close_time' => $hour->close_time,
            ])->values()),
            'rates' => $this->whenLoaded('rates', fn () => $this->rates->map(fn ($rate) => [
                'id' => $rate->id,
                'vehicle_type_id' => $rate->vehicle_type_id,
                'vehicle_type' => $rate->vehicleType?->name,
                'vehicle_type_slug' => $rate->vehicleType?->slug,
                'base_price' => $rate->base_price,
                'duration_unit_minutes' => $rate->duration_unit_minutes,
                'additional_price' => $rate->additional_price,
                'additional_unit_minutes' => $rate->additional_unit_minutes,
                'capacity' => $rate->capacity,
                'available' => $availability[$rate->id]['available'] ?? null,
                'is_active' => $rate->is_active,
            ])),
            'reviews' => ReviewResource::collection($this->whenLoaded('reviews')),
        ];
    }
}
