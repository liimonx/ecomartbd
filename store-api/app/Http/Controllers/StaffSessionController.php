<?php

namespace App\Http\Controllers;

use App\Http\Requests\LoginRequest;
use App\Models\User;
use App\Policies\StorePolicy;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class StaffSessionController extends Controller
{
    public function login(LoginRequest $request): JsonResponse
    {
        $guard = Auth::guard('web');
        abort_if($guard->check(), 409, 'A session is already active.');

        // Staff login rotates the session without claiming the storefront guest cart.
        if (! $guard->attemptWhen($request->validated(), fn (User $user) => $user->canAny(StorePolicy::ABILITIES))) {
            return response()->json(['message' => 'Invalid staff credentials.'], 401);
        }
        $request->session()->regenerate();

        return $this->identity($guard->user());
    }

    public function me(Request $request): JsonResponse
    {
        return $this->identity($request->user());
    }

    private function identity(User $user): JsonResponse
    {
        $abilities = array_values(array_filter(StorePolicy::ABILITIES, fn (string $ability) => $user->can($ability)));
        abort_if(! $abilities, 403);

        return response()->json(['data' => [
            ...$user->only(['id', 'name', 'email', 'role']),
            'abilities' => $abilities,
            'write_abilities' => array_values(array_filter($abilities, fn (string $ability) => $user->can('write-'.$ability))),
        ]])->header('Cache-Control', 'private, no-store');
    }
}
