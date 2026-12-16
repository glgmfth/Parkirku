<?php

namespace App\Http\Controllers\Api\V1\Provider;

use App\Http\Controllers\Controller;
use App\Http\Resources\ComplaintResource;
use App\Models\Complaint;
use App\Models\Provider;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

class ComplaintController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $provider = $this->provider($request);

        $filters = $request->validate([
            'status' => ['nullable', Rule::in(['open', 'in_progress', 'resolved', 'rejected'])],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $query = Complaint::query()
            ->whereHas('booking.location', fn ($builder) => $builder->where('provider_id', $provider->id))
            ->with(['user', 'booking.location'])
            ->latest();

        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        return ComplaintResource::collection(
            $query->paginate($filters['per_page'] ?? 15)->withQueryString()
        );
    }

    public function show(Request $request, Complaint $complaint): ComplaintResource
    {
        $provider = $this->provider($request);
        $complaint->loadMissing('booking.location');

        abort_unless($complaint->booking?->location?->provider_id === $provider->id, 403, 'Anda tidak berhak mengakses komplain ini.');

        return new ComplaintResource($complaint->load(['user', 'booking.location']));
    }

    private function provider(Request $request): Provider
    {
        $provider = $request->user()->provider()->first();
        abort_unless($provider, 404, 'Profil usaha belum tersedia.');

        return $provider;
    }
}
