<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PromoResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'code' => $this->code,
            'name' => $this->name,
            'type' => $this->type,
            'value' => $this->value,
            'max_discount' => $this->max_discount,
            'min_transaction' => $this->min_transaction,
            'quota' => $this->quota,
            'used_count' => $this->used_count,
            'remaining_quota' => $this->quota === null ? null : max(0, $this->quota - $this->used_count),
            'starts_at' => $this->starts_at?->toIso8601String(),
            'ends_at' => $this->ends_at?->toIso8601String(),
            'is_active' => $this->is_active,
            'is_valid' => $this->isCurrentlyValid(),
        ];
    }
}
