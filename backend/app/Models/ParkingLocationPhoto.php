<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ParkingLocationPhoto extends Model
{
    protected $guarded = ['id'];

    protected $casts = [
        'is_cover' => 'boolean',
    ];

    public function location(): BelongsTo
    {
        return $this->belongsTo(ParkingLocation::class, 'parking_location_id');
    }
}
