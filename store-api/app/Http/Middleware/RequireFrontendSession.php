<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class RequireFrontendSession
{
    public function handle(Request $request, Closure $next): Response
    {
        // Sanctum only starts a CSRF-protected session for first-party requests.
        abort_unless($request->hasSession(), 403, 'A storefront session is required.');

        return $next($request);
    }
}
