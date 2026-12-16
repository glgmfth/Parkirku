<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ModerateLocationRequest;
use App\Http\Resources\ParkingLocationDetailResource;
use App\Http\Resources\ParkingLocationResource;
use App\Models\ParkingLocation;
use App\Services\AuditLogger;
use App\Services\LocationAvailabilityService;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class LocationController extends Controller
{
    public function __construct(
        private readonly AuditLogger $audit,
        private readonly NotificationService $notifications,
        private readonly LocationAvailabilityService $availability,
    ) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'status' => ['nullable', Rule::in(['draft', 'pending', 'approved', 'rejected', 'inactive'])],
            'city' => ['nullable', 'string', 'max:100'],
            'provider_id' => ['nullable', 'integer', 'exists:providers,id'],
            'q' => ['nullable', 'string', 'max:100'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $query = ParkingLocation::query()
            ->with(['photos', 'provider.user', 'rates.vehicleType'])
            ->withCount(['rates', 'bookings'])
            ->latest();

        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (! empty($filters['city'])) {
            $query->where('city', 'like', '%'.$filters['city'].'%');
        }

        if (! empty($filters['provider_id'])) {
            $query->where('provider_id', $filters['provider_id']);
        }

        if (! empty($filters['q'])) {
            $search = $filters['q'];
            $query->where(fn ($builder) => $builder
                ->where('name', 'like', "%{$search}%")
                ->orWhere('address', 'like', "%{$search}%"));
        }

        return ParkingLocationResource::collection(
            $query->paginate($filters['per_page'] ?? 15)->withQueryString()
        );
    }

    public function show(ParkingLocation $location): ParkingLocationDetailResource
    {
        $location->load([
            'provider.user', 'photos', 'operatingHours', 'rates.vehicleType', 'slots.vehicleType',
            'reviews' => fn ($query) => $query->with('user')->latest()->limit(10),
        ]);

        $location->availability = $this->availability->availabilityForLocation($location, now(), now()->addHours(2));

        return new ParkingLocationDetailResource($location);
    }

    public function moderate(ModerateLocationRequest $request, ParkingLocation $location): JsonResponse
    {
        $data = $request->validated();
        $location->loadMissing('provider');
        $old = $location->only(['status', 'rejection_reason']);

        if ($data['action'] === 'approve') {
            if (! $location->provider?->isApproved()) {
                throw ValidationException::withMessages([
                    'provider' => ['Provider pemilik lokasi belum terverifikasi.'],
                ]);
            }

            if ($location->rates()->doesntExist()) {
                throw ValidationException::withMessages([
                    'rates' => ['Lokasi belum memiliki tarif aktif.'],
                ]);
            }

            $location->forceFill([
                'status' => 'approved',
                'rejection_reason' => null,
                'approved_at' => now(),
                'approved_by' => $request->user()->id,
            ])->save();

            $message = 'Lokasi parkir disetujui dan dapat dipesan pengguna.';
            $title = 'Lokasi disetujui';
            $body = "Lokasi {$location->name} telah disetujui dan tayang di pencarian.";
        } else {
            $location->forceFill([
                'status' => 'rejected',
                'rejection_reason' => $data['rejection_reason'],
                'approved_at' => null,
                'approved_by' => $request->user()->id,
            ])->save();

            $message = 'Lokasi parkir ditolak.';
            $title = 'Lokasi ditolak';
            $body = "Lokasi {$location->name} ditolak: {$data['rejection_reason']}";
        }

        $this->audit->log('location.moderated', $location, $old, $location->only(['status', 'rejection_reason']));
        $this->notifications->sendToProvider($location->provider, $title, $body, ['location_id' => $location->id], '/app/provider/locations');

        return response()->json([
            'message' => $message,
            'data' => (new ParkingLocationResource($location->fresh(['photos', 'provider', 'rates.vehicleType'])))->resolve(),
        ]);
    }
}
