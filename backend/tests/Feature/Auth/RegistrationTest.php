<?php

namespace Tests\Feature\Auth;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RegistrationTest extends TestCase
{
    use RefreshDatabase;

    private function userPayload(array $overrides = []): array
    {
        return array_merge([
            'name' => 'Pengguna Baru',
            'email' => 'pengguna.baru@example.com',
            'phone' => '081234567890',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'role' => 'user',
            'terms' => true,
        ], $overrides);
    }

    public function test_user_can_register_and_receives_token(): void
    {
        $response = $this->postJson('/api/v1/auth/register', $this->userPayload());

        $response->assertCreated()
            ->assertJsonPath('user.role', 'user')
            ->assertJsonPath('user.email', 'pengguna.baru@example.com')
            ->assertJsonStructure(['message', 'token', 'user' => ['id', 'name', 'email', 'role', 'roles', 'permissions']]);

        $this->assertDatabaseHas('users', [
            'email' => 'pengguna.baru@example.com',
            'status' => 'active',
        ]);

        $this->assertDatabaseCount('providers', 0);
    }

    public function test_provider_registration_creates_pending_provider_profile(): void
    {
        $payload = $this->userPayload([
            'email' => 'provider.baru@example.com',
            'role' => 'provider',
            'business_name' => 'Parkir Jaya',
            'business_address' => 'Jl. Sudirman No. 10',
            'city' => 'Bandung',
        ]);

        $response = $this->postJson('/api/v1/auth/register', $payload);

        $response->assertCreated()->assertJsonPath('user.role', 'provider');

        $this->assertDatabaseHas('providers', [
            'business_name' => 'Parkir Jaya',
            'city' => 'Bandung',
            'verification_status' => 'pending',
        ]);
    }

    public function test_registration_requires_terms_acceptance(): void
    {
        $this->postJson('/api/v1/auth/register', $this->userPayload(['terms' => false]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('terms');
    }

    public function test_email_must_be_unique(): void
    {
        $payload = $this->userPayload();

        $this->postJson('/api/v1/auth/register', $payload)->assertCreated();
        $this->postJson('/api/v1/auth/register', $payload)
            ->assertUnprocessable()
            ->assertJsonValidationErrors('email');
    }

    public function test_phone_number_must_be_valid(): void
    {
        $this->postJson('/api/v1/auth/register', $this->userPayload(['phone' => '12345']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('phone');
    }

    public function test_password_must_be_confirmed(): void
    {
        $this->postJson('/api/v1/auth/register', $this->userPayload(['password_confirmation' => 'beda12345']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('password');
    }
}
