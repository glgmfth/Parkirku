<?php

namespace App\Http\Controllers\Api\V1\Public;

use App\Http\Controllers\Controller;
use App\Http\Resources\ParkingLocationDetailResource;
use App\Http\Resources\ParkingLocationResource;
use App\Http\Resources\ReviewResource;
use App\Models\Booking;
use App\Models\ParkingLocation;
use App\Models\Review;
use App\Services\LocationAvailabilityService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\ValidationException;

class LocationController extends Controller
{
    public function __construct(private readonly LocationAvailabilityService $availability) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'city' => ['nullable', 'string', 'max:100'],
            'vehicle_type_id' => ['nullable', 'integer', 'exists:vehicle_types,id'],
            'min_price' => ['nullable', 'integer', 'min:0'],
            'max_price' => ['nullable', 'integer', 'min:0'],
            'rating_min' => ['nullable', 'numeric', 'between:0,5'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'radius_km' => ['nullable', 'numeric', 'min:0.1', 'max:100'],
            'sort' => ['nullable', 'in:distance,price_asc,price_desc,rating,newest'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $query = ParkingLocation::query()
            ->approved()
            ->with(['photos', 'rates.vehicleType', 'provider'])
            ->withCount('rates')
            ->whereHas('provider', fn ($builder) => $builder->where('verification_status', 'approved'));

        if (! empty($filters['q'])) {
            $search = $filters['q'];
            $query->where(function ($builder) use ($search) {
                $builder->where('name', 'like', "%{$search}%")
                    ->orWhere('address', 'like', "%{$search}%")
                    ->orWhere('city', 'like', "%{$search}%");
            });
        }

        if (! empty($filters['city'])) {
            $query->where('city', 'like', '%'.$filters['city'].'%');
        }

        if (! empty($filters['vehicle_type_id'])) {
            $query->whereHas('rates', fn ($builder) => $builder
                ->where('vehicle_type_id', $filters['vehicle_type_id'])
                ->where('is_active', true));
        }

        if (isset($filters['min_price'])) {
            $query->whereHas('rates', fn ($builder) => $builder->where('base_price', '>=', $filters['min_price']));
        }

        if (isset($filters['max_price'])) {
            $query->whereHas('rates', fn ($builder) => $builder->where('base_price', '<=', $filters['max_price']));
        }

        if (isset($filters['rating_min'])) {
            $query->where('rating_avg', '>=', $filters['rating_min']);
        }

        $hasCoordinates = isset($filters['latitude'], $filters['longitude']);
        $distanceExpression = null;

        if ($hasCoordinates) {
            $lat = (float) $filters['latitude'];
            $lng = (float) $filters['longitude'];
            $distanceExpression = '(6371 * acos(least(1, cos(radians(?)) * cos(radians(latitude)) * cos(radians(longitude) - radians(?)) + sin(radians(?)) * sin(radians(latitude)))))';

            $query->select('parking_locations.*')
                ->selectRaw("{$distanceExpression} as distance_km", [$lat, $lng, $lat])
                ->havingRaw('distance_km <= ?', [(float) ($filters['radius_km'] ?? 25)]);
        }

        $sort = $filters['sort'] ?? ($hasCoordinates ? 'distance' : 'newest');

        match ($sort) {
            'distance' => $hasCoordinates
                ? $query->orderBy('distance_km')
                : $query->latest(),
            'price_asc' => $query->orderBy(
                \App\Models\ParkingRate::select('base_price')
                    ->whereColumn('parking_location_id', 'parking_locations.id')
                    ->orderBy('base_price')
                    ->limit(1)
            ),
            'price_desc' => $query->orderByDesc(
                \App\Models\ParkingRate::select('base_price')
                    ->whereColumn('parking_location_id', 'parking_locations.id')
                    ->orderByDesc('base_price')
                    ->limit(1)
            ),
            'rating' => $query->orderByDesc('rating_avg')->orderByDesc('reviews_count'),
            default => $query->latest(),
        };

        $paginator = $query->paginate($filters['per_page'] ?? 12)->withQueryString();
        $ids = $paginator->getCollection()->pluck('id');

        $booked = collect();
        if ($ids->isNotEmpty()) {
            $booked = Booking::query()
                ->whereIn('parking_location_id', $ids)
                ->whereIn('status', Booking::HOLDING_STATUSES)
                ->where('start_time', '<', now()->addHour())
                ->where('end_time', '>', now())
                ->selectRaw('parking_location_id, vehicle_type_id, COUNT(*) as total')
                ->groupBy('parking_location_id', 'vehicle_type_id')
                ->get()
                ->groupBy('parking_location_id');
        }

        $paginator->getCollection()->transform(function (ParkingLocation $location) use ($booked) {
            $usedByType = $booked->get($location->id, collect())->pluck('total', 'vehicle_type_id');
            $available = $location->rates->sum(function ($rate) use ($usedByType) {
                return max(0, (int) $rate->capacity - (int) ($usedByType[$rate->vehicle_type_id] ?? 0));
            });

            $location->available_now = $available;

            return $location;
        });

        return ParkingLocationResource::collection($paginator);
    }

    public function show(Request $request, ParkingLocation $location): ParkingLocationDetailResource|JsonResponse
    {
        if ($location->status !== 'approved' || ! $location->provider?->isApproved()) {
            return response()->json(['message' => 'Lokasi parkir tidak ditemukan.'], 404);
        }

        $filters = $request->validate([
            'start_time' => ['nullable', 'date'],
            'end_time' => ['nullable', 'date', 'after:start_time'],
        ]);

        $start = isset($filters['start_time']) ? Carbon::parse($filters['start_time']) : now();
        $end = isset($filters['end_time']) ? Carbon::parse($filters['end_time']) : $start->copy()->addHours(2);

        if ($start->diffInDays($end) > 7) {
            throw ValidationException::withMessages([
                'end_time' => ['Rentang ketersediaan maksimal 7 hari.'],
            ]);
        }

        $location->load([
            'provider',
            'photos',
            'operatingHours',
            'rates.vehicleType',
            'reviews' => fn ($query) => $query->published()->with('user')->latest()->limit(10),
        ]);

        $location->availability = $this->availability->availabilityForLocation($location, $start, $end);

        return new ParkingLocationDetailResource($location);
    }

    public function reviews(ParkingLocation $location): AnonymousResourceCollection
    {
        abort_unless($location->status === 'approved', 404);

        return ReviewResource::collection(
            Review::query()
                ->published()
                ->where('parking_location_id', $location->id)
                ->with('user')
                ->latest()
                ->paginate(10)
        );
    }

    public function availability(Request $request, ParkingLocation $location): JsonResponse
    {
        abort_unless($location->status === 'approved', 404);

        $filters = $request->validate([
            'start_time' => ['required', 'date'],
            'end_time' => ['required', 'date', 'after:start_time'],
        ]);

        $location->load('rates.vehicleType');

        return response()->json([
            'data' => $this->availability->availabilityForLocation(
                $location,
                Carbon::parse($filters['start_time']),
                Carbon::parse($filters['end_time'])
            ),
        ]);
    }
}
