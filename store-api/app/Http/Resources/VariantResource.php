<?php

namespace App\Http\Resources;

use App\Support\Money;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class VariantResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'value' => $this->value,
            'stock' => $this->stock,
            'price' => Money::decimal($this->price_minor),
            'regularPrice' => $this->when($this->regular_price_minor !== null,
                fn () => Money::decimal($this->regular_price_minor)),
        ];
    }
}
