<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class OrderItem extends Model
{
    public $timestamps = false;

    protected $fillable = ['sku', 'product_snapshot', 'variant_snapshot', 'quantity', 'unit_price_minor'];

    protected function casts(): array
    {
        return [
            'product_snapshot' => 'array',
            'variant_snapshot' => 'array',
        ];
    }
}
