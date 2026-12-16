<?php

namespace Tests;

use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    use CreatesApplication;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolePermissionSeeder::class);
    }

    protected function userWithRole(string $role, array $attributes = []): User
    {
        $user = User::factory()->create($attributes);
        $user->assignRole($role);

        return $user;
    }

    protected function tokenFor(User $user, string $name = 'test'): string
    {
        return $user->createToken($name)->plainTextToken;
    }

    /**
     * Sanctum's request guard caches the resolved user between requests in a
     * single test. Flush guards whenever the token changes so multi-actor
     * scenarios authenticate as the intended user.
     */
    public function withToken(string $token, string $type = 'Bearer')
    {
        $this->app['auth']->forgetGuards();

        return parent::withToken($token, $type);
    }
}
