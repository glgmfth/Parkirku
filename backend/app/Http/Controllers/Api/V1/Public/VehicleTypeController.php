<?php

namespace App\Http\Controllers\Api\V1\Public;

use App\Http\Controllers\Controller;
use App\Http\Resources\VehicleTypeResource;
use App\Models\VehicleType;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class VehicleTypeController extends Controller
{
    public function index(): AnonymousResourceCollection
    {
        return VehicleTypeResource::collection(
            VehicleType::query()->where('is_active', true)->orderBy('name')->get()
        );
    }
}
