<?php

namespace App\Http\Resources;

use App\Models\OrderItem;
use App\Support\Money;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class OrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'status' => $this->status,
            'payment_method' => $this->payment_method,
            'payment_status' => $this->payment_status,
            'fulfillment_status' => $this->fulfillment_status,
            'tracking_number' => $this->tracking_number,
            'subtotal' => Money::decimal($this->subtotal_minor),
            'discount' => Money::decimal($this->discount_minor),
            'shipping' => Money::decimal($this->shipping_minor),
            'tax' => Money::decimal($this->tax_minor),
            'currency' => $this->currency,
            'total' => Money::decimal($this->total_minor),
            'created_at' => $this->created_at->toISOString(),
            'items' => $this->items->map(fn (OrderItem $item) => [
                'id' => $item->id,
                'product' => $item->product_snapshot,
                'variant' => $item->variant_snapshot,
                'price' => Money::decimal($item->unit_price_minor),
                'quantity' => $item->quantity,
            ]),
        ];
    }
}
