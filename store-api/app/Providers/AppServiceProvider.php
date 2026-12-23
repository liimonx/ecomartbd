<?php

namespace App\Providers;

use App\Policies\StorePolicy;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;
use Laravel\Sanctum\Sanctum;

class AppServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        foreach (['catalog', 'inventory', 'fulfillment', 'finance', 'audit'] as $permission) {
            Gate::define($permission, [StorePolicy::class, $permission]);
        }

        Gate::define('staff-orders', fn ($user) => $user->canAny(['fulfillment', 'finance']));
        // This API only supports first-party cookie sessions.
        Sanctum::getAccessTokenFromRequestUsing(static fn () => null);
    }
}
