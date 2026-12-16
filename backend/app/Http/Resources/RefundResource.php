<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class RefundResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'payment_id' => $this->payment_id,
            'booking_id' => $this->booking_id,
            'booking_code' => $this->whenLoaded('booking', fn () => $this->booking->booking_code),
            'user' => $this->when(
                $this->relationLoaded('booking') && $this->booking?->relationLoaded('user'),
                fn () => [
                    'id' => $this->booking->user->id,
                    'name' => $this->booking->user->name,
                    'email' => $this->booking->user->email,
                ]
            ),
            'amount' => $this->amount,
            'reason' => $this->reason,
            'status' => $this->status,
            'processed_at' => $this->processed_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
