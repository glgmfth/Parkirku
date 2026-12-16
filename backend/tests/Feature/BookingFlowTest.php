<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Commission;
use App\Models\Payment;
use App\Models\Promo;
use App\Models\PromoRedemption;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\CreatesParkingFixtures;
use Tests\TestCase;

class BookingFlowTest extends TestCase
{
    use CreatesParkingFixtures, RefreshDatabase;

    private function bookingPayload($vehicle, $location, $start, int $duration = 60, array $extra = []): array
    {
        return [
            'vehicle_id' => $vehicle->id,
            'parking_location_id' => $location->id,
            'start_time' => $start->toDateTimeString(),
            'duration_minutes' => $duration,
            ...$extra,
        ];
    }

    public function test_booking_creation_applies_promo_and_reserves_quota(): void
    {
        $car = $this->vehicleType();
        $user = $this->userWithRole('user');
        [$providerUser, $provider] = $this->providerAccount();
        $location = $this->locationFor($provider);
        $this->rateFor($location, $car, ['base_price' => 20000]);
        $vehicle = $this->vehicleFor($user, $car);

        $promo = Promo::create([
            'code' => 'PARKIR5K',
            'name' => 'Potongan 5 Ribu',
            'type' => 'fixed',
            'value' => 5000,
            'min_transaction' => 10000,
            'quota' => 5,
            'is_active' => true,
        ]);

        $response = $this->withToken($this->tokenFor($user))
            ->postJson('/api/v1/bookings', $this->bookingPayload(
                $vehicle,
                $location,
                now()->addDay()->setTime(10, 0),
                60,
                ['promo_code' => 'parkir5k']
            ))
            ->assertCreated()
            ->assertJsonPath('data.status', Booking::STATUS_PENDING_PAYMENT)
            ->assertJsonPath('data.discount_amount', 5000)
            ->assertJsonPath('data.total_price', 15000);

        $this->assertDatabaseHas('promos', ['id' => $promo->id, 'used_count' => 1]);
        $this->assertDatabaseHas('promo_redemptions', [
            'promo_id' => $promo->id,
            'user_id' => $user->id,
            'discount_amount' => 5000,
        ]);
    }

    public function test_mock_payment_confirms_booking_and_creates_commission(): void
    {
        $car = $this->vehicleType();
        $user = $this->userWithRole('user');
        [$providerUser, $provider] = $this->providerAccount();
        $location = $this->locationFor($provider);
        $this->rateFor($location, $car, ['base_price' => 20000]);
        $vehicle = $this->vehicleFor($user, $car);

        $token = $this->tokenFor($user);
        $booking = $this->withToken($token)
            ->postJson('/api/v1/bookings', $this->bookingPayload($vehicle, $location, now()->addHours(3)))
            ->assertCreated()
            ->json('data');

        $payment = $this->withToken($token)
            ->postJson('/api/v1/bookings/'.$booking['id'].'/pay', ['payment_method' => 'qris'])
            ->assertCreated()
            ->json('data');

        $this->assertSame('mock', $payment['gateway']);
        $this->assertTrue($payment['is_mock']);

        $this->withToken($token)
            ->postJson('/api/v1/payments/'.$payment['id'].'/mock-pay')
            ->assertOk()
            ->assertJsonPath('data.status', Payment::STATUS_PAID);

        $this->assertDatabaseHas('bookings', ['id' => $booking['id'], 'status' => Booking::STATUS_CONFIRMED]);
        $this->assertDatabaseHas('commissions', [
            'payment_id' => $payment['id'],
            'provider_id' => $provider->id,
            'commission_amount' => 2000,
            'provider_amount' => 18000,
            'status' => 'pending',
        ]);
    }

