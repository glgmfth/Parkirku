<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class UserSeeder extends Seeder
{
    public function run(): void
    {
        $users = [
            ['name' => 'Administrator Platform', 'email' => 'admin@apkparkir.test', 'phone' => '081200000002', 'role' => 'admin'],
            ['name' => 'Budi Santoso', 'email' => 'provider@apkparkir.test', 'phone' => '081200000003', 'role' => 'provider'],
            ['name' => 'Andi Pratama', 'email' => 'user@apkparkir.test', 'phone' => '081200000005', 'role' => 'user'],
        ];

        foreach ($users as $data) {
            $user = User::updateOrCreate(
                ['email' => $data['email']],
                [
                    'name' => $data['name'],
                    'phone' => $data['phone'],
                    'password' => Hash::make('password'),
                    'status' => 'active',
                    'email_verified_at' => now(),
                ]
            );

            if (! $user->hasRole($data['role'])) {
                $user->syncRoles([$data['role']]);
            }
        }
    }
}
