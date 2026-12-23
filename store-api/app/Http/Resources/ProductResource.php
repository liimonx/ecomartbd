<?php

namespace App\Http\Resources;

use App\Support\Money;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'description' => $this->description,
            'currency' => config('store.currency'),
            'price' => Money::decimal($this->variants->first()->price_minor),
            'images' => $this->images->pluck('path'),
            'variants' => VariantResource::collection($this->variants),
        ];
    }
}
