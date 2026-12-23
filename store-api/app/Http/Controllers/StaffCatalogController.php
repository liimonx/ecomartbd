<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\Variant;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StaffCatalogController extends Controller
{
    private function filters(Request $request): array
    {
        return $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'visibility' => ['sometimes', 'in:published,hidden'],
            'stock' => ['sometimes', 'in:in,out'],
            'page' => ['sometimes', 'integer', 'between:1,1000000'],
        ]);
    }

    private function productsMatching(Builder $query, array $filters): void
    {
        if (isset($filters['visibility'])) {
            $query->where('published', $filters['visibility'] === 'published');
        }
    }

    private function packsMatching(Builder $query, array $filters): void
    {
        if (isset($filters['stock'])) {
            $query->where('stock', $filters['stock'] === 'out' ? '=' : '>', 0);
        }
    }

    private function pattern(string $term): string
    {
        return '%'.addcslashes($term, '\\%_').'%';
    }

    private function productData(Product $product): array
    {
        return [
            ...$product->only(['id', 'name', 'slug', 'description', 'published', 'catalog_version']),
            'images' => $product->images->pluck('path'),
            'variants' => $product->variants->map(fn (Variant $pack) => $pack->only([
                'id', 'sku', 'name', 'value', 'position', 'price_minor', 'regular_price_minor', 'stock', 'catalog_version',
            ])),
        ];
    }

    public function products(Request $request): JsonResponse
    {
        $filters = $this->filters($request);
        $query = Product::with(['images', 'variants']);
        $this->productsMatching($query, $filters);
        if (isset($filters['q'])) {
            $pattern = $this->pattern($filters['q']);
            $query->where(fn (Builder $search) => $search->whereLike('name', $pattern)
                ->orWhereLike('slug', $pattern)
                ->orWhereHas('variants', function (Builder $packs) use ($pattern, $filters) {
                    $this->packsMatching($packs, $filters);
                    $packs->whereLike('sku', $pattern);
                }));
        }
        if (isset($filters['stock'])) {
            $query->whereHas('variants', fn (Builder $packs) => $this->packsMatching($packs, $filters));
        }

        return $this->listing($query->orderBy('id'), $this->productData(...));
    }

    public function show(int $id): JsonResponse
    {
        $product = Product::with(['images', 'variants'])->findOrFail($id);

        return response()->json(['data' => $this->productData($product)])->header('Cache-Control', 'private, no-store');
    }

    public function variants(Request $request): JsonResponse
    {
        $filters = $this->filters($request);
        $query = Variant::with('product');
        $this->packsMatching($query, $filters);
        $query->whereHas('product', fn (Builder $products) => $this->productsMatching($products, $filters));
        if (isset($filters['q'])) {
            $pattern = $this->pattern($filters['q']);
            $query->where(fn (Builder $search) => $search->whereLike('sku', $pattern)
                ->orWhereHas('product', fn (Builder $products) => $products->whereLike('name', $pattern)->orWhereLike('slug', $pattern)));
        }

        return $this->listing($query->orderBy('product_id')->orderBy('position'), fn (Variant $pack) => [
            ...$pack->only(['id', 'sku', 'name', 'value', 'stock']),
            'product' => $pack->product->only(['id', 'name', 'slug', 'published']),
        ]);
    }

    private function listing(Builder $query, callable $map): JsonResponse
    {
        $page = $query->paginate(20);

        return response()->json([
            'data' => $page->getCollection()->map($map),
            'meta' => [
                'current_page' => $page->currentPage(), 'last_page' => $page->lastPage(),
                'per_page' => $page->perPage(), 'total' => $page->total(),
            ],
        ])->header('Cache-Control', 'private, no-store');
    }
}
