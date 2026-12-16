<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

class ParkingLocationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $cover = $this->relationLoaded('photos')
            ? ($this->photos->firstWhere('is_cover', true) ?? $this->photos->first())?->path
            : null;

        $prices = $this->relationLoaded('rates')
            ? $this->rates->pluck('base_price')
            : collect();

        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'address' => $this->address,
            'city' => $this->city,
            'province' => $this->province,
            'latitude' => $this->latitude,
            'longitude' => $this->longitude,
            'is_24_hours' => $this->is_24_hours,
            'opening_time' => $this->opening_time,
            'closing_time' => $this->closing_time,
            'status' => $this->status,
            'rating_avg' => $this->rating_avg,
            'reviews_count' => $this->reviews_count,
            'facilities' => $this->facilities ?? [],
            'cover_photo_url' => $cover ? Storage::disk('public')->url($cover) : null,
            'min_price' => $prices->isNotEmpty() ? (int) $prices->min() : null,
            'max_price' => $prices->isNotEmpty() ? (int) $prices->max() : null,
            'distance_km' => $this->when(isset($this->distance_km), fn () => round((float) $this->distance_km, 2)),
            'provider' => $this->whenLoaded('provider', fn () => [
                'id' => $this->provider->id,
                'business_name' => $this->provider->business_name,
                'verification_status' => $this->provider->verification_status,
            ]),
            'rates_count' => $this->whenCounted('rates'),
            'available_now' => $this->when(isset($this->available_now), fn () => (int) $this->available_now),
        ];
    }
}
