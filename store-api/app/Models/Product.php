<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Product extends Model
{
    public function variants(): HasMany
    {
        return $this->hasMany(Variant::class)->orderBy('position');
    }

    public function images(): HasMany
    {
        return $this->hasMany(ProductImage::class)->orderBy('position');
    }

    public function scopeVisible(Builder $query): void
    {
        // Position zero is unique per product and supplies the listing price.
        $query->select('products.*')->where('products.published', true)
            ->join('variants as pack', 'pack.product_id', '=', 'products.id')
            ->where('pack.position', 0);
    }
}
