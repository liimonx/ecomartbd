<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Order extends Model
{
    public const UNRESOLVED = ['pending', 'creating', 'executing', 'refunding'];

    protected $fillable = ['name', 'email', 'address', 'status', 'currency', 'total_minor',
        'quote_id', 'subtotal_minor', 'shipping_minor', 'discount_minor', 'tax_minor', 'payment_method', 'payment_status'];

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class)->orderBy('id');
    }
}
