<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CatalogRequest extends FormRequest
{
    public const PRICE_BANDS = [
        '0-4' => [0, 400],
        '4-6' => [400, 600],
        '6-8' => [600, 800],
        '8+' => [800, null],
    ];

    public function rules(): array
    {
        return [
            'q' => ['nullable', 'string', 'max:100'],
            'sort' => ['sometimes', Rule::in(['default', 'price-asc', 'price-desc', 'name-asc'])],
            'price_ranges' => ['sometimes', 'array', 'list', 'max:4'],
            'price_ranges.*' => ['string', 'distinct', Rule::in(array_keys(self::PRICE_BANDS))],
            'page' => ['sometimes', 'integer', 'between:1,1000000'],
            'per_page' => ['sometimes', 'integer', 'between:1,48'],
        ];
    }
}
