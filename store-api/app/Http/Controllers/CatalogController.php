<?php

namespace App\Http\Controllers;

use App\Http\Requests\CatalogRequest;
use App\Http\Resources\CollectionResource;
use App\Http\Resources\ProductResource;
use App\Models\Collection;
use App\Models\Product;
use App\Support\Money;
use App\Support\PriceBands;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Pagination\LengthAwarePaginator;

class CatalogController extends Controller
{
    public function settings(): JsonResponse
    {
        $bands = [];
        foreach (PriceBands::ranges() as $key => [$min, $max]) {
            $bands[] = [
                'key' => $key, 'min' => Money::decimal($min),
                'max' => $max === null ? null : Money::decimal($max),
            ];
        }

        return response()->json(['data' => ['currency' => config('store.currency'), 'price_bands' => $bands]]);
    }

    public function products(CatalogRequest $request): AnonymousResourceCollection
    {
        return ProductResource::collection($this->listing($request));
    }

    public function product(string $slug): ProductResource
    {
        return new ProductResource(Product::visible()->with(['images', 'variants'])
            ->where('slug', $slug)->firstOrFail());
    }

    public function related(CatalogRequest $request, string $slug): AnonymousResourceCollection
    {
        $product = Product::visible()->where('slug', $slug)->firstOrFail();

        return ProductResource::collection($this->listing($request, relatedTo: $product));
    }

    public function collections(CatalogRequest $request): AnonymousResourceCollection
    {
        return CollectionResource::collection(Collection::published()->orderBy('id')
            ->paginate($request->integer('per_page', 12))->withQueryString());
    }

    public function collection(CatalogRequest $request, string $slug): CollectionResource
    {
        $collection = Collection::published()->where('slug', $slug)->firstOrFail();
        $page = $this->listing($request, $collection);
        $collection->setRelation('products', $page->getCollection());

        return (new CollectionResource($collection))->additional(['meta' => [
            'current_page' => $page->currentPage(),
            'last_page' => $page->lastPage(),
            'per_page' => $page->perPage(),
            'total' => $page->total(),
        ]]);
    }

    private function listing(CatalogRequest $request, ?Collection $collection = null, ?Product $relatedTo = null): LengthAwarePaginator
    {
        $query = Product::visible()->with(['images', 'variants']);

        $defaultOrder = null;
        if ($relatedTo) {
            $query->join('related_products as link', 'link.related_id', '=', 'products.id')
                ->where('link.product_id', $relatedTo->id);
            $defaultOrder = 'link.position';
        } elseif ($collection?->slug === 'sale') {
            $query->whereHas('variants', fn (Builder $packs) => $packs->whereNotNull('regular_price_minor'));
        } elseif ($collection && $collection->slug !== 'all') {
            $query->join('collection_product as member', 'member.product_id', '=', 'products.id')
                ->where('member.collection_id', $collection->id);
            $defaultOrder = 'member.position';
        }

        if ($request->filled('q')) {
            $pattern = '%'.addcslashes($request->validated('q'), '\\%_').'%';
            $query->where(fn (Builder $search) => $search->whereLike('products.name', $pattern)
                ->orWhereLike('products.description', $pattern));
        }

        $query->where(function (Builder $bands) use ($request) {
            $ranges = PriceBands::ranges();
            foreach ($request->validated('price_ranges', []) as $band) {
                [$min, $max] = $ranges[$band];
                $bands->orWhere(function (Builder $range) use ($min, $max) {
                    $range->where('pack.price_minor', '>=', $min);
                    if ($max !== null) {
                        $range->where('pack.price_minor', '<', $max);
                    }
                });
            }
        });

        match ($request->validated('sort')) {
            'price-asc' => $query->orderBy('pack.price_minor'),
            'price-desc' => $query->orderByDesc('pack.price_minor'),
            'name-asc' => $query->orderBy('products.name'),
            default => $query->when($defaultOrder, fn (Builder $q, string $column) => $q->orderBy($column)),
        };

        return $query->orderBy('products.id')->paginate($request->integer('per_page', 12))->withQueryString();
    }
}
