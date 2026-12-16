<?php

namespace App\Providers;

use App\Models\Provider;
use App\Policies\ProviderPolicy;
use Illuminate\Foundation\Support\Providers\AuthServiceProvider as ServiceProvider;

class AuthServiceProvider extends ServiceProvider
{
    protected $policies = [
        Provider::class => ProviderPolicy::class,
    ];
}
