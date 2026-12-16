<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Promo extends Model
{
    protected $guarded = ['id'];

    protected $casts = [
        'value' => 'integer',
        'max_discount' => 'integer',
        'min_transaction' => 'integer',
        'quota' => 'integer',
        'used_count' => 'integer',
        'starts_at' => 'datetime',
        'ends_at' => 'datetime',
        'is_active' => 'boolean',
    ];

    public function redemptions(): HasMany
    {
        return $this->hasMany(PromoRedemption::class);
    }

    public function isCurrentlyValid(): bool
    {
        if (! $this->is_active) {
            return false;
        }
        if ($this->starts_at && now()->lt($this->starts_at)) {
            return false;
        }
        if ($this->ends_at && now()->gt($this->ends_at)) {
            return false;
        }
        if ($this->quota !== null && $this->used_count >= $this->quota) {
            return false;
        }

        return true;
    }

    public function calculateDiscount(int $amount): int
    {
        if ($amount < $this->min_transaction) {
            return 0;
        }

        $discount = $this->type === 'percentage'
            ? (int) floor($amount * $this->value / 100)
            : (int) $this->value;

        if ($this->max_discount !== null) {
            $discount = min($discount, $this->max_discount);
        }

        return max(0, min($discount, $amount));
    }
}
