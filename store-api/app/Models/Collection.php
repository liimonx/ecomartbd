<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class Collection extends Model
{
    public const NAVIGATION_SLUGS = ['all', 'featured', 'best-sellers', 'new', 'sale'];

    public function scopePublished(Builder $query): void
    {
        // Prefer the green second photo of the first visible member with images.
        $thumbnail = Product::visible()
            ->join('collection_product as member', 'member.product_id', '=', 'products.id')
            ->join('product_images as photo', 'photo.product_id', '=', 'products.id')
            ->whereColumn('member.collection_id', 'collections.id')
            ->orderBy('member.position')->orderBy('products.id')
            ->orderByRaw('CASE WHEN photo.position = 1 THEN 0 ELSE 1 END')
            ->orderBy('photo.position')->select('photo.path')->limit(1);

        $query->where('published', true)->select('collections.*')->selectSub($thumbnail, 'thumbnail');
    }
}
