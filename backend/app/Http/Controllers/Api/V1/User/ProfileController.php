<?php

namespace App\Http\Controllers\Api\V1\User;

use App\Http\Controllers\Controller;
use App\Http\Requests\User\UpdatePasswordRequest;
use App\Http\Requests\User\UpdateProfileRequest;
use App\Http\Resources\UserResource;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProfileController extends Controller
{
    public function __construct(private readonly AuditLogger $audit) {}

    public function show(Request $request): UserResource
    {
        return new UserResource($request->user()->load('provider', 'roles', 'permissions'));
    }

    public function update(UpdateProfileRequest $request): JsonResponse
    {
        $user = $request->user();
        $old = $user->only(['name', 'phone']);

        $user->fill($request->validated())->save();

        $this->audit->log('user.profile_updated', $user, $old, $user->only(['name', 'phone']));

        $user->load('provider', 'roles', 'permissions');

        return response()->json([
            'message' => 'Profil berhasil diperbarui.',
            'data' => (new UserResource($user))->resolve(),
        ]);
    }

    public function password(UpdatePasswordRequest $request): JsonResponse
    {
        $user = $request->user();

        $user->forceFill(['password' => $request->string('password')])->save();

        $currentTokenId = $user->currentAccessToken()?->id;
        $user->tokens()->when($currentTokenId, fn ($query) => $query->where('id', '!=', $currentTokenId))->delete();

        $this->audit->log('user.password_changed', $user);

        return response()->json(['message' => 'Password berhasil diubah. Sesi lain telah dikeluarkan.']);
    }
}
