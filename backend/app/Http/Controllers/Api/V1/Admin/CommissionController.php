<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\CommissionResource;
use App\Models\Commission;
use App\Services\AuditLogger;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class CommissionController extends Controller
{
    public function __construct(
        private readonly AuditLogger $audit,
        private readonly NotificationService $notifications,
    ) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'status' => ['nullable', Rule::in(['pending', 'settled', 'cancelled'])],
            'provider_id' => ['nullable', 'integer', 'exists:providers,id'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $query = Commission::query()->with(['provider', 'booking', 'payment'])->latest();

        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (! empty($filters['provider_id'])) {
            $query->where('provider_id', $filters['provider_id']);
        }

        return CommissionResource::collection(
            $query->paginate($filters['per_page'] ?? 20)->withQueryString()
        );
    }

    public function summary(): JsonResponse
    {
        $base = Commission::query();

        return response()->json([
            'data' => [
                'total_commissions' => (int) (clone $base)->where('status', '!=', 'cancelled')->sum('commission_amount'),
                'total_gmv' => (int) (clone $base)->where('status', '!=', 'cancelled')->sum(
                    DB::raw('commission_amount + provider_amount')
                ),
                'pending' => [
                    'count' => (clone $base)->where('status', 'pending')->count(),
                    'commission_amount' => (int) (clone $base)->where('status', 'pending')->sum('commission_amount'),
                    'provider_amount' => (int) (clone $base)->where('status', 'pending')->sum('provider_amount'),
                ],
                'settled' => [
                    'count' => (clone $base)->where('status', 'settled')->count(),
                    'commission_amount' => (int) (clone $base)->where('status', 'settled')->sum('commission_amount'),
                    'provider_amount' => (int) (clone $base)->where('status', 'settled')->sum('provider_amount'),
                ],
            ],
        ]);
    }

    public function settle(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ids' => ['nullable', 'array'],
            'ids.*' => ['integer', 'exists:commissions,id'],
            'provider_id' => ['nullable', 'integer', 'exists:providers,id'],
        ]);

        if (empty($data['ids']) && empty($data['provider_id'])) {
            return response()->json([
                'message' => 'Pilih komisi atau provider yang akan disettle.',
            ], 422);
        }

        $query = Commission::query()->where('status', 'pending');

        if (! empty($data['ids'])) {
            $query->whereIn('id', $data['ids']);
        }

        if (! empty($data['provider_id'])) {
            $query->where('provider_id', $data['provider_id']);
        }

        $commissions = $query->with('provider.user')->get();

        if ($commissions->isEmpty()) {
            return response()->json(['message' => 'Tidak ada komisi pending pada pilihan tersebut.'], 422);
        }

        DB::transaction(function () use ($commissions) {
            Commission::query()->whereIn('id', $commissions->pluck('id'))->update([
                'status' => 'settled',
                'settled_at' => now(),
            ]);
        });

        $this->audit->log('commission.settled', null, [], [
            'count' => $commissions->count(),
            'provider_amount' => (int) $commissions->sum('provider_amount'),
        ]);

        $commissions->groupBy('provider_id')->each(function ($rows) {
            $provider = $rows->first()->provider;
            $this->notifications->sendToProvider(
                $provider,
                'Pencairan komisi',
                'Pendapatan sebesar Rp '.number_format((int) $rows->sum('provider_amount'), 0, ',', '.').' telah disettle.',
                ['count' => $rows->count()],
                '/app/provider/commissions'
            );
        });

        return response()->json([
            'message' => $commissions->count().' komisi berhasil disettle.',
            'data' => [
                'count' => $commissions->count(),
                'provider_amount' => (int) $commissions->sum('provider_amount'),
                'commission_amount' => (int) $commissions->sum('commission_amount'),
            ],
        ]);
    }
}
