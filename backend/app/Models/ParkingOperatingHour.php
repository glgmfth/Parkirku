<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ParkingOperatingHour extends Model
{
    protected $guarded = ['id'];

    protected $casts = [
        'is_closed' => 'boolean',
    ];

    public function location(): BelongsTo
    {
        return $this->belongsTo(ParkingLocation::class, 'parking_location_id');
    }
}
