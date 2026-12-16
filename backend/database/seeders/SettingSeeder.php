<?php

namespace Database\Seeders;

use App\Models\Setting;
use Illuminate\Database\Seeder;

class SettingSeeder extends Seeder
{
    public function run(): void
    {
        $settings = [
            ['key' => 'commission_percentage', 'value' => '10', 'group' => 'commission', 'type' => 'integer'],
            ['key' => 'booking_payment_timeout_minutes', 'value' => '15', 'group' => 'booking', 'type' => 'integer'],
            ['key' => 'booking_max_duration_minutes', 'value' => '1440', 'group' => 'booking', 'type' => 'integer'],
            ['key' => 'refund_min_hours_before_start', 'value' => '2', 'group' => 'refund', 'type' => 'integer'],
            ['key' => 'platform_name', 'value' => 'ParkirKu', 'group' => 'general', 'type' => 'string'],
        ];

        foreach ($settings as $setting) {
            Setting::updateOrCreate(['key' => $setting['key']], $setting);
        }
    }
}
