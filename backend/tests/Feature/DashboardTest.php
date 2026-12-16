<?php

namespace Tests\Feature;

use App\Models\Provider;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    private function cardKeys(array $response): array
    {
        return array_column($response['data']['cards'], 'key');
    }

    public function test_user_dashboard_exposes_user_cards(): void
    {
        $user = $this->userWithRole('user');
        $token = $this->tokenFor($user);

        $response = $this->withToken($token)->getJson('/api/v1/dashboard')->assertOk();

        $this->assertSame('user', $response->json('data.role'));
        $this->assertContains('active_bookings', $this->cardKeys($response->json()));
        $this->assertContains('upcoming_bookings', $this->cardKeys($response->json()));
        $this->assertContains('completed_bookings', $this->cardKeys($response->json()));
    }

    public function test_provider_dashboard_exposes_provider_cards(): void
    {
        $user = $this->userWithRole('provider');
        Provider::create([
            'user_id' => $user->id,
            'business_name' => 'Parkir Dashboard',
            'owner_name' => $user->name,
            'business_address' => 'Jl. Dashboard No. 1',
            'city' => 'Bandung',
            'phone' => '081234567890',
            'verification_status' => 'approved',
        ]);
        $token = $this->tokenFor($user);

        $response = $this->withToken($token)->getJson('/api/v1/dashboard')->assertOk();

        $this->assertSame('provider', $response->json('data.role'));
        $this->assertSame('Parkir Dashboard', $response->json('data.provider.business_name'));
        $this->assertContains('locations', $this->cardKeys($response->json()));
        $this->assertContains('today_revenue', $this->cardKeys($response->json()));
    }

    public function test_admin_dashboard_exposes_platform_metrics(): void
    {
        $admin = $this->userWithRole('admin');
        $token = $this->tokenFor($admin);

        $response = $this->withToken($token)->getJson('/api/v1/dashboard')->assertOk();

        $this->assertSame('admin', $response->json('data.role'));
        $keys = $this->cardKeys($response->json());
        $this->assertContains('total_users', $keys);
        $this->assertContains('pending_providers', $keys);
        $this->assertContains('platform_commission', $keys);
    }

    public function test_admin_dashboard_includes_platform_metrics(): void
    {
        $admin = $this->userWithRole('admin');
        $token = $this->tokenFor($admin);

        $response = $this->withToken($token)->getJson('/api/v1/dashboard')->assertOk();

        $this->assertSame('admin', $response->json('data.role'));
        $keys = $this->cardKeys($response->json());
        $this->assertContains('total_users', $keys);
        $this->assertContains('pending_providers', $keys);
        $this->assertContains('platform_commission', $keys);
    }
}
