<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Commission;
use App\Models\Payment;
use App\Models\Refund;
use App\Models\Setting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\CreatesParkingFixtures;
use Tests\TestCase;

class AdminWorkflowTest extends TestCase
{
    use CreatesParkingFixtures, RefreshDatabase;

    public function test_admin_can_verify_pending_provider(): void
    {
        [$providerUser, $provider] = $this->providerAccount('pending');
        $admin = $this->userWithRole('admin');

        $this->withToken($this->tokenFor($admin))
            ->postJson('/api/v1/admin/providers/'.$provider->id.'/verify', ['action' => 'approve'])
            ->assertOk()
            ->assertJsonPath('data.verification_status', 'approved');

        $this->assertNotNull($provider->fresh()->verified_at);
    }

    public function test_admin_can_reject_provider_with_reason(): void
    {
        [$providerUser, $provider] = $this->providerAccount('under_review');
        $admin = $this->userWithRole('admin');

        $this->withToken($this->tokenFor($admin))
            ->postJson('/api/v1/admin/providers/'.$provider->id.'/verify', [
                'action' => 'reject',
                'rejection_reason' => 'Dokumen tidak terbaca',
            ])
            ->assertOk()
            ->assertJsonPath('data.verification_status', 'rejected')
            ->assertJsonPath('data.rejection_reason', 'Dokumen tidak terbaca');
    }

    public function test_admin_can_view_provider_detail_with_locations_that_have_no_loaded_photos(): void
    {
        $car = $this->vehicleType();
        [$providerUser, $provider] = $this->providerAccount();
        $location = $this->locationFor($provider);
        $this->rateFor($location, $car);

        $admin = $this->userWithRole('admin');

        $this->withToken($this->tokenFor($admin))
            ->getJson('/api/v1/admin/providers/'.$provider->id)
            ->assertOk()
            ->assertJsonPath('data.id', $provider->id)
            ->assertJsonPath('data.locations.0.id', $location->id)
            ->assertJsonPath('data.locations.0.cover_photo_url', null)
            ->assertJsonPath('data.locations_count', 1);
    }

