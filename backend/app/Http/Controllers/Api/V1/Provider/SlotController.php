<?php

namespace App\Http\Controllers\Api\V1\Provider;

use App\Http\Controllers\Controller;
use App\Http\Requests\Slot\GenerateSlotsRequest;
use App\Http\Requests\Slot\UpdateSlotRequest;
use App\Http\Resources\ParkingSlotResource;
use App\Models\ParkingLocation;
use App\Models\ParkingSlot;
use App\Models\Provider;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class SlotController extends Controller
{
    public function __construct(private readonly AuditLogger $audit) {}

    public function index(Request $request, ParkingLocation $location): AnonymousResourceCollection
    {
        $this->authorizeLocation($request, $location);

        $filters = $request->validate([
            'vehicle_type_id' => ['nullable', 'integer', 'exists:vehicle_types,id'],
            'status' => ['nullable', Rule::in(ParkingSlot::STATUSES)],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:200'],
        ]);

        $query = $location->slots()->with('vehicleType')->orderBy('slot_code');

        if (! empty($filters['vehicle_type_id'])) {
            $query->where('vehicle_type_id', $filters['vehicle_type_id']);
        }

        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        return ParkingSlotResource::collection(
            $query->paginate($filters['per_page'] ?? 100)->withQueryString()
        );
    }

    public function generate(GenerateSlotsRequest $request, ParkingLocation $location): JsonResponse
    {
        $this->authorizeLocation($request, $location);
        $data = $request->validated();

        $rate = $location->rates()->where('vehicle_type_id', $data['vehicle_type_id'])->first();

        if (! $rate) {
            throw ValidationException::withMessages([
                'vehicle_type_id' => ['Tambahkan tarif untuk jenis kendaraan ini terlebih dahulu.'],
            ]);
        }

        $existing = $location->slots()->where('vehicle_type_id', $data['vehicle_type_id'])->count();

        if ($existing + (int) $data['count'] > (int) $rate->capacity) {
            throw ValidationException::withMessages([
                'count' => ["Jumlah slot melebihi kapasitas tarif ({$rate->capacity}). Tersisa ".max(0, $rate->capacity - $existing).' slot.'],
            ]);
        }

        $prefix = strtoupper($data['prefix'] ?? substr($rate->vehicleType?->slug ?? 'SLOT', 0, 3));
        $prefix = preg_replace('/[^A-Z0-9]/', '', $prefix) ?: 'SLOT';

        $created = DB::transaction(function () use ($location, $data, $prefix) {
            $records = [];
            $sequence = 1;

            while (count($records) < (int) $data['count']) {
                $code = sprintf('%s-%03d', $prefix, $sequence);

                if (! $location->slots()->where('slot_code', $code)->exists()) {
                    $records[] = $location->slots()->create([
                        'vehicle_type_id' => $data['vehicle_type_id'],
                        'slot_code' => $code,
                        'status' => 'available',
                    ]);
                }

                $sequence++;

                if ($sequence > 5000) {
                    break;
                }
            }

            return $records;
        });

        $this->audit->log('slot.generated', $location, [], ['count' => count($created), 'vehicle_type_id' => $data['vehicle_type_id']]);

        return response()->json([
            'message' => count($created).' slot berhasil dibuat.',
            'data' => ParkingSlotResource::collection(collect($created)->load('vehicleType')),
        ], 201);
    }

    public function update(UpdateSlotRequest $request, ParkingLocation $location, ParkingSlot $slot): JsonResponse
    {
        $this->authorizeLocation($request, $location);
        abort_unless($slot->parking_location_id === $location->id, 404);

        $slot->update($request->validated());

        return response()->json([
            'message' => 'Status slot berhasil diperbarui.',
            'data' => (new ParkingSlotResource($slot->fresh('vehicleType')))->resolve(),
        ]);
    }

    public function destroy(Request $request, ParkingLocation $location, ParkingSlot $slot): JsonResponse
    {
        $this->authorizeLocation($request, $location);
        abort_unless($slot->parking_location_id === $location->id, 404);

        if ($slot->bookings()->whereIn('status', ['pending_payment', 'confirmed', 'active'])->exists()) {
            return response()->json(['message' => 'Slot masih dipakai reservasi berjalan.'], 422);
        }

        $this->audit->log('slot.deleted', $slot, ['slot_code' => $slot->slot_code]);
        $slot->delete();

        return response()->json(['message' => 'Slot berhasil dihapus.']);
    }

    private function authorizeLocation(Request $request, ParkingLocation $location): void
    {
        $provider = $request->user()->provider()->first();
        abort_unless($provider instanceof Provider, 404, 'Profil usaha belum tersedia.');
        abort_unless($location->provider_id === $provider->id, 403, 'Anda tidak berhak mengelola lokasi parkir ini.');
    }
}
