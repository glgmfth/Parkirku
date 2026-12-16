<?php

namespace Tests\Feature;

use App\Models\Promo;
use App\Services\BookingService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\CreatesParkingFixtures;
use Tests\TestCase;

class PublicDiscoveryTest extends TestCase
{
    use CreatesParkingFixtures, RefreshDatabase;

    public function test_only_approved_locations_with_approved_providers_are_listed(): void
    {
        $car = $this->vehicleType();
        [$providerUser, $provider] = $this->providerAccount();
        [$pendingUser, $pendingProvider] = $this->providerAccount('pending');

        $visible = $this->locationFor($provider, ['name' => 'Parkir Terlihat']);
        $this->rateFor($visible, $car);

        $draft = $this->locationFor($provider, ['name' => 'Parkir Draft', 'status' => 'draft']);
        $this->rateFor($draft, $car);

        $hidden = $this->locationFor($pendingProvider, ['name' => 'Parkir Provider Pending']);
        $this->rateFor($hidden, $car);

        $response = $this->getJson('/api/v1/locations')->assertOk();

        $names = collect($response->json('data'))->pluck('name');
        $this->assertTrue($names->contains('Parkir Terlihat'));
        $this->assertFalse($names->contains('Parkir Draft'));
        $this->assertFalse($names->contains('Parkir Provider Pending'));
    }

    public function test_location_search_filters_by_city_and_vehicle_type(): void
    {
        $car = $this->vehicleType('Mobil', 'mobil');
        $motor = $this->vehicleType('Motor', 'motor');
        [$providerUser, $provider] = $this->providerAccount();

        $bandung = $this->locationFor($provider, ['name' => 'Parkir Bandung', 'city' => 'Bandung']);
        $this->rateFor($bandung, $car);

        $jakarta = $this->locationFor($provider, ['name' => 'Parkir Jakarta', 'city' => 'Jakarta']);
        $this->rateFor($jakarta, $motor);

        $response = $this->getJson('/api/v1/locations?city=Bandung&vehicle_type_id='.$car->id)->assertOk();
        $names = collect($response->json('data'))->pluck('name');

        $this->assertTrue($names->contains('Parkir Bandung'));
        $this->assertFalse($names->contains('Parkir Jakarta'));

        $motorResponse = $this->getJson('/api/v1/locations?vehicle_type_id='.$motor->id)->assertOk();
        $motorNames = collect($motorResponse->json('data'))->pluck('name');

        $this->assertTrue($motorNames->contains('Parkir Jakarta'));
        $this->assertFalse($motorNames->contains('Parkir Bandung'));
    }

    public function test_detail_and_availability_report_remaining_capacity(): void
    {
        $car = $this->vehicleType();
        $user = $this->userWithRole('user');
        [$providerUser, $provider] = $this->providerAccount();

        $location = $this->locationFor($provider, ['name' => 'Parkir Kapasitas']);
        $rate = $this->rateFor($location, $car, ['capacity' => 2]);
        $vehicle = $this->vehicleFor($user, $car);

        $start = now()->addDay()->setTime(10, 0);
        app(BookingService::class)->create($user, [
            'vehicle_id' => $vehicle->id,
            'parking_location_id' => $location->id,
            'start_time' => $start->toDateTimeString(),
            'duration_minutes' => 60,
        ]);

        $this->getJson('/api/v1/locations/'.$location->slug.'?start_time='
            .$start->copy()->addMinutes(30)->toDateTimeString().'&end_time='
            .$start->copy()->addMinutes(90)->toDateTimeString())
            ->assertOk()
            ->assertJsonPath('data.name', 'Parkir Kapasitas')
            ->assertJsonPath('data.rates.0.available', 1);

        $this->getJson('/api/v1/locations/'.$location->slug.'/availability?start_time='
            .$start->copy()->addMinutes(30)->toDateTimeString().'&end_time='
            .$start->copy()->addMinutes(90)->toDateTimeString())
            ->assertOk()
            ->assertJsonPath('data.0.capacity', 2)
            ->assertJsonPath('data.0.booked', 1)
            ->assertJsonPath('data.0.available', 1);
    }

    public function test_draft_location_detail_returns_not_found(): void
    {
        [$providerUser, $provider] = $this->providerAccount();
        $location = $this->locationFor($provider, ['status' => 'draft']);

        $this->getJson('/api/v1/locations/'.$location->slug)->assertNotFound();
    }

    public function test_promo_can_be_validated_publicly(): void
    {
        Promo::create([
            'code' => 'HEMAT10',
            'name' => 'Hemat 10 Persen',
            'type' => 'percentage',
            'value' => 10,
            'max_discount' => 5000,
            'min_transaction' => 10000,
            'quota' => 10,
            'is_active' => true,
        ]);

        $this->postJson('/api/v1/promos/validate', ['code' => 'hemat10', 'amount' => 20000])
            ->assertOk()
            ->assertJsonPath('data.discount_amount', 2000)
            ->assertJsonPath('data.total_after_discount', 18000);

        $this->postJson('/api/v1/promos/validate', ['code' => 'HEMAT10', 'amount' => 5000])
            ->assertUnprocessable();

        $this->postJson('/api/v1/promos/validate', ['code' => 'TIDAKADA', 'amount' => 20000])
            ->assertUnprocessable();
    }
}
