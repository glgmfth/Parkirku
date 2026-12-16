<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\VerifyProviderRequest;
use App\Http\Resources\ProviderDocumentResource;
use App\Http\Resources\ProviderResource;
use App\Models\Provider;
use App\Services\AuditLogger;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

class ProviderController extends Controller
{
    public function __construct(
        private readonly AuditLogger $audit,
        private readonly NotificationService $notifications,
    ) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'status' => ['nullable', Rule::in(['pending', 'under_review', 'approved', 'rejected', 'suspended'])],
            'city' => ['nullable', 'string', 'max:100'],
            'q' => ['nullable', 'string', 'max:100'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $query = Provider::query()
            ->with('user')
            ->withCount(['documents', 'locations'])
            ->latest();

        if (! empty($filters['status'])) {
            $query->where('verification_status', $filters['status']);
        }

        if (! empty($filters['city'])) {
            $query->where('city', 'like', '%'.$filters['city'].'%');
        }

        if (! empty($filters['q'])) {
            $search = $filters['q'];
            $query->where(fn ($builder) => $builder
                ->where('business_name', 'like', "%{$search}%")
                ->orWhere('owner_name', 'like', "%{$search}%")
                ->orWhere('phone', 'like', "%{$search}%"));
        }

        return ProviderResource::collection(
            $query->paginate($filters['per_page'] ?? 15)->withQueryString()
        );
    }

    public function show(Provider $provider): ProviderResource
    {
        return new ProviderResource(
            $provider->load(['user', 'documents', 'locations'])->loadCount(['documents', 'locations'])
        );
    }

    public function verify(VerifyProviderRequest $request, Provider $provider): JsonResponse
    {
        $data = $request->validated();
        $old = $provider->only(['verification_status', 'rejection_reason']);

        if ($data['action'] === 'approve') {
            $provider->forceFill([
                'verification_status' => 'approved',
                'rejection_reason' => null,
                'verified_at' => now(),
                'verified_by' => $request->user()->id,
            ])->save();

            $provider->documents()->where('status', 'pending')->update(['status' => 'approved']);

            $message = 'Provider berhasil diverifikasi.';
            $title = 'Verifikasi disetujui';
            $body = "Usaha {$provider->business_name} telah terverifikasi. Anda dapat mengajukan lokasi parkir.";
        } else {
            $provider->forceFill([
                'verification_status' => 'rejected',
                'rejection_reason' => $data['rejection_reason'],
                'verified_at' => null,
                'verified_by' => $request->user()->id,
            ])->save();

            $provider->documents()->where('status', 'pending')->update([
                'status' => 'rejected',
                'note' => $data['rejection_reason'],
            ]);

            $message = 'Provider ditolak. Alasan telah dicatat.';
            $title = 'Verifikasi ditolak';
            $body = "Verifikasi usaha {$provider->business_name} ditolak: {$data['rejection_reason']}";
        }

        $this->audit->log('provider.verified', $provider, $old, $provider->only(['verification_status', 'rejection_reason']));
        $this->notifications->send($provider->user, $title, $body, ['provider_id' => $provider->id], '/app/provider/profile');

        return response()->json([
            'message' => $message,
            'data' => (new ProviderResource($provider->fresh(['user', 'documents'])->loadCount(['documents', 'locations'])))->resolve(),
        ]);
    }

    public function documents(Provider $provider): AnonymousResourceCollection
    {
        return ProviderDocumentResource::collection($provider->documents()->latest()->get());
    }
}
