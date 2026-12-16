<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PaymentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $raw = $this->raw_response ?? [];

        return [
            'id' => $this->id,
            'booking_id' => $this->booking_id,
            'booking_code' => $this->whenLoaded('booking', fn () => $this->booking->booking_code),
            'transaction_code' => $this->transaction_code,
            'gateway' => $this->gateway,
            'payment_method' => $this->payment_method,
            'amount' => $this->amount,
            'status' => $this->status,
            'gateway_reference' => $this->gateway_reference,
            'paid_at' => $this->paid_at?->toIso8601String(),
            'expires_at' => $this->expires_at?->toIso8601String(),
            'snap_token' => $raw['token'] ?? null,
            'redirect_url' => $raw['redirect_url'] ?? null,
            'client_key' => $raw['client_key'] ?? null,
            'is_production' => $raw['is_production'] ?? false,
            'instructions' => $raw['instructions'] ?? null,
            'is_mock' => $this->gateway === 'mock',
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
