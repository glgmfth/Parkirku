<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ForgotPasswordRequest;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Requests\Auth\ResetPasswordRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function __construct(private readonly AuditLogger $audit) {}

    public function register(RegisterRequest $request): JsonResponse
    {
        $data = $request->validated();

        $user = DB::transaction(function () use ($data) {
            $user = User::create([
                'name' => $data['name'],
                'email' => $data['email'],
                'phone' => $data['phone'],
                'password' => $data['password'],
                'status' => 'active',
            ]);

            $user->assignRole($data['role']);

            if ($data['role'] === 'provider') {
                $user->provider()->create([
                    'business_name' => $data['business_name'],
                    'owner_name' => $data['name'],
                    'business_address' => $data['business_address'],
                    'city' => $data['city'],
                    'province' => $data['province'] ?? null,
                    'phone' => $data['phone'],
                    'verification_status' => 'pending',
                ]);
            }

            return $user;
        });

        $this->audit->log('auth.register', $user, [], ['role' => $data['role']]);

        $token = $user->createToken('web')->plainTextToken;

        $user->load('provider', 'roles', 'permissions');

        return response()->json([
            'message' => 'Registrasi berhasil.',
            'token' => $token,
            'user' => (new UserResource($user))->resolve(),
        ], 201);
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $user = User::where('email', $request->string('email'))->first();

        if (! $user || ! Hash::check($request->input('password'), $user->password)) {
            throw ValidationException::withMessages([
                'email' => [__('auth.failed')],
            ]);
        }

        if (! $user->isActive()) {
            return response()->json([
                'message' => 'Akun Anda tidak aktif. Hubungi administrator untuk informasi lebih lanjut.',
            ], 403);
        }

        $token = $user->createToken($request->input('device_name', 'web'))->plainTextToken;

        $this->audit->log('auth.login', $user);

        $user->load('provider', 'roles', 'permissions');

        return response()->json([
            'message' => 'Login berhasil.',
            'token' => $token,
            'user' => (new UserResource($user))->resolve(),
        ]);
    }

    public function me(Request $request): UserResource
    {
        $user = $request->user()->load('provider', 'roles', 'permissions');

        return new UserResource($user);
    }

    public function logout(Request $request): JsonResponse
    {
        $user = $request->user();

        $user->currentAccessToken()?->delete();

        $this->audit->log('auth.logout', $user);

        return response()->json(['message' => 'Anda telah keluar dari sesi ini.']);
    }

    public function forgotPassword(ForgotPasswordRequest $request): JsonResponse
    {
        $status = Password::sendResetLink($request->only('email'));

        if ($status === Password::RESET_THROTTLED) {
            return response()->json([
                'message' => __('passwords.throttled'),
            ], 429);
        }

        return response()->json([
            'message' => 'Jika email terdaftar, tautan reset password telah dikirim. Periksa kotak masuk Anda.',
        ]);
    }

    public function resetPassword(ResetPasswordRequest $request): JsonResponse
    {
        $status = Password::reset(
            $request->only('email', 'token', 'password', 'password_confirmation'),
            function (User $user, string $password) {
                $user->forceFill(['password' => $password])->save();
                $user->tokens()->delete();
                $this->audit->log('auth.password_reset', $user);
            }
        );

        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages([
                'email' => [__("passwords.{$status}")],
            ]);
        }

        return response()->json(['message' => __('passwords.reset')]);
    }
}
