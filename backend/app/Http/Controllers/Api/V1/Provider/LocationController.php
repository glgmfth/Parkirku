<?php

namespace App\Http\Controllers\Api\V1\Provider;

use App\Http\Controllers\Controller;
use App\Http\Requests\Location\StoreLocationRequest;
use App\Http\Requests\Location\UpdateLocationRequest;
use App\Http\Resources\ParkingLocationDetailResource;
use App\Http\Resources\ParkingLocationResource;
use App\Models\ParkingLocation;
use App\Models\Provider;
use App\Services\AuditLogger;
use App\Services\LocationAvailabilityService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class LocationController extends Controller
{
    public function __construct(
        private readonly AuditLogger $audit,
        private readonly LocationAvailabilityService $availability,
    ) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $provider = $this->provider($request);

        $filters = $request->validate([
            'status' => ['nullable', Rule::in(['draft', 'pending', 'approved', 'rejected', 'inactive'])],
            'q' => ['nullable', 'string', 'max:100'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $query = $provider->locations()
            ->with(['photos', 'rates.vehicleType'])
            ->withCount(['rates', 'bookings', 'slots'])
            ->latest();

        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (! empty($filters['q'])) {
            $search = $filters['q'];
            $query->where(fn ($builder) => $builder
                ->where('name', 'like', "%{$search}%")
                ->orWhere('address', 'like', "%{$search}%"));
        }

        return ParkingLocationResource::collection(
            $query->paginate($filters['per_page'] ?? 10)->withQueryString()
        );
    }

    public function store(StoreLocationRequest $request): JsonResponse
    {
        $provider = $this->provider($request);
        $data = $request->validated();

        $location = DB::transaction(function () use ($provider, $data) {
            $is24 = (bool) ($data['is_24_hours'] ?? false);

            $location = ParkingLocation::create([
                'provider_id' => $provider->id,
                'name' => $data['name'],
                'slug' => ParkingLocation::generateUniqueSlug($data['name']),
                'description' => $data['description'] ?? null,
                'address' => $data['address'],
                'city' => $data['city'],
                'province' => $data['province'] ?? null,
                'postal_code' => $data['postal_code'] ?? null,
                'latitude' => $data['latitude'],
                'longitude' => $data['longitude'],
                'phone' => $data['phone'] ?? $provider->phone,
                'opening_time' => $is24 ? '00:00:00' : $data['opening_time'],
                'closing_time' => $is24 ? '23:59:00' : $data['closing_time'],
                'is_24_hours' => $is24,
                'facilities' => $data['facilities'] ?? [],
                'status' => 'draft',
            ]);

            $this->syncHours($location);

            return $location;
        });

        $this->audit->log('location.created', $location, [], ['name' => $location->name]);

        return response()->json([
            'message' => 'Lokasi parkir berhasil dibuat sebagai draft. Lengkapi foto, tarif, dan slot sebelum diajukan.',
            'data' => (new ParkingLocationResource($location->load(['photos', 'rates.vehicleType'])))->resolve(),
        ], 201);
    }

    public function show(Request $request, ParkingLocation $location): ParkingLocationDetailResource
    {
        $this->authorizeLocation($request, $location);

        $location->load([
            'provider', 'photos', 'operatingHours', 'rates.vehicleType', 'slots.vehicleType',
            'reviews' => fn ($query) => $query->with('user')->latest()->limit(10),
        ]);

        $location->availability = $this->availability->availabilityForLocation(
            $location,
            now(),
            now()->addHours(2)
        );

        return new ParkingLocationDetailResource($location);
    }

    public function update(UpdateLocationRequest $request, ParkingLocation $location): JsonResponse
    {
        $this->authorizeLocation($request, $location);
        $data = $request->validated();
        $old = $location->only(['name', 'address', 'city', 'status', 'opening_time', 'closing_time', 'is_24_hours']);

        if (isset($data['name']) && $data['name'] !== $location->name) {
            $data['slug'] = ParkingLocation::generateUniqueSlug($data['name']);
        }

        if ($location->status === 'approved' && ($data['status'] ?? null) === 'draft') {
            unset($data['status']);
        }

        $location->update($data);

        if (isset($data['opening_time']) || isset($data['closing_time']) || isset($data['is_24_hours'])) {
            $this->syncHours($location->fresh());
        }

        $this->audit->log('location.updated', $location, $old, $location->only(array_keys($old)));

        return response()->json([
            'message' => 'Lokasi parkir berhasil diperbarui.',
            'data' => (new ParkingLocationDetailResource($location->fresh([
                'provider', 'photos', 'operatingHours', 'rates.vehicleType', 'slots.vehicleType',
            ])))->resolve(),
        ]);
    }

    public function destroy(Request $request, ParkingLocation $location): JsonResponse
    {
        $this->authorizeLocation($request, $location);

        if ($location->bookings()->whereIn('status', ['pending_payment', 'confirmed', 'active'])->exists()) {
            return response()->json([
                'message' => 'Lokasi masih memiliki reservasi berjalan dan tidak dapat dihapus.',
            ], 422);
        }

        $this->audit->log('location.deleted', $location, ['name' => $location->name]);
        $location->delete();

        return response()->json(['message' => 'Lokasi parkir berhasil dihapus.']);
    }

    public function submit(Request $request, ParkingLocation $location): JsonResponse
    {
        $provider = $this->provider($request);
        $this->authorizeLocation($request, $location);

        if (! $provider->isApproved()) {
            throw ValidationException::withMessages([
                'provider' => ['Verifikasi profil usaha Anda harus disetujui admin sebelum mengajukan lokasi.'],
            ]);
        }

        if ($location->status === 'approved') {
            return response()->json(['message' => 'Lokasi ini sudah disetujui.']);
        }

        if ($location->rates()->doesntExist()) {
            throw ValidationException::withMessages([
                'rates' => ['Tambahkan minimal satu tarif kendaraan sebelum mengajukan lokasi.'],
            ]);
        }

        $location->forceFill([
            'status' => 'pending',
            'rejection_reason' => null,
        ])->save();

        $this->audit->log('location.submitted', $location);

        return response()->json([
            'message' => 'Lokasi diajukan untuk moderasi admin.',
            'data' => (new ParkingLocationResource($location->fresh(['photos', 'rates.vehicleType'])))->resolve(),
        ]);
    }

    public function storePhoto(Request $request, ParkingLocation $location): JsonResponse
    {
        $this->authorizeLocation($request, $location);

        $data = $request->validate([
            'photo' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'is_cover' => ['sometimes', 'boolean'],
        ]);

        $path = $request->file('photo')->store('parking-locations/'.$location->id, 'public');
        $makeCover = (bool) ($data['is_cover'] ?? false) || $location->photos()->doesntExist();

        if ($makeCover) {
            $location->photos()->update(['is_cover' => false]);
        }

        $photo = $location->photos()->create([
            'path' => $path,
            'is_cover' => $makeCover,
            'sort_order' => (int) $location->photos()->max('sort_order') + 1,
        ]);

        return response()->json([
            'message' => 'Foto lokasi berhasil diunggah.',
            'data' => [
                'id' => $photo->id,
                'url' => Storage::disk('public')->url($photo->path),
                'is_cover' => $photo->is_cover,
            ],
        ], 201);
    }

    public function destroyPhoto(Request $request, ParkingLocation $location, int $photo): JsonResponse
    {
        $this->authorizeLocation($request, $location);
        $record = $location->photos()->findOrFail($photo);

        Storage::disk('public')->delete($record->path);
        $record->delete();

        if (! $location->photos()->where('is_cover', true)->exists()) {
            $location->photos()->first()?->forceFill(['is_cover' => true])->save();
        }

        return response()->json(['message' => 'Foto lokasi berhasil dihapus.']);
    }

    public function setCoverPhoto(Request $request, ParkingLocation $location, int $photo): JsonResponse
    {
        $this->authorizeLocation($request, $location);
        $record = $location->photos()->findOrFail($photo);

        DB::transaction(function () use ($location, $record) {
            $location->photos()->update(['is_cover' => false]);
            $record->forceFill(['is_cover' => true])->save();
        });

        return response()->json(['message' => 'Foto utama berhasil diubah.']);
    }

    public function hours(Request $request, ParkingLocation $location): JsonResponse
    {
        $this->authorizeLocation($request, $location);

        $data = $request->validate([
            'hours' => ['required', 'array', 'size:7'],
            'hours.*.day_of_week' => ['required', 'integer', 'between:0,6', 'distinct'],
            'hours.*.is_closed' => ['required', 'boolean'],
            'hours.*.open_time' => ['nullable', 'date_format:H:i'],
            'hours.*.close_time' => ['nullable', 'date_format:H:i'],
        ]);

        foreach ($data['hours'] as $hour) {
            if (! $hour['is_closed'] && (empty($hour['open_time']) || empty($hour['close_time']))) {
                throw ValidationException::withMessages([
                    'hours' => ['Jam buka dan tutup wajib diisi untuk hari yang buka.'],
                ]);
            }
        }

        DB::transaction(function () use ($location, $data) {
            foreach ($data['hours'] as $hour) {
                $location->operatingHours()->updateOrCreate(
                    ['day_of_week' => $hour['day_of_week']],
                    [
                        'is_closed' => $hour['is_closed'],
                        'open_time' => $hour['is_closed'] ? null : $hour['open_time'].':00',
                        'close_time' => $hour['is_closed'] ? null : $hour['close_time'].':00',
                    ]
                );
            }

            $this->syncLocationFromHours($location);
        });

        $this->audit->log('location.hours_updated', $location);

        return response()->json([
            'message' => 'Jam operasional berhasil diperbarui.',
            'data' => $location->fresh('operatingHours')->operatingHours->sortBy('day_of_week')->values(),
        ]);
    }

    private function provider(Request $request): Provider
    {
        $provider = $request->user()->provider()->first();
        abort_unless($provider, 404, 'Profil usaha belum tersedia.');

        return $provider;
    }

    private function authorizeLocation(Request $request, ParkingLocation $location): void
    {
        abort_unless(
            $location->provider_id === $this->provider($request)->id,
            403,
            'Anda tidak berhak mengelola lokasi parkir ini.'
        );
    }

    private function syncHours(ParkingLocation $location): void
    {
        for ($day = 0; $day <= 6; $day++) {
            $location->operatingHours()->updateOrCreate(
                ['day_of_week' => $day],
                [
                    'is_closed' => false,
                    'open_time' => $location->is_24_hours ? '00:00:00' : ($location->opening_time ?: '00:00:00'),
                    'close_time' => $location->is_24_hours ? '23:59:00' : ($location->closing_time ?: '23:59:00'),
                ]
            );
        }
    }

    private function syncLocationFromHours(ParkingLocation $location): void
    {
        $openHours = $location->operatingHours()->where('is_closed', false)->get();

        if ($openHours->isEmpty()) {
            $location->forceFill(['is_24_hours' => false])->save();

            return;
        }

        $is24 = $openHours->every(fn ($hour) => substr((string) $hour->open_time, 0, 5) === '00:00'
            && in_array(substr((string) $hour->close_time, 0, 5), ['23:59', '00:00'], true));

        $location->forceFill([
            'is_24_hours' => $is24,
            'opening_time' => $openHours->min('open_time'),
            'closing_time' => $openHours->max('close_time'),
        ])->save();
    }
}
