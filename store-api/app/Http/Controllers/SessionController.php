<?php

namespace App\Http\Controllers;

use App\Http\Requests\LoginRequest;
use App\Http\Requests\RegisterRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\CartService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;

class SessionController extends Controller
{
    public function __construct(private readonly CartService $carts) {}

    public function register(RegisterRequest $request): JsonResponse
    {
        abort_if(Auth::guard('web')->check(), 409, 'Sign out before creating another account.');

        $user = User::create($request->validated());
        Auth::guard('web')->login($user);
        $request->session()->regenerate();
        $this->carts->mergeGuest($request);

        return $this->show($request)->setStatusCode(201);
    }

    public function login(LoginRequest $request): JsonResponse
    {
        // A stale storefront tab must not replace an active staff session.
        $current = Auth::guard('web')->user();
        abort_if($current && $current->email !== $request->validated('email'), 409, 'Sign out before changing accounts.');

        if (! Auth::guard('web')->attempt($request->validated())) {
            return response()->json(['message' => 'Invalid credentials.'], 401);
        }

        $request->session()->regenerate();
        $this->carts->mergeGuest($request);

        return $this->show($request);
    }

    public function show(Request $request): JsonResponse
    {
        return (new UserResource($request->user()))->response()
            ->header('Cache-Control', 'private, no-store');
    }

    public function destroy(Request $request): Response
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->noContent();
    }
}