    public function test_mock_webhook_is_idempotent(): void
    {
        $car = $this->vehicleType();
        $user = $this->userWithRole('user');
        [$providerUser, $provider] = $this->providerAccount();
        $location = $this->locationFor($provider);
        $this->rateFor($location, $car, ['base_price' => 10000]);
        $vehicle = $this->vehicleFor($user, $car);

        $token = $this->tokenFor($user);
        $booking = $this->withToken($token)
            ->postJson('/api/v1/bookings', $this->bookingPayload($vehicle, $location, now()->addHours(3)))
            ->json('data');
        $payment = $this->withToken($token)
            ->postJson('/api/v1/bookings/'.$booking['id'].'/pay')
            ->json('data');

        $payload = [
            'transaction_code' => $payment['transaction_code'],
            'status' => 'paid',
            'event_id' => 'evt-idempotent-1',
        ];

        $this->postJson('/api/v1/payments/webhook/mock', $payload)
            ->assertOk()
            ->assertJsonPath('duplicate', false);

        $this->postJson('/api/v1/payments/webhook/mock', $payload)
            ->assertOk()
            ->assertJsonPath('duplicate', true);

        $this->assertSame(1, Commission::query()->where('payment_id', $payment['id'])->count());
        $this->assertSame(Payment::STATUS_PAID, Payment::find($payment['id'])->status);
        $this->assertDatabaseHas('payment_webhooks', [
            'gateway' => 'mock',
            'event_id' => 'evt-idempotent-1',
        ]);
    }

