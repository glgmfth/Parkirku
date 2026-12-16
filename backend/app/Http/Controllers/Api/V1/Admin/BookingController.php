<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\BookingResource;
use App\Models\Booking;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

class BookingController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'status' => ['nullable', Rule::in([
                'pending_payment', 'confirmed', 'active', 'completed', 'cancelled', 'expired', 'refunded',
            ])],
            'q' => ['nullable', 'string', 'max:50'],
            'date' => ['nullable', 'date_format:Y-m-d'],
            'location_id' => ['nullable', 'integer', 'exists:parking_locations,id'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $query = Booking::query()
            ->with(['user', 'vehicle', 'vehicleType', 'location.provider', 'latestPayment'])
            ->latest();

        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (! empty($filters['q'])) {
            $search = $filters['q'];
            $query->where(function ($builder) use ($search) {
                $builder->where('booking_code', 'like', "%{$search}%")
                    ->orWhereHas('user', fn ($user) => $user
                        ->where('name', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%"))
                    ->orWhereHas('vehicle', fn ($vehicle) => $vehicle->where('plate_number', 'like', "%{$search}%"));
            });
        }

        if (! empty($filters['date'])) {
            $query->whereDate('start_time', $filters['date']);
        }

        if (! empty($filters['location_id'])) {
            $query->where('parking_location_id', $filters['location_id']);
        }

        return BookingResource::collection(
            $query->paginate($filters['per_page'] ?? 20)->withQueryString()
        );
    }

    public function show(Booking $booking): BookingResource
    {
        return new BookingResource($booking->load([
            'user', 'vehicle.vehicleType', 'vehicleType', 'location.provider', 'payments',
            'latestPayment', 'extensions.payment', 'review', 'commission',
        ]));
    }
}
