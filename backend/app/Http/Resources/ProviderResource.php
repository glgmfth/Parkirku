<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProviderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'business_name' => $this->business_name,
            'owner_name' => $this->owner_name,
            'business_address' => $this->business_address,
            'city' => $this->city,
            'province' => $this->province,
            'postal_code' => $this->postal_code,
            'phone' => $this->phone,
            'verification_status' => $this->verification_status,
            'rejection_reason' => $this->rejection_reason,
            'verified_at' => $this->verified_at?->toIso8601String(),
            'user' => $this->whenLoaded('user', fn () => [
                'id' => $this->user->id,
                'name' => $this->user->name,
                'email' => $this->user->email,
                'phone' => $this->user->phone,
                'status' => $this->user->status,
            ]),
            'bank' => [
                'name' => $this->bank_name,
                'account_number' => $this->bank_account_number,
                'account_holder' => $this->bank_account_holder,
            ],
            'documents' => $this->whenLoaded('documents', fn () => $this->documents->map(fn ($document) => [
                'id' => $document->id,
                'type' => $document->type,
                'original_name' => $document->original_name,
                'status' => $document->status,
                'note' => $document->note,
                'uploaded_at' => $document->created_at?->toIso8601String(),
            ])),
            'locations_count' => $this->whenCounted('locations'),
            'documents_count' => $this->whenCounted('documents'),
            'locations' => ParkingLocationResource::collection($this->whenLoaded('locations')),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
