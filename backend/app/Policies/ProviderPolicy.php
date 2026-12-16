<?php

namespace App\Policies;

use App\Models\Provider;
use App\Models\User;

class ProviderPolicy
{
    public function view(User $user, Provider $provider): bool
    {
        return $user->id === $provider->user_id;
    }

    public function update(User $user, Provider $provider): bool
    {
        return $user->id === $provider->user_id;
    }

    public function manageLocations(User $user, Provider $provider): bool
    {
        return $user->id === $provider->user_id;
    }
}
