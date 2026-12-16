<?php

namespace Database\Seeders;

use App\Models\Provider;
use App\Models\User;
use Illuminate\Database\Seeder;

class ProviderSeeder extends Seeder
{
    public function run(): void
    {
        $owner = User::where('email', 'provider@apkparkir.test')->firstOrFail();

        Provider::updateOrCreate(
            ['user_id' => $owner->id],
            [
                'business_name' => 'Parkir Sejahtera Bandung',
                'owner_name' => $owner->name,
                'business_address' => 'Jl. Merdeka No. 45',
                'city' => 'Bandung',
                'province' => 'Jawa Barat',
                'postal_code' => '40111',
                'phone' => $owner->phone,
                'verification_status' => 'approved',
                'verified_at' => now(),
                'bank_name' => 'BCA',
                'bank_account_number' => '1234567890',
                'bank_account_holder' => $owner->name,
            ]
        );
    }
}
