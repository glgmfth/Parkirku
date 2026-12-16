<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreAdminRequest;
use App\Http\Resources\AdminUserResource;
use App\Models\User;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AdminController extends Controller
{
    public function __construct(private readonly AuditLogger $audit) {}

    public function index(): AnonymousResourceCollection
    {
        return AdminUserResource::collection(
            User::role('admin')
                ->with('roles')
                ->withCount('bookings')
                ->orderBy('name')
                ->get()
        );
    }

    public function store(StoreAdminRequest $request): JsonResponse
    {
        $data = $request->validated();

        $user = User::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'phone' => $data['phone'],
            'password' => $data['password'],
            'status' => 'active',
            'email_verified_at' => now(),
        ]);
        $user->assignRole('admin');

        $this->audit->log('admin.created', $user, [], ['role' => 'admin']);

        return response()->json([
            'message' => 'Akun administrator berhasil dibuat.',
            'data' => (new AdminUserResource($user->load('roles')))->resolve(),
        ], 201);
    }

    public function update(Request $request, User $user): JsonResponse
    {
        abort_unless($user->hasRole('admin'), 404);

        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:100'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:20'],
            'status' => ['sometimes', Rule::in(['active', 'inactive', 'suspended'])],
        ]);

        if ($user->id === $request->user()->id && isset($data['status']) && $data['status'] !== 'active') {
            throw ValidationException::withMessages(['status' => ['Anda tidak dapat menonaktifkan akun sendiri.']]);
        }

        $old = $user->only(['name', 'phone', 'status']);
        $user->update($data);

        if ($user->status !== 'active') {
            $user->tokens()->delete();
        }

        $this->audit->log('admin.updated', $user, $old, $user->only(array_keys($old)));

        return response()->json([
            'message' => 'Akun administrator berhasil diperbarui.',
            'data' => (new AdminUserResource($user->fresh('roles')))->resolve(),
        ]);
    }

    public function destroy(Request $request, User $user): JsonResponse
    {
        abort_unless($user->hasRole('admin'), 404);

        if ($user->id === $request->user()->id) {
            throw ValidationException::withMessages(['user' => ['Anda tidak dapat menghapus akun sendiri.']]);
        }

        if (User::role('admin')->count() <= 1) {
            throw ValidationException::withMessages(['user' => ['Minimal harus ada satu akun administrator.']]);
        }

        $user->tokens()->delete();
        $this->audit->log('admin.deleted', $user, ['email' => $user->email]);
        $user->delete();

        return response()->json(['message' => 'Akun administrator berhasil dihapus.']);
    }
}
