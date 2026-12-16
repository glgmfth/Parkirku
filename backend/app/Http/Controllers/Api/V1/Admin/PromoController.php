<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Promo\StorePromoRequest;
use App\Http\Requests\Promo\UpdatePromoRequest;
use App\Http\Resources\PromoResource;
use App\Models\Promo;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

class PromoController extends Controller
{
    public function __construct(private readonly AuditLogger $audit) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'status' => ['nullable', Rule::in(['active', 'inactive', 'expired'])],
            'q' => ['nullable', 'string', 'max:100'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $query = Promo::query()->latest();

        if (($filters['status'] ?? null) === 'active') {
            $query->where('is_active', true)
                ->where(fn ($builder) => $builder->whereNull('ends_at')->orWhere('ends_at', '>=', now()));
        }

        if (($filters['status'] ?? null) === 'inactive') {
            $query->where('is_active', false);
        }

        if (($filters['status'] ?? null) === 'expired') {
            $query->whereNotNull('ends_at')->where('ends_at', '<', now());
        }

        if (! empty($filters['q'])) {
            $search = $filters['q'];
            $query->where(fn ($builder) => $builder
                ->where('code', 'like', "%{$search}%")
                ->orWhere('name', 'like', "%{$search}%"));
        }

        return PromoResource::collection(
            $query->paginate($filters['per_page'] ?? 20)->withQueryString()
        );
    }

    public function store(StorePromoRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['code'] = strtoupper(trim($data['code']));
        $data['is_active'] = $data['is_active'] ?? true;
        $data['min_transaction'] = $data['min_transaction'] ?? 0;

        $promo = Promo::create($data);
        $this->audit->log('promo.created', $promo, [], $promo->only(['code', 'value', 'type']));

        return response()->json([
            'message' => 'Promo berhasil dibuat.',
            'data' => (new PromoResource($promo))->resolve(),
        ], 201);
    }

    public function update(UpdatePromoRequest $request, Promo $promo): JsonResponse
    {
        $data = $request->validated();

        if (isset($data['code'])) {
            $data['code'] = strtoupper(trim($data['code']));
        }

        $old = $promo->only(['code', 'value', 'is_active', 'quota', 'ends_at']);
        $promo->update($data);
        $this->audit->log('promo.updated', $promo, $old, $promo->only(array_keys($old)));

        return response()->json([
            'message' => 'Promo berhasil diperbarui.',
            'data' => (new PromoResource($promo->fresh()))->resolve(),
        ]);
    }

    public function destroy(Promo $promo): JsonResponse
    {
        if ($promo->redemptions()->exists()) {
            $promo->forceFill(['is_active' => false])->save();
            $this->audit->log('promo.deactivated', $promo);

            return response()->json([
                'message' => 'Promo sudah pernah dipakai sehingga dinonaktifkan, bukan dihapus.',
            ]);
        }

        $this->audit->log('promo.deleted', $promo, ['code' => $promo->code]);
        $promo->delete();

        return response()->json(['message' => 'Promo berhasil dihapus.']);
    }
}
