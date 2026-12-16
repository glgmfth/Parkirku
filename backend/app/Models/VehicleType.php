<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class VehicleType extends Model
{
    protected $guarded = ['id'];

    protected $casts = [
        'is_active' => 'boolean',
    ];

    public function vehicles(): HasMany
    {
        return $this->hasMany(Vehicle::class);
    }

    public function rates(): HasMany
    {
        return $this->hasMany(ParkingRate::class);
    }

    public function slots(): HasMany
    {
        return $this->hasMany(ParkingSlot::class);
    }
}
