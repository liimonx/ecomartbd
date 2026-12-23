<?php

namespace App\Http\Requests;

class RegisterRequest extends LoginRequest
{
    public function rules(): array
    {
        $rules = parent::rules();
        $rules['name'] = ['required', 'string', 'max:255'];
        $rules['email'][] = 'unique:users,email';
        $rules['password'] = ['required', 'string', 'confirmed', 'min:8', 'max:255'];

        return $rules;
    }
}
