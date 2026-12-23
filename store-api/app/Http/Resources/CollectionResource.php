<?php

namespace App\Http\Resources;

use App\Models\Collection;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CollectionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'is_category' => ! in_array($this->slug, Collection::NAVIGATION_SLUGS, true),
            'thumbnail' => $this->thumbnail,
            'products' => ProductResource::collection($this->whenLoaded('products')),
        ];
    }
}
