<?php

namespace App\Http\Controllers\Api\V1\Provider;

use App\Http\Controllers\Controller;
use App\Http\Resources\ReviewResource;
use App\Models\Provider;
use App\Models\Review;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

class ReviewController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $provider = $this->provider($request);

        $filters = $request->validate([
            'status' => ['nullable', Rule::in(['published', 'hidden'])],
            'rating' => ['nullable', 'integer', 'between:1,5'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $query = Review::query()
            ->whereIn('parking_location_id', $provider->locations()->select('id'))
            ->with(['user', 'location', 'booking'])
            ->latest();

        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (! empty($filters['rating'])) {
            $query->where('rating', $filters['rating']);
        }

        return ReviewResource::collection(
            $query->paginate($filters['per_page'] ?? 15)->withQueryString()
        );
    }

    private function provider(Request $request): Provider
    {
        $provider = $request->user()->provider()->first();
        abort_unless($provider, 404, 'Profil usaha belum tersedia.');

        return $provider;
    }
}
