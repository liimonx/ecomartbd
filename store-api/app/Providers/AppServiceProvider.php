<?php

namespace App\Providers;

use App\Policies\StorePolicy;
use Illuminate\Foundation\Http\Events\RequestHandled;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\ServiceProvider;
use Laravel\Sanctum\Sanctum;

class AppServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        foreach (['catalog', 'inventory', 'fulfillment', 'finance', 'audit'] as $permission) {
            Gate::define($permission, [StorePolicy::class, $permission]);
        }

        foreach (['catalog', 'inventory', 'fulfillment', 'finance'] as $permission) {
            Gate::define('write-'.$permission, fn ($user) => $user->can($permission)
                && in_array($permission, config('store.staff_writes'), true));
        }

        Event::listen(RequestHandled::class, function (RequestHandled $event) {
            $status = $event->response->getStatusCode();
            if ($event->request->is('api/staff/*') && ($status >= 500 || in_array($status, [403, 409, 419, 429], true))) {
                Log::warning('staff.request_failed', [
                    'route' => $event->request->route()?->uri(),
                    'method' => $event->request->method(),
                    'status' => $status,
                ]);
            }
        });

        Gate::define('staff-orders', fn ($user) => $user->canAny(['fulfillment', 'finance']));
        // This API only supports first-party cookie sessions.
        Sanctum::getAccessTokenFromRequestUsing(static fn () => null);
    }
}
