<?php

namespace App\Http\Controllers\Api\V1\Provider;

use App\Http\Controllers\Controller;
use App\Http\Requests\Provider\UpdateProviderRequest;
use App\Http\Resources\ProviderResource;
use App\Models\Provider;
use App\Models\User;
use App\Services\AuditLogger;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProviderProfileController extends Controller
{
    public function __construct(
        private readonly AuditLogger $audit,
        private readonly NotificationService $notifications,
    ) {}

    public function show(Request $request): ProviderResource|JsonResponse
    {
        $provider = $this->provider($request);

        if (! $provider) {
            return response()->json([
                'message' => 'Profil usaha belum tersedia untuk akun ini.',
            ], 404);
        }

        return new ProviderResource(
            $provider->load('documents')->loadCount(['locations'])
        );
    }

    public function update(UpdateProviderRequest $request): JsonResponse
    {
        $provider = $this->provider($request);
        abort_unless($provider, 404, 'Profil usaha belum tersedia.');

        $old = $provider->only([
            'business_name', 'owner_name', 'business_address', 'city', 'province',
            'postal_code', 'phone', 'bank_name', 'bank_account_number', 'bank_account_holder',
        ]);

        $provider->update($request->validated());

        $this->audit->log('provider.profile_updated', $provider, $old, $provider->only(array_keys($old)));

        return response()->json([
            'message' => 'Profil usaha berhasil diperbarui.',
            'data' => (new ProviderResource($provider->fresh('documents')->loadCount(['locations'])))->resolve(),
        ]);
    }

    public function submitVerification(Request $request): JsonResponse
    {
        $provider = $this->provider($request);
        abort_unless($provider, 404, 'Profil usaha belum tersedia.');

        if ($provider->verification_status === 'approved') {
            return response()->json(['message' => 'Usaha Anda sudah terverifikasi.']);
        }

        if ($provider->documents()->count() === 0) {
            return response()->json([
                'message' => 'Unggah minimal satu dokumen usaha sebelum mengajukan verifikasi.',
            ], 422);
        }

        $provider->forceFill([
            'verification_status' => 'under_review',
            'rejection_reason' => null,
        ])->save();

        $this->audit->log('provider.verification_submitted', $provider);

        User::role('admin')->get()->each(function (User $admin) use ($provider) {
            $this->notifications->send(
                $admin,
                'Pengajuan verifikasi provider',
                "{$provider->business_name} mengajukan verifikasi usaha.",
                ['provider_id' => $provider->id],
                '/app/admin/providers'
            );
        });

        return response()->json([
            'message' => 'Pengajuan verifikasi dikirim. Admin akan meninjau dokumen Anda.',
            'data' => (new ProviderResource($provider->fresh('documents')))->resolve(),
        ]);
    }

    private function provider(Request $request): ?Provider
    {
        return $request->user()->provider()->first();
    }
}
