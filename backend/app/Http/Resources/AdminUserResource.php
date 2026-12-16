<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AdminUserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'status' => $this->status,
            'role' => $this->primaryRoleName(),
            'roles' => $this->getRoleNames(),
            'bookings_count' => $this->whenCounted('bookings'),
            'vehicles_count' => $this->whenCounted('vehicles'),
            'reviews_count' => $this->whenCounted('reviews'),
            'provider' => $this->whenLoaded('provider', fn () => $this->provider ? [
                'id' => $this->provider->id,
                'business_name' => $this->provider->business_name,
                'verification_status' => $this->provider->verification_status,
                'city' => $this->provider->city,
            ] : null),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