    public function test_location_cannot_be_approved_for_unverified_provider(): void
    {
        $car = $this->vehicleType();
        [$providerUser, $provider] = $this->providerAccount('pending');
        $location = $this->locationFor($provider, ['status' => 'pending']);
        $this->rateFor($location, $car);

        $admin = $this->userWithRole('admin');

        $this->withToken($this->tokenFor($admin))
            ->postJson('/api/v1/admin/locations/'.$location->id.'/moderate', ['action' => 'approve'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['provider']);
    }

    public function test_admin_can_approve_location_and_it_becomes_public(): void
    {
        $car = $this->vehicleType();
        [$providerUser, $provider] = $this->providerAccount();
        $location = $this->locationFor($provider, ['name' => 'Lokasi Moderasi', 'status' => 'pending']);
        $this->rateFor($location, $car);

        $admin = $this->userWithRole('admin');

        $this->withToken($this->tokenFor($admin))
            ->postJson('/api/v1/admin/locations/'.$location->id.'/moderate', ['action' => 'approve'])
            ->assertOk()
            ->assertJsonPath('data.status', 'approved');

        $this->getJson('/api/v1/locations/'.$location->slug)->assertOk();
    }

    public function test_admin_can_settle_commissions_and_provider_sees_it(): void
    {
        $car = $this->vehicleType();
        $user = $this->userWithRole('user');
        [$providerUser, $provider] = $this->providerAccount();
        $location = $this->locationFor($provider);
        $this->rateFor($location, $car, ['base_price' => 10000]);
        $vehicle = $this->vehicleFor($user, $car);

        $booking = $this->paidBooking($user, $vehicle, $location);
        $commission = Commission::where('payment_id', $booking->latestPayment->id)->firstOrFail();

        $admin = $this->userWithRole('admin');

        $this->withToken($this->tokenFor($admin))
            ->postJson('/api/v1/admin/commissions/settle', ['provider_id' => $provider->id])
            ->assertOk()
            ->assertJsonPath('data.count', 1);

        $this->assertSame('settled', $commission->fresh()->status);
        $this->assertNotNull($commission->fresh()->settled_at);

        $this->withToken($this->tokenFor($providerUser))
            ->getJson('/api/v1/provider/commissions/summary')
            ->assertOk()
            ->assertJsonPath('data.settled.count', 1);
    }

    public function test_refund_can_be_approved_and_processed_by_admin(): void
    {
        $car = $this->vehicleType();
        $user = $this->userWithRole('user');
        [$providerUser, $provider] = $this->providerAccount();
        $location = $this->locationFor($provider);
        $this->rateFor($location, $car, ['base_price' => 10000]);
        $vehicle = $this->vehicleFor($user, $car);

        $booking = $this->paidBooking($user, $vehicle, $location, now()->addDays(2)->setTime(10, 0));

        $this->withToken($this->tokenFor($user))
            ->postJson('/api/v1/bookings/'.$booking->id.'/cancel', ['reason' => 'Uji refund'])
            ->assertOk();

        $refund = Refund::where('booking_id', $booking->id)->firstOrFail();
        $admin = $this->userWithRole('admin');
        $adminToken = $this->tokenFor($admin);

        $this->withToken($adminToken)
            ->postJson('/api/v1/admin/refunds/'.$refund->id.'/approve')
            ->assertOk()
            ->assertJsonPath('data.status', 'approved');

        $this->withToken($adminToken)
            ->postJson('/api/v1/admin/refunds/'.$refund->id.'/process')
            ->assertOk()
            ->assertJsonPath('data.status', 'processed');

        $this->assertDatabaseHas('payments', ['id' => $refund->payment_id, 'status' => Payment::STATUS_REFUNDED]);
        $this->assertDatabaseHas('bookings', ['id' => $booking->id, 'status' => Booking::STATUS_REFUNDED]);
        $this->assertDatabaseHas('refunds', ['id' => $refund->id, 'status' => 'processed']);
        $this->assertDatabaseHas('commissions', ['payment_id' => $refund->payment_id, 'status' => 'cancelled']);
    }

    public function test_settings_are_restricted_to_admin(): void
    {
        $admin = $this->userWithRole('admin');
        $provider = $this->userWithRole('provider');

        $this->withToken($this->tokenFor($provider))->getJson('/api/v1/admin/settings')->assertForbidden();
        $this->withToken($this->tokenFor($admin))->getJson('/api/v1/admin/settings')->assertOk();

        $this->withToken($this->tokenFor($admin))
            ->putJson('/api/v1/admin/settings', [
                'settings' => [
                    ['key' => 'commission_percentage', 'value' => 12, 'group' => 'payment', 'type' => 'integer'],
                ],
            ])
            ->assertOk();

        $this->assertSame(12, (int) Setting::get('commission_percentage'));
    }

    public function test_only_admin_can_create_admin_accounts(): void
    {
        $admin = $this->userWithRole('admin');
        $provider = $this->userWithRole('provider');

        $payload = [
            'name' => 'Admin Baru',
            'email' => 'admin.baru@apkparkir.test',
            'phone' => '081299999999',
            'password' => 'password',
            'password_confirmation' => 'password',
        ];

        $this->withToken($this->tokenFor($provider))
            ->postJson('/api/v1/admin/admins', $payload)
            ->assertForbidden();

        $this->withToken($this->tokenFor($admin))
            ->postJson('/api/v1/admin/admins', $payload)
            ->assertCreated()
            ->assertJsonPath('data.role', 'admin');

        $this->assertDatabaseHas('users', ['email' => 'admin.baru@apkparkir.test']);
    }

    public function test_admin_can_suspend_user_and_revoke_their_tokens(): void
    {
        $target = $this->userWithRole('user');
        $this->tokenFor($target, 'target-device');
        $admin = $this->userWithRole('admin');

        $this->withToken($this->tokenFor($admin))
            ->putJson('/api/v1/admin/users/'.$target->id, ['status' => 'suspended'])
            ->assertOk()
            ->assertJsonPath('data.status', 'suspended');

        $this->assertSame(0, $target->tokens()->count());
    }
}
