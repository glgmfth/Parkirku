<?php

namespace App\Http\Controllers\Api\V1\Public;

use App\Http\Controllers\Controller;
use App\Http\Resources\PromoResource;
use App\Models\Promo;
use App\Models\PromoRedemption;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\ValidationException;

class PromoController extends Controller
{
    public function index(): AnonymousResourceCollection
    {
        $promos = Promo::query()
            ->where('is_active', true)
            ->where(fn ($query) => $query->whereNull('starts_at')->orWhere('starts_at', '<=', now()))
            ->where(fn ($query) => $query->whereNull('ends_at')->orWhere('ends_at', '>=', now()))
            ->where(fn ($query) => $query->whereNull('quota')->orWhereColumn('used_count', '<', 'quota'))
            ->orderBy('ends_at')
            ->get();

        return PromoResource::collection($promos);
    }

    public function validatePromo(Request $request): JsonResponse
    {
        $data = $request->validate([
            'code' => ['required', 'string', 'max:30'],
            'amount' => ['required', 'integer', 'min:0'],
        ]);

        $promo = Promo::query()->where('code', strtoupper(trim($data['code'])))->first();

        if (! $promo || ! $promo->isCurrentlyValid()) {
            throw ValidationException::withMessages([
                'code' => ['Kode promo tidak valid atau sudah kedaluwarsa.'],
            ]);
        }

        if ($promo->min_transaction > $data['amount']) {
            throw ValidationException::withMessages([
                'code' => ['Minimal transaksi promo ini adalah Rp '.number_format($promo->min_transaction, 0, ',', '.').'.'],
            ]);
        }

        $user = $request->user();
        if ($user && PromoRedemption::query()->where('promo_id', $promo->id)->where('user_id', $user->id)->exists()) {
            throw ValidationException::withMessages([
                'code' => ['Anda sudah pernah menggunakan kode promo ini.'],
            ]);
        }

        $discount = $promo->calculateDiscount((int) $data['amount']);

        return response()->json([
            'message' => 'Kode promo dapat digunakan.',
            'data' => [
                'promo' => (new PromoResource($promo))->resolve(),
                'discount_amount' => $discount,
                'total_after_discount' => max(0, (int) $data['amount'] - $discount),
            ],
        ]);
    }
}
