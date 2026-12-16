<?php

namespace App\Http\Controllers\Api\V1\Provider;

use App\Http\Controllers\Controller;
use App\Http\Resources\CommissionResource;
use App\Models\Commission;
use App\Models\Provider;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

class CommissionController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $provider = $this->provider($request);
        $filters = $request->validate([
            'status' => ['nullable', Rule::in(['pending', 'settled', 'cancelled'])],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $query = Commission::query()
            ->where('provider_id', $provider->id)
            ->with(['booking', 'payment'])
            ->latest();

        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        return CommissionResource::collection(
            $query->paginate($filters['per_page'] ?? 15)->withQueryString()
        );
    }

    public function summary(Request $request): JsonResponse
    {
        $provider = $this->provider($request);
        $base = Commission::query()->where('provider_id', $provider->id);

        return response()->json([
            'data' => [
                'gross_revenue' => (int) (clone $base)->where('status', '!=', 'cancelled')->sum('provider_amount')
                    + (int) (clone $base)->where('status', '!=', 'cancelled')->sum('commission_amount'),
                'commission_total' => (int) (clone $base)->where('status', '!=', 'cancelled')->sum('commission_amount'),
                'provider_earnings' => (int) (clone $base)->where('status', '!=', 'cancelled')->sum('provider_amount'),
                'pending' => [
                    'count' => (clone $base)->where('status', 'pending')->count(),
                    'commission_amount' => (int) (clone $base)->where('status', 'pending')->sum('commission_amount'),
                    'provider_amount' => (int) (clone $base)->where('status', 'pending')->sum('provider_amount'),
                ],
                'settled' => [
                    'count' => (clone $base)->where('status', 'settled')->count(),
                    'provider_amount' => (int) (clone $base)->where('status', 'settled')->sum('provider_amount'),
                ],
            ],
        ]);
    }

    private function provider(Request $request): Provider
    {
        $provider = $request->user()->provider()->first();
        abort_unless($provider, 404, 'Profil usaha belum tersedia.');

        return $provider;
    }
}
