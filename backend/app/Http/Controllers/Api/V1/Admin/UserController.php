<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdateUserRequest;
use App\Http\Resources\AdminUserResource;
use App\Models\User;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\ValidationException;

class UserController extends Controller
{
    public function __construct(private readonly AuditLogger $audit) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'role' => ['nullable', 'string', 'max:50'],
            'status' => ['nullable', 'in:active,inactive,suspended'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $query = User::query()->with('roles')->withCount('bookings');

        if (! empty($filters['search'])) {
            $search = $filters['search'];
            $query->where(function ($builder) use ($search) {
                $builder->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%");
            });
        }

        if (! empty($filters['role'])) {
            $query->role($filters['role']);
        }

        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        return AdminUserResource::collection(
            $query->latest()->paginate($filters['per_page'] ?? 15)->withQueryString()
        );
    }

    public function show(User $user): AdminUserResource
    {
        return new AdminUserResource(
            $user->load(['roles', 'provider'])->loadCount(['bookings', 'vehicles', 'reviews'])
        );
    }

    public function update(UpdateUserRequest $request, User $user): JsonResponse
    {
        $actor = $request->user();
        $this->authorizeManagedUser($actor, $user);

        if ($user->id === $actor->id && isset($request->validated()['status']) && $request->validated()['status'] !== 'active') {
            throw ValidationException::withMessages(['status' => ['Anda tidak dapat menonaktifkan akun sendiri.']]);
        }

        $old = $user->only(['name', 'phone', 'status']);
        $user->update($request->validated());

        if ($user->status !== 'active') {
            $user->tokens()->delete();
        }

        $this->audit->log('admin.user_updated', $user, $old, $user->only(array_keys($old)));

        return response()->json([
            'message' => 'Data pengguna berhasil diperbarui.',
            'data' => (new AdminUserResource($user->fresh(['roles', 'provider'])->loadCount(['bookings', 'vehicles', 'reviews'])))->resolve(),
        ]);
    }

    public function destroy(Request $request, User $user): JsonResponse
    {
        $actor = $request->user();

        if ($user->id === $actor->id) {
            throw ValidationException::withMessages(['user' => ['Anda tidak dapat menghapus akun sendiri.']]);
        }

        $this->authorizeManagedUser($actor, $user);

        $user->tokens()->delete();
        $this->audit->log('admin.user_deleted', $user, ['email' => $user->email]);
        $user->delete();

        return response()->json(['message' => 'Akun pengguna berhasil dihapus.']);
    }

    private function authorizeManagedUser(User $actor, User $target): void
    {
        if ($target->hasRole('admin') && User::role('admin')->count() <= 1) {
            abort(403, 'Minimal harus ada satu akun administrator.');
        }
    }
}
