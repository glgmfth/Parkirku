<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class ProfileTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_update_profile(): void
    {
        $user = $this->userWithRole('user', ['phone' => '081200000001']);
        $token = $this->tokenFor($user);

        $this->withToken($token)
            ->putJson('/api/v1/user/profile', [
                'name' => 'Nama Diperbarui',
                'phone' => '081234567891',
            ])
            ->assertOk()
            ->assertJsonPath('data.name', 'Nama Diperbarui')
            ->assertJsonPath('data.phone', '081234567891');

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'name' => 'Nama Diperbarui',
        ]);

        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $user->id,
            'action' => 'user.profile_updated',
        ]);
    }

    public function test_profile_rejects_invalid_phone_number(): void
    {
        $user = $this->userWithRole('user');
        $token = $this->tokenFor($user);

        $this->withToken($token)
            ->putJson('/api/v1/user/profile', ['phone' => 'abc'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('phone');
    }

    public function test_email_cannot_be_changed_through_profile_endpoint(): void
    {
        $user = $this->userWithRole('user', ['email' => 'tetap@example.com']);
        $token = $this->tokenFor($user);

        $this->withToken($token)
            ->putJson('/api/v1/user/profile', ['email' => 'baru@example.com'])
            ->assertOk();

        $this->assertSame('tetap@example.com', $user->fresh()->email);
    }

    public function test_password_change_requires_correct_current_password(): void
    {
        $user = $this->userWithRole('user');
        $token = $this->tokenFor($user);

        $this->withToken($token)
            ->putJson('/api/v1/user/password', [
                'current_password' => 'password-salah',
                'password' => 'password-baru-123',
                'password_confirmation' => 'password-baru-123',
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('current_password');
    }

    public function test_user_can_change_password_and_other_sessions_are_revoked(): void
    {
        $user = $this->userWithRole('user');
        $current = $this->tokenFor($user, 'current');
        $this->tokenFor($user, 'other');

        $this->withToken($current)
            ->putJson('/api/v1/user/password', [
                'current_password' => 'password',
                'password' => 'password-baru-123',
                'password_confirmation' => 'password-baru-123',
            ])
            ->assertOk();

        $this->assertTrue(Hash::check('password-baru-123', $user->fresh()->password));
        $this->assertDatabaseCount('personal_access_tokens', 1);
        $this->assertSame('current', $user->tokens()->first()->name);
    }
}
