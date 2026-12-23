<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class CartItemRequest extends FormRequest
{
    public function rules(): array
    {
        $rules = ['quantity' => ['required', 'integer:strict', 'min:1', 'max:2147483647']];

        if ($this->isMethod('POST')) {
            $rules['product_id'] = ['required', 'integer:strict', 'min:1'];
            $rules['variant_id'] = ['required', 'integer:strict', 'min:1'];
        }

        return $rules;
    }
}
