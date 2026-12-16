<?php

namespace Tests\Feature\Authorization;

use App\Models\Provider;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RoleAccessTest extends TestCase
{
    use RefreshDatabase;

    private function providerFor($user): Provider
    {
        return Provider::create([
            'user_id' => $user->id,
            'business_name' => 'Parkir Uji',
            'owner_name' => $user->name,
            'business_address' => 'Jl. Uji No. 1',
            'city' => 'Bandung',
            'phone' => $user->phone ?? '081234567890',
            'verification_status' => 'approved',
        ]);
    }

    public function test_guest_cannot_access_protected_endpoints(): void
    {
        $this->getJson('/api/v1/dashboard')->assertUnauthorized();
        $this->getJson('/api/v1/admin/users')->assertUnauthorized();
    }

    public function test_user_can_access_own_dashboard_but_not_admin_area(): void
    {
        $user = $this->userWithRole('user');
        $token = $this->tokenFor($user);

        $this->withToken($token)->getJson('/api/v1/dashboard')->assertOk();
        $this->withToken($token)->getJson('/api/v1/admin/users')->assertForbidden();
    }

    public function test_provider_can_access_provider_profile_but_not_admin_area(): void
    {
        $user = $this->userWithRole('provider');
        $this->providerFor($user);
        $token = $this->tokenFor($user);

        $this->withToken($token)->getJson('/api/v1/provider/profile')
            ->assertOk()
            ->assertJsonPath('data.business_name', 'Parkir Uji');

        $this->withToken($token)->getJson('/api/v1/admin/users')->assertForbidden();
    }

    public function test_user_cannot_access_provider_area(): void
    {
        $user = $this->userWithRole('user');
        $token = $this->tokenFor($user);

        $this->withToken($token)->getJson('/api/v1/provider/profile')->assertForbidden();
    }

    public function test_admin_can_list_users(): void
    {
        $admin = $this->userWithRole('admin');
        $this->userWithRole('user');
        $token = $this->tokenFor($admin);

        $this->withToken($token)->getJson('/api/v1/admin/users')
            ->assertOk()
            ->assertJsonStructure(['data', 'links', 'meta']);
    }

    public function test_admin_can_access_settings_and_admin_accounts(): void
    {
        $admin = $this->userWithRole('admin');
        $token = $this->tokenFor($admin);

        $this->withToken($token)->getJson('/api/v1/admin/users')->assertOk();
        $this->withToken($token)->getJson('/api/v1/admin/settings')->assertOk();
        $this->withToken($token)->getJson('/api/v1/admin/admins')->assertOk();
    }

    public function test_suspended_user_is_blocked_from_protected_endpoints(): void
    {
        $user = $this->userWithRole('user');
        $token = $this->tokenFor($user);

        $user->update(['status' => 'suspended']);

        $this->withToken($token)->getJson('/api/v1/dashboard')->assertForbidden();
    }
}
