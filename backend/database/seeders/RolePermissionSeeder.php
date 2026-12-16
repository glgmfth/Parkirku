<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RolePermissionSeeder extends Seeder
{
    public function run(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $permissions = [
            'dashboard.view',
            'users.view',
            'users.manage',
            'providers.view',
            'providers.verify',
            'providers.manage',
            'locations.view',
            'locations.manage',
            'locations.approve',
            'rates.manage',
            'slots.manage',
            'bookings.view',
            'bookings.create',
            'bookings.manage',
            'bookings.validate',
            'payments.view',
            'payments.manage',
            'refunds.manage',
            'reports.view',
            'reports.view_all',
            'reviews.create',
            'reviews.moderate',
            'promos.manage',
            'complaints.create',
            'complaints.manage',
            'audit.view',
            'commission.view',
            'commission.manage',
            'settings.manage',
            'roles.manage',
        ];

        foreach ($permissions as $permission) {
            Permission::firstOrCreate(['name' => $permission, 'guard_name' => 'web']);
        }

        $rolePermissions = [
            'user' => [
                'dashboard.view', 'bookings.create', 'bookings.view', 'payments.view',
                'reports.view', 'reviews.create', 'complaints.create',
            ],
            'provider' => [
                'dashboard.view', 'locations.view', 'locations.manage', 'rates.manage',
                'slots.manage', 'bookings.view', 'bookings.validate', 'payments.view',
                'reports.view', 'commission.view', 'complaints.manage',
            ],
            'admin' => $permissions,
        ];

        foreach ($rolePermissions as $roleName => $assignedPermissions) {
            $role = Role::firstOrCreate(['name' => $roleName, 'guard_name' => 'web']);
            $role->syncPermissions($assignedPermissions);
        }

        // Platform hanya memakai tiga role. Bersihkan role lama bila seeder dijalankan ulang.
        Role::whereNotIn('name', array_keys($rolePermissions))->get()->each->delete();
        Permission::whereNotIn('name', $permissions)->get()->each->delete();

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
}
