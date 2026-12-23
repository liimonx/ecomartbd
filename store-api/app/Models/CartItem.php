<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CartItem extends Model
{
    protected $fillable = ['variant_id', 'quantity', 'quoted_price_minor'];

    public function variant(): BelongsTo
    {
        return $this->belongsTo(Variant::class);
    }
}
