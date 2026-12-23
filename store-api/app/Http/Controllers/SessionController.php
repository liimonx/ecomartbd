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
        $user = User::create($request->validated());
        Auth::guard('web')->login($user);
        $request->session()->regenerate();
        $this->carts->mergeGuest($request);

        return $this->show($request)->setStatusCode(201);
    }

    public function login(LoginRequest $request): JsonResponse
    {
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
