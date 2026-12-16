<?php

namespace Tests\Feature\Auth;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LoginTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_login_with_valid_credentials(): void
    {
        $user = $this->userWithRole('user', ['email' => 'login@example.com']);

        $response = $this->postJson('/api/v1/auth/login', [
            'email' => 'login@example.com',
            'password' => 'password',
        ]);

        $response->assertOk()
            ->assertJsonPath('user.id', $user->id)
            ->assertJsonPath('user.role', 'user')
            ->assertJsonStructure(['token', 'user']);

        $this->assertDatabaseCount('personal_access_tokens', 1);
    }

    public function test_login_fails_with_wrong_password(): void
    {
        $this->userWithRole('user', ['email' => 'salah@example.com']);

        $this->postJson('/api/v1/auth/login', [
            'email' => 'salah@example.com',
            'password' => 'password-salah',
        ])->assertUnprocessable()->assertJsonValidationErrors('email');
    }

    public function test_suspended_account_cannot_login(): void
    {
        $this->userWithRole('user', [
            'email' => 'suspend@example.com',
            'status' => 'suspended',
        ]);

        $this->postJson('/api/v1/auth/login', [
            'email' => 'suspend@example.com',
            'password' => 'password',
        ])->assertForbidden();
    }

    public function test_authenticated_user_can_fetch_profile(): void
    {
        $user = $this->userWithRole('user');
        $token = $this->tokenFor($user);

        $this->withToken($token)
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.id', $user->id)
            ->assertJsonPath('data.role', 'user');
    }

    public function test_logout_revokes_current_token(): void
    {
        $user = $this->userWithRole('user');
        $token = $this->tokenFor($user);

        $this->withToken($token)->postJson('/api/v1/auth/logout')->assertOk();

        $this->assertDatabaseCount('personal_access_tokens', 0);

        // Guard auth menyimpan user pada proses test yang sama; reset agar token
        // yang sudah dihapus benar-benar diuji ulang terhadap database.
        $this->app['auth']->forgetGuards();

        $this->withToken($token)->getJson('/api/v1/auth/me')->assertUnauthorized();
    }

    public function test_dashboard_requires_authentication(): void
    {
        $this->getJson('/api/v1/dashboard')->assertUnauthorized();
    }
}
