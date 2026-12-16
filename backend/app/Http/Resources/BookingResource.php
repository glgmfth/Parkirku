<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class BookingResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'booking_code' => $this->booking_code,
            'qr_token' => $this->qr_token,
            'status' => $this->status,
            'start_time' => $this->start_time?->toIso8601String(),
            'end_time' => $this->end_time?->toIso8601String(),
            'duration_minutes' => $this->duration_minutes,
            'actual_checkin' => $this->actual_checkin?->toIso8601String(),
            'actual_checkout' => $this->actual_checkout?->toIso8601String(),
            'base_amount' => $this->base_amount,
            'extension_amount' => $this->extension_amount,
            'discount_amount' => $this->discount_amount,
            'total_price' => $this->total_price,
            'expires_at' => $this->expires_at?->toIso8601String(),
            'cancelled_at' => $this->cancelled_at?->toIso8601String(),
            'cancel_reason' => $this->cancel_reason,
            'notes' => $this->notes,
            'can_cancel' => $this->isCancellable(),
            'has_review' => $this->whenLoaded('review', fn () => $this->review !== null),
            'created_at' => $this->created_at?->toIso8601String(),
            'user' => $this->whenLoaded('user', fn () => [
                'id' => $this->user->id,
                'name' => $this->user->name,
                'email' => $this->user->email,
                'phone' => $this->user->phone,
            ]),
            'vehicle' => new VehicleResource($this->whenLoaded('vehicle')),
            'vehicle_type' => new VehicleTypeResource($this->whenLoaded('vehicleType')),
            'location' => $this->whenLoaded('location', fn () => [
                'id' => $this->location->id,
                'name' => $this->location->name,
                'slug' => $this->location->slug,
                'address' => $this->location->address,
                'city' => $this->location->city,
                'phone' => $this->location->phone,
                'latitude' => $this->location->latitude,
                'longitude' => $this->location->longitude,
                'provider' => $this->location->relationLoaded('provider') ? [
                    'id' => $this->location->provider->id,
                    'business_name' => $this->location->provider->business_name,
                ] : null,
            ]),
            'payments' => PaymentResource::collection($this->whenLoaded('payments')),
            'latest_payment' => new PaymentResource($this->whenLoaded('latestPayment')),
            'extensions' => $this->whenLoaded('extensions', fn () => $this->extensions->map(fn ($extension) => [
                'id' => $extension->id,
                'previous_end_time' => $extension->previous_end_time?->toIso8601String(),
                'new_end_time' => $extension->new_end_time?->toIso8601String(),
                'duration_minutes' => $extension->duration_minutes,
                'amount' => $extension->amount,
                'status' => $extension->status,
            ])),
            'review' => new ReviewResource($this->whenLoaded('review')),
        ];
    }
}
