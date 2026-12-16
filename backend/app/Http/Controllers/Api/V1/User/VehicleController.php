<?php

namespace App\Http\Controllers\Api\V1\User;

use App\Http\Controllers\Controller;
use App\Http\Requests\Vehicle\StoreVehicleRequest;
use App\Http\Requests\Vehicle\UpdateVehicleRequest;
use App\Http\Resources\VehicleResource;
use App\Models\Vehicle;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class VehicleController extends Controller
{
    public function __construct(private readonly AuditLogger $audit) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $vehicles = Vehicle::query()
            ->where('user_id', $request->user()->id)
            ->with('vehicleType')
            ->orderByDesc('is_primary')
            ->latest()
            ->get();

        return VehicleResource::collection($vehicles);
    }

    public function store(StoreVehicleRequest $request): JsonResponse
    {
        $data = $request->validated();
        $user = $request->user();
        $plate = $this->normalizePlate($data['plate_number']);

        $vehicle = DB::transaction(function () use ($user, $data, $plate) {
            $existing = Vehicle::withTrashed()
                ->where('user_id', $user->id)
                ->where('plate_number', $plate)
                ->first();

            if ($existing && ! $existing->trashed()) {
                throw ValidationException::withMessages([
                    'plate_number' => ['Nomor polisi ini sudah terdaftar pada akun Anda.'],
                ]);
            }

            $isPrimary = (bool) ($data['is_primary'] ?? false)
                || ! Vehicle::query()->where('user_id', $user->id)->exists();

            if ($isPrimary) {
                Vehicle::query()->where('user_id', $user->id)->update(['is_primary' => false]);
            }

            $payload = [
                'vehicle_type_id' => $data['vehicle_type_id'],
                'brand' => $data['brand'],
                'model' => $data['model'],
                'color' => $data['color'],
                'plate_number' => $plate,
                'is_primary' => $isPrimary,
            ];

            if ($existing) {
                $existing->restore();
                $existing->forceFill($payload)->save();

                return $existing;
            }

            return Vehicle::create(['user_id' => $user->id, ...$payload]);
        });

        $this->audit->log('vehicle.created', $vehicle, [], $vehicle->only(['plate_number', 'vehicle_type_id']));

        return response()->json([
            'message' => 'Kendaraan berhasil ditambahkan.',
            'data' => (new VehicleResource($vehicle->load('vehicleType')))->resolve(),
        ], 201);
    }

    public function show(Request $request, Vehicle $vehicle): VehicleResource
    {
        $this->authorizeOwner($request, $vehicle);

        return new VehicleResource($vehicle->load('vehicleType'));
    }

    public function update(UpdateVehicleRequest $request, Vehicle $vehicle): JsonResponse
    {
        $this->authorizeOwner($request, $vehicle);
        $data = $request->validated();

        if (isset($data['plate_number'])) {
            $data['plate_number'] = $this->normalizePlate($data['plate_number']);

            $duplicate = Vehicle::query()
                ->where('user_id', $request->user()->id)
                ->where('plate_number', $data['plate_number'])
                ->whereKeyNot($vehicle->id)
                ->exists();

            if ($duplicate) {
                throw ValidationException::withMessages([
                    'plate_number' => ['Nomor polisi ini sudah terdaftar pada akun Anda.'],
                ]);
            }
        }

        DB::transaction(function () use ($request, $vehicle, $data) {
            if (! empty($data['is_primary'])) {
                Vehicle::query()->where('user_id', $request->user()->id)->update(['is_primary' => false]);
            }

            $old = $vehicle->only(['brand', 'model', 'color', 'plate_number', 'is_primary']);
            $vehicle->update($data);
            $this->audit->log('vehicle.updated', $vehicle, $old, $vehicle->only(array_keys($data)));
        });

        return response()->json([
            'message' => 'Kendaraan berhasil diperbarui.',
            'data' => (new VehicleResource($vehicle->fresh('vehicleType')))->resolve(),
        ]);
    }

    public function destroy(Request $request, Vehicle $vehicle): JsonResponse
    {
        $this->authorizeOwner($request, $vehicle);

        if ($vehicle->bookings()->whereIn('status', ['pending_payment', 'confirmed', 'active'])->exists()) {
            return response()->json([
                'message' => 'Kendaraan masih memiliki reservasi berjalan dan tidak dapat dihapus.',
            ], 422);
        }

        $this->audit->log('vehicle.deleted', $vehicle, $vehicle->only(['plate_number']));
        $vehicle->delete();

        return response()->json(['message' => 'Kendaraan berhasil dihapus.']);
    }

    public function setPrimary(Request $request, Vehicle $vehicle): JsonResponse
    {
        $this->authorizeOwner($request, $vehicle);

        DB::transaction(function () use ($request, $vehicle) {
            Vehicle::query()->where('user_id', $request->user()->id)->update(['is_primary' => false]);
            $vehicle->forceFill(['is_primary' => true])->save();
        });

        return response()->json([
            'message' => 'Kendaraan utama berhasil diubah.',
            'data' => (new VehicleResource($vehicle->fresh('vehicleType')))->resolve(),
        ]);
    }

    private function authorizeOwner(Request $request, Vehicle $vehicle): void
    {
        abort_unless($vehicle->user_id === $request->user()->id, 403, 'Anda tidak berhak mengakses kendaraan ini.');
    }

    private function normalizePlate(string $plate): string
    {
        return strtoupper(preg_replace('/\s+/', ' ', trim($plate)));
    }
}
