<?php

namespace App\Http\Requests;

use App\Support\PriceBands;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CatalogRequest extends FormRequest
{
    public function rules(): array
    {
        $bands = PriceBands::ranges();

        return [
            'q' => ['nullable', 'string', 'max:100'],
            'sort' => ['sometimes', Rule::in(['default', 'price-asc', 'price-desc', 'name-asc'])],
            'price_ranges' => ['sometimes', 'array', 'list', 'max:'.count($bands)],
            'price_ranges.*' => ['string', 'distinct', Rule::in(array_keys($bands))],
            'page' => ['sometimes', 'integer', 'between:1,1000000'],
            'per_page' => ['sometimes', 'integer', 'between:1,48'],
        ];
    }
}
