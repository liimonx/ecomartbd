<?php

namespace App\Http\Controllers;

use App\Http\Resources\UserResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

class AccountController extends Controller
{
    public function update(Request $request): JsonResponse
    {
        $user = $request->user();
        if (is_string($request->email)) {
            $request->merge(['email' => mb_strtolower($request->email)]);
        }

        $changingEmail = $request->email !== $user->email;
        $fields = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['bail', 'required', 'string', 'email', 'max:255', Rule::unique('users')->ignore($user)],
            'current_password' => $changingEmail ? ['required', 'string', 'current_password:web'] : ['exclude'],
        ]);

        $user->name = $fields['name'];
        if ($changingEmail) {
            $user->email = $fields['email'];
            $user->email_verified_at = null;
        }
        $user->save();

        return (new UserResource($user))->response()->header('Cache-Control', 'private, no-store');
    }

    public function password(Request $request): Response
    {
        $fields = $request->validate([
            'current_password' => ['required', 'string', 'current_password:web'],
            'password' => ['required', 'string', 'confirmed', 'different:current_password', 'min:8', 'max:255'],
        ]);

        $request->user()->update(['password' => $fields['password']]);
        $request->session()->regenerate();

        return response()->noContent();
    }
}
