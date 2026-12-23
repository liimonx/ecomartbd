<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/** Upgrade only unchanged local demo packs. No exchange rate or inventory edits. */
class BdtDemoPriceSeeder extends Seeder
{
    private const ORIGINAL = [
        1 => 699, 1199, 2299, 850, 1500, 450, 800, 299, 525, 325, 599, 575, 1050, 399, 875, 350, 625, 750, 1399,
    ];

    public function run(): void
    {
        if (! app()->environment('local', 'testing')) {
            throw new RuntimeException('Demo prices are for local and test installations only.');
        }

        $catalog = json_decode(file_get_contents(__DIR__.'/catalog.json'), true, flags: JSON_THROW_ON_ERROR);
        DB::transaction(function () use ($catalog) {
            foreach ($catalog['products'] as $product) {
                foreach ($product['variants'] as $pack) {
                    $id = $pack['id'];
                    $sku = strtoupper($product['slug']).'-'.str_replace(' ', '', $pack['value']);
                    DB::table('variants')->where('id', $id)->where('sku', $sku)
                        ->where('price_minor', self::ORIGINAL[$id])
                        ->where('regular_price_minor', $id === 2 ? 1399 : null)
                        ->update([
                            'price_minor' => (int) str_replace('.', '', $pack['price']),
                            'regular_price_minor' => isset($pack['regularPrice'])
                                ? (int) str_replace('.', '', $pack['regularPrice']) : null,
                            'updated_at' => now(),
                        ]);
                }
            }
        });
    }
}
