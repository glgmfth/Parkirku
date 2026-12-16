<?php

namespace Database\Seeders;

use App\Models\ParkingLocation;
use App\Models\ParkingOperatingHour;
use App\Models\ParkingRate;
use App\Models\ParkingSlot;
use App\Models\User;
use App\Models\VehicleType;
use Illuminate\Database\Seeder;

class ParkingSeeder extends Seeder
{
    public function run(): void
    {
        $owner = User::where('email', 'provider@apkparkir.test')->firstOrFail();
        $provider = $owner->provider()->firstOrFail();

        $car = VehicleType::updateOrCreate(['slug' => 'mobil'], ['name' => 'Mobil', 'icon' => 'car', 'is_active' => true]);
        $motor = VehicleType::updateOrCreate(['slug' => 'motor'], ['name' => 'Motor', 'icon' => 'bike', 'is_active' => true]);

        $locations = [
            [
                'name' => 'Parkir Basement Mall Central',
                'description' => 'Parkir basement terhubung langsung dengan mal, dilengkapi CCTV dan petugas 24 jam.',
                'address' => 'Jl. Pasirkaliki No. 121',
                'city' => 'Bandung',
                'province' => 'Jawa Barat',
                'postal_code' => '40173',
                'latitude' => -6.9147447,
                'longitude' => 107.6098100,
                'opening_time' => '00:00:00',
                'closing_time' => '23:59:00',
                'is_24_hours' => true,
                'facilities' => ['CCTV', 'Lampu Penerangan', 'Petugas 24 Jam', 'Akses Mal'],
                'rates' => [
                    'mobil' => ['base_price' => 5000, 'additional_price' => 3000, 'capacity' => 40, 'prefix' => 'CAR'],
                    'motor' => ['base_price' => 2000, 'additional_price' => 1000, 'capacity' => 30, 'prefix' => 'MOT'],
                ],
            ],
            [
                'name' => 'Gedung Parkir Asia Afrika',
                'description' => 'Parkir gedung dekat kawasan wisata Asia Afrika dengan akses lift dan toilet.',
                'address' => 'Jl. Asia Afrika No. 88',
                'city' => 'Bandung',
                'province' => 'Jawa Barat',
                'postal_code' => '40111',
                'latitude' => -6.9215000,
                'longitude' => 107.6072000,
                'opening_time' => '06:00:00',
                'closing_time' => '22:00:00',
                'is_24_hours' => false,
                'facilities' => ['CCTV', 'Lift', 'Toilet', 'Keamanan'],
                'rates' => [
                    'mobil' => ['base_price' => 4000, 'additional_price' => 2500, 'capacity' => 25, 'prefix' => 'CAR'],
                    'motor' => ['base_price' => 1500, 'additional_price' => 1000, 'capacity' => 20, 'prefix' => 'MOT'],
                ],
            ],
            [
                'name' => 'Parkir Terbuka Dago',
                'description' => 'Area parkir terbuka di kawasan Dago dengan tarif terjangkau.',
                'address' => 'Jl. Ir. H. Juanda No. 210',
                'city' => 'Bandung',
                'province' => 'Jawa Barat',
                'postal_code' => '40135',
                'latitude' => -6.8850000,
                'longitude' => 107.6130000,
                'opening_time' => '07:00:00',
                'closing_time' => '21:00:00',
                'is_24_hours' => false,
                'facilities' => ['Lampu Penerangan', 'Petugas Parkir'],
                'rates' => [
                    'mobil' => ['base_price' => 3000, 'additional_price' => 2000, 'capacity' => 20, 'prefix' => 'CAR'],
                    'motor' => ['base_price' => 1000, 'additional_price' => 1000, 'capacity' => 15, 'prefix' => 'MOT'],
                ],
            ],
        ];

        foreach ($locations as $data) {
            $rates = $data['rates'];
            unset($data['rates']);

            $location = ParkingLocation::updateOrCreate(
                ['slug' => \Illuminate\Support\Str::slug($data['name'])],
                [
                    ...$data,
                    'provider_id' => $provider->id,
                    'phone' => $provider->phone,
                    'status' => 'approved',
                    'approved_at' => now(),
                ]
            );

            ParkingOperatingHour::where('parking_location_id', $location->id)->delete();

            for ($day = 0; $day <= 6; $day++) {
                ParkingOperatingHour::create([
                    'parking_location_id' => $location->id,
                    'day_of_week' => $day,
                    'is_closed' => false,
                    'open_time' => $location->is_24_hours ? '00:00:00' : $location->opening_time,
                    'close_time' => $location->is_24_hours ? '23:59:00' : $location->closing_time,
                ]);
            }

            foreach ($rates as $slug => $rate) {
                $vehicleType = $slug === 'mobil' ? $car : $motor;

                ParkingRate::updateOrCreate(
                    ['parking_location_id' => $location->id, 'vehicle_type_id' => $vehicleType->id],
                    [
                        'base_price' => $rate['base_price'],
                        'duration_unit_minutes' => 60,
                        'additional_price' => $rate['additional_price'],
                        'additional_unit_minutes' => 60,
                        'capacity' => $rate['capacity'],
                        'is_active' => true,
                    ]
                );

                for ($index = 1; $index <= $rate['capacity']; $index++) {
                    ParkingSlot::updateOrCreate(
                        [
                            'parking_location_id' => $location->id,
                            'slot_code' => sprintf('%s-%02d', $rate['prefix'], $index),
                        ],
                        [
                            'vehicle_type_id' => $vehicleType->id,
                            'status' => 'available',
                        ]
                    );
                }
            }
        }
    }
}