    public function test_capacity_is_enforced_for_overlapping_bookings(): void
    {
        $car = $this->vehicleType();
        $firstUser = $this->userWithRole('user');
        $secondUser = $this->userWithRole('user');
        [$providerUser, $provider] = $this->providerAccount();
        $location = $this->locationFor($provider);
        $this->rateFor($location, $car, ['capacity' => 1]);

        $firstVehicle = $this->vehicleFor($firstUser, $car);
        $secondVehicle = $this->vehicleFor($secondUser, $car);
        $start = now()->addDay()->setTime(9, 0);

        $this->withToken($this->tokenFor($firstUser))
            ->postJson('/api/v1/bookings', $this->bookingPayload($firstVehicle, $location, $start))
            ->assertCreated();

        $this->withToken($this->tokenFor($secondUser))
            ->postJson('/api/v1/bookings', $this->bookingPayload($secondVehicle, $location, $start->copy()->addMinutes(15)))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['start_time']);
    }

    public function test_cancel_releases_promo_and_creates_refund_request(): void
    {
        $car = $this->vehicleType();
        $user = $this->userWithRole('user');
        [$providerUser, $provider] = $this->providerAccount();
        $location = $this->locationFor($provider);
        $this->rateFor($location, $car, ['base_price' => 20000]);
        $vehicle = $this->vehicleFor($user, $car);

        $promo = Promo::create([
            'code' => 'BATAL5K',
            'name' => 'Promo Pembatalan',
            'type' => 'fixed',
            'value' => 5000,
            'quota' => 5,
            'is_active' => true,
        ]);

        $token = $this->tokenFor($user);
        $booking = $this->withToken($token)
            ->postJson('/api/v1/bookings', $this->bookingPayload(
                $vehicle,
                $location,
                now()->addDays(2)->setTime(10, 0),
                60,
                ['promo_code' => $promo->code]
            ))
            ->assertCreated()
            ->json('data');

        $payment = $this->withToken($token)
            ->postJson('/api/v1/bookings/'.$booking['id'].'/pay')
            ->json('data');
        $this->withToken($token)
            ->postJson('/api/v1/payments/'.$payment['id'].'/mock-pay')
            ->assertOk();

        $this->withToken($token)
            ->postJson('/api/v1/bookings/'.$booking['id'].'/cancel', ['reason' => 'Rencana berubah'])
            ->assertOk()
            ->assertJsonPath('data.status', Booking::STATUS_CANCELLED);

        $this->assertSame(0, $promo->fresh()->used_count);
        $this->assertDatabaseMissing('promo_redemptions', ['booking_id' => $booking['id']]);
        $this->assertDatabaseHas('refunds', [
            'booking_id' => $booking['id'],
            'payment_id' => $payment['id'],
            'amount' => 15000,
            'status' => 'requested',
        ]);
    }

    public function test_expiry_command_releases_capacity_and_promo(): void
    {
        $car = $this->vehicleType();
        $user = $this->userWithRole('user');
        [$providerUser, $provider] = $this->providerAccount();
        $location = $this->locationFor($provider);
        $this->rateFor($location, $car);
        $vehicle = $this->vehicleFor($user, $car);

        $promo = Promo::create([
            'code' => 'EXPIRED1',
            'name' => 'Promo Kedaluwarsa',
            'type' => 'fixed',
            'value' => 1000,
            'quota' => 3,
            'is_active' => true,
        ]);

        $booking = $this->withToken($this->tokenFor($user))
            ->postJson('/api/v1/bookings', $this->bookingPayload(
                $vehicle,
                $location,
                now()->addDay(),
                60,
                ['promo_code' => $promo->code]
            ))
            ->assertCreated()
            ->json('data');

        Booking::whereKey($booking['id'])->update(['expires_at' => now()->subMinute()]);

        $this->artisan('bookings:expire-unpaid')->assertSuccessful();

        $this->assertDatabaseHas('bookings', ['id' => $booking['id'], 'status' => Booking::STATUS_EXPIRED]);
        $this->assertSame(0, $promo->fresh()->used_count);
        $this->assertSame(0, PromoRedemption::query()->where('booking_id', $booking['id'])->count());
    }

    public function test_provider_check_in_out_then_user_review_updates_rating(): void
    {
        $car = $this->vehicleType();
        $user = $this->userWithRole('user');
        [$providerUser, $provider] = $this->providerAccount();
        $location = $this->locationFor($provider);
        $this->rateFor($location, $car);
        $vehicle = $this->vehicleFor($user, $car);

        $booking = $this->paidBooking($user, $vehicle, $location, now()->addMinutes(10));
        $providerToken = $this->tokenFor($providerUser);

        $this->withToken($providerToken)
            ->postJson('/api/v1/provider/bookings/'.$booking->id.'/check-in')
            ->assertOk()
            ->assertJsonPath('data.status', Booking::STATUS_ACTIVE);

        $this->withToken($providerToken)
            ->postJson('/api/v1/provider/bookings/'.$booking->id.'/check-out')
            ->assertOk()
            ->assertJsonPath('data.status', Booking::STATUS_COMPLETED);

        $this->withToken($this->tokenFor($user))
            ->postJson('/api/v1/reviews', [
                'booking_id' => $booking->id,
                'rating' => 5,
                'comment' => 'Bersih dan cepat.',
            ])
            ->assertCreated()
            ->assertJsonPath('data.rating', 5);

        $this->assertDatabaseHas('parking_locations', [
            'id' => $location->id,
            'reviews_count' => 1,
            'rating_avg' => 5,
        ]);

        $this->withToken($this->tokenFor($user))
            ->postJson('/api/v1/reviews', [
                'booking_id' => $booking->id,
                'rating' => 4,
            ])
            ->assertUnprocessable();
    }

    public function test_provider_can_operate_own_booking_but_other_provider_cannot(): void
    {
        $car = $this->vehicleType();
        $user = $this->userWithRole('user');
        [$providerUser, $provider] = $this->providerAccount();
        $location = $this->locationFor($provider);
        $this->rateFor($location, $car);
        $vehicle = $this->vehicleFor($user, $car);

        [$otherProviderUser] = $this->providerAccount();

        $booking = $this->paidBooking($user, $vehicle, $location, now()->addMinutes(10));

        $this->withToken($this->tokenFor($otherProviderUser))
            ->postJson('/api/v1/provider/bookings/'.$booking->id.'/check-in')
            ->assertForbidden();

        $this->withToken($this->tokenFor($providerUser))
            ->postJson('/api/v1/provider/bookings/'.$booking->id.'/check-in')
            ->assertOk()
            ->assertJsonPath('data.status', Booking::STATUS_ACTIVE);
    }

    public function test_user_cannot_view_another_users_booking(): void
    {
        $car = $this->vehicleType();
        $owner = $this->userWithRole('user');
        $other = $this->userWithRole('user');
        [$providerUser, $provider] = $this->providerAccount();
        $location = $this->locationFor($provider);
        $this->rateFor($location, $car);
        $vehicle = $this->vehicleFor($owner, $car);

        $booking = $this->paidBooking($owner, $vehicle, $location, now()->addHours(3));

        $this->withToken($this->tokenFor($other))
            ->getJson('/api/v1/bookings/'.$booking->id)
            ->assertForbidden();

        $this->withToken($this->tokenFor($owner))
            ->getJson('/api/v1/bookings/'.$booking->id)
            ->assertOk()
            ->assertJsonPath('data.booking_code', $booking->booking_code);
    }
}
