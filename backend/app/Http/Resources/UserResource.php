<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'status' => $this->status,
            'avatar_url' => $this->avatar_path ? Storage::disk('public')->url($this->avatar_path) : null,
            'role' => $this->primaryRoleName(),
            'roles' => $this->getRoleNames(),
            'permissions' => $this->getAllPermissions()->pluck('name')->values(),
            'provider' => $this->whenLoaded('provider', function () {
                if (! $this->provider) {
                    return null;
                }

                return [
                    'id' => $this->provider->id,
                    'business_name' => $this->provider->business_name,
                    'business_address' => $this->provider->business_address,
                    'city' => $this->provider->city,
                    'verification_status' => $this->provider->verification_status,
                    'rejection_reason' => $this->provider->rejection_reason,
                    'verified_at' => $this->provider->verified_at?->toIso8601String(),
                ];
            }),
            'email_verified_at' => $this->email_verified_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
