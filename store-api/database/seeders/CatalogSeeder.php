<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class CatalogSeeder extends Seeder
{
    public function run(): void
    {
        $catalog = json_decode(file_get_contents(__DIR__.'/catalog.json'), true, flags: JSON_THROW_ON_ERROR);

        DB::transaction(function () use ($catalog) {
            // Fixture IDs are fixed. Never overwrite a store's existing inventory.
            if (DB::table('products')->exists() || DB::table('collections')->exists()) {
                return;
            }

            if ($catalog['currency'] !== config('store.currency')) {
                throw new \RuntimeException('Catalog currency does not match the store.');
            }
            $timestamps = ['created_at' => now(), 'updated_at' => now()];
            foreach ($catalog['products'] as $product) {
                $id = $product['id'];
                DB::table('products')->insert([
                    ...$timestamps, 'id' => $id, 'name' => $product['name'],
                    'slug' => $product['slug'], 'description' => $product['description'], 'published' => true,
                ]);

                foreach ($product['images'] as $position => $path) {
                    DB::table('product_images')->insert([
                        'product_id' => $id, 'path' => $path, 'position' => $position,
                    ]);
                }

                foreach ($product['variants'] as $position => $pack) {
                    DB::table('variants')->insert([
                        ...$timestamps, 'id' => $pack['id'], 'product_id' => $id,
                        'sku' => strtoupper($product['slug']).'-'.str_replace(' ', '', $pack['value']),
                        'name' => $pack['name'], 'value' => $pack['value'], 'stock' => $pack['stock'],
                        'position' => $position, 'price_minor' => $this->minor($pack['price']),
                        'regular_price_minor' => isset($pack['regularPrice']) ? $this->minor($pack['regularPrice']) : null,
                    ]);
                }
            }

            foreach ($catalog['products'] as $product) {
                foreach ($product['relatedIds'] as $position => $relatedId) {
                    DB::table('related_products')->insert([
                        'product_id' => $product['id'], 'related_id' => $relatedId, 'position' => $position,
                    ]);
                }
            }

            foreach ($catalog['collections'] as $collection) {
                DB::table('collections')->insert([
                    ...$timestamps, 'id' => $collection['id'], 'name' => $collection['name'],
                    'slug' => $collection['slug'], 'published' => true,
                ]);
                foreach ($collection['productIds'] as $position => $id) {
                    DB::table('collection_product')->insert([
                        'collection_id' => $collection['id'], 'product_id' => $id, 'position' => $position,
                    ]);
                }
            }

            // PostgreSQL sequences do not advance on explicit ID inserts.
            foreach (['products', 'variants', 'collections'] as $table) {
                DB::statement("SELECT setval(pg_get_serial_sequence('$table', 'id'), max(id)) FROM $table");
            }
        });
    }

    private function minor(string $price): int
    {
        if (! preg_match('/^\d+\.\d{2}$/D', $price)) {
            throw new \InvalidArgumentException("Invalid fixture price: $price");
        }

        return (int) str_replace('.', '', $price);
    }
}
