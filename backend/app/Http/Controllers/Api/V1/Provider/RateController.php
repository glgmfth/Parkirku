<?php

namespace App\Http\Controllers\Api\V1\Provider;

use App\Http\Controllers\Controller;
use App\Http\Requests\Rate\StoreRateRequest;
use App\Http\Requests\Rate\UpdateRateRequest;
use App\Http\Resources\ParkingRateResource;
use App\Models\ParkingLocation;
use App\Models\ParkingRate;
use App\Models\Provider;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\ValidationException;

class RateController extends Controller
{
    public function __construct(private readonly AuditLogger $audit) {}

    public function index(Request $request, ParkingLocation $location): AnonymousResourceCollection
    {
        $this->authorizeLocation($request, $location);

        return ParkingRateResource::collection(
            $location->rates()->with('vehicleType')->get()
        );
    }

    public function store(StoreRateRequest $request, ParkingLocation $location): JsonResponse
    {
        $this->authorizeLocation($request, $location);
        $data = $request->validated();

        if ($location->rates()->where('vehicle_type_id', $data['vehicle_type_id'])->exists()) {
            throw ValidationException::withMessages([
                'vehicle_type_id' => ['Tarif untuk jenis kendaraan ini sudah ada di lokasi tersebut.'],
            ]);
        }

        $rate = $location->rates()->create([
            'vehicle_type_id' => $data['vehicle_type_id'],
            'base_price' => $data['base_price'],
            'duration_unit_minutes' => $data['duration_unit_minutes'] ?? 60,
            'additional_price' => $data['additional_price'] ?? 0,
            'additional_unit_minutes' => $data['additional_unit_minutes'] ?? 60,
            'capacity' => $data['capacity'],
            'is_active' => $data['is_active'] ?? true,
        ]);

        $this->audit->log('rate.created', $rate, [], $rate->only(['base_price', 'capacity', 'vehicle_type_id']));

        return response()->json([
            'message' => 'Tarif berhasil ditambahkan.',
            'data' => (new ParkingRateResource($rate->load('vehicleType')))->resolve(),
        ], 201);
    }

    public function update(UpdateRateRequest $request, ParkingLocation $location, ParkingRate $rate): JsonResponse
    {
        $this->authorizeLocation($request, $location);
        abort_unless($rate->parking_location_id === $location->id, 404);

        $old = $rate->only(['base_price', 'capacity', 'is_active']);
        $rate->update($request->validated());
        $this->audit->log('rate.updated', $rate, $old, $rate->only(array_keys($old)));

        return response()->json([
            'message' => 'Tarif berhasil diperbarui.',
            'data' => (new ParkingRateResource($rate->fresh('vehicleType')))->resolve(),
        ]);
    }

    public function destroy(Request $request, ParkingLocation $location, ParkingRate $rate): JsonResponse
    {
        $this->authorizeLocation($request, $location);
        abort_unless($rate->parking_location_id === $location->id, 404);

        if ($location->bookings()->where('vehicle_type_id', $rate->vehicle_type_id)->exists()) {
            return response()->json([
                'message' => 'Tarif sudah pernah dipakai pada reservasi dan tidak dapat dihapus. Nonaktifkan tarif ini sebagai gantinya.',
            ], 422);
        }

        $this->audit->log('rate.deleted', $rate, $rate->only(['base_price', 'vehicle_type_id']));
        $rate->delete();

        return response()->json(['message' => 'Tarif berhasil dihapus.']);
    }

    private function authorizeLocation(Request $request, ParkingLocation $location): void
    {
        $provider = $request->user()->provider()->first();
        abort_unless($provider instanceof Provider, 404, 'Profil usaha belum tersedia.');
        abort_unless($location->provider_id === $provider->id, 403, 'Anda tidak berhak mengelola lokasi parkir ini.');
    }
}
