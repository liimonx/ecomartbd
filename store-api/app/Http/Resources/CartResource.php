<?php

namespace App\Http\Resources;

use App\Models\CartItem;
use App\Support\Money;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CartResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $total = 0;
        $items = $this->items->map(function (CartItem $item) use (&$total) {
            $variant = $item->variant;
            $product = $variant->product;
            $visible = $product->published && $product->variants->first()?->position === 0;
            $minor = $visible ? $variant->price_minor : $item->quoted_price_minor;
            $total += $minor * $item->quantity;
            $price = Money::decimal($minor);

            // Keep withdrawn lines removable without publishing draft catalog data.
            return [
                'id' => $item->id,
                'product' => $visible ? new ProductResource($product) : [
                    'id' => $product->id, 'slug' => 'unavailable', 'name' => 'Unavailable product',
                    'description' => '', 'images' => [], 'variants' => [], 'price' => $price,
                ],
                'variant' => $visible ? new VariantResource($variant) : [
                    'id' => $variant->id, 'name' => 'Pack', 'value' => 'Unavailable',
                    'stock' => 0, 'price' => $price,
                ],
                'quantity' => $item->quantity,
                'price' => $price,
                'price_changed' => $item->quoted_price_minor !== $minor,
                'stock_conflict' => ! $visible || $item->quantity > $variant->stock,
            ];
        });

        return ['id' => $this->id, 'currency' => config('store.currency'), 'items' => $items, 'total' => Money::decimal($total)];
    }
}
