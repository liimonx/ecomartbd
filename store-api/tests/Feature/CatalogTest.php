<?php

namespace Tests\Feature;

use Database\Seeders\BdtDemoPriceSeeder;
use Database\Seeders\CatalogSeeder;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class CatalogTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(CatalogSeeder::class);
    }

    public function test_demo_price_upgrade_only_changes_original_fixture_prices(): void
    {
        DB::table('variants')->where('id', 1)->update(['price_minor' => 700]);
        DB::table('variants')->where('id', 2)->update(['price_minor' => 1199, 'regular_price_minor' => 1399, 'stock' => 1]);
        $this->seed(BdtDemoPriceSeeder::class);
        $this->seed(BdtDemoPriceSeeder::class);
        $this->assertDatabaseHas('variants', ['id' => 1, 'price_minor' => 700]);
        $this->assertDatabaseHas('variants', ['id' => 2, 'price_minor' => 119900, 'regular_price_minor' => 139900, 'stock' => 1]);
    }

    public function test_store_currency_and_price_filters_use_the_same_configured_bands(): void
    {
        $this->getJson('/api/catalog/settings')->assertOk()->assertJsonPath('data.currency', 'BDT')
            ->assertJsonPath('data.price_bands.3.key', '1000+');
        config(['store.price_breaks' => '250,5000']);
        DB::table('variants')->where('id', 1)->update(['price_minor' => 500000]);
        $this->getJson('/api/catalog/settings')->assertOk()->assertJsonPath('data.currency', 'BDT')
            ->assertJsonPath('data.price_bands.1', ['key' => '250-5000', 'min' => '250.00', 'max' => '5000.00']);
        $this->getJson('/api/collections/all?price_ranges[]=5000%2B')->assertOk()
            ->assertJsonPath('data.products.*.id', [1])->assertJsonPath('data.products.0.currency', 'BDT');
        $this->getJson('/api/products?price_ranges[]=8%2B')->assertUnprocessable();
        $this->withHeader('Origin', 'http://localhost:3000')->getJson('/api/cart')->assertJsonPath('data.currency', 'BDT');
    }

    public function test_product_exposes_ordered_packs_and_images_with_exact_prices(): void
    {
        $this->getJson('/api/products/medjool-dates')->assertOk()
            ->assertJsonPath('data.id', 1)
            ->assertJsonPath('data.price', '699.00')
            ->assertJsonPath('data.images', ['/food/medjool-dates.webp', '/food/medjool-dates-green.webp'])
            ->assertJsonPath('data.variants.1.value', '500 g')
            ->assertJsonPath('data.variants.1.price', '1199.00')
            ->assertJsonPath('data.variants.1.regularPrice', '1399.00')
            ->assertJsonPath('data.variants.2.stock', 0)
            ->assertJsonMissingPath('data.variants.0.regularPrice')
            ->assertJsonMissingPath('data.variants.0.sku');
    }

    public function test_navigation_and_curated_lists_preserve_fixture_order(): void
    {
        $this->getJson('/api/collections')->assertOk()->assertJsonCount(12, 'data')
            ->assertJsonPath('data.5.slug', 'dry-food')->assertJsonMissingPath('data.0.products');
        $this->getJson('/api/collections/featured')->assertOk()
            ->assertJsonPath('data.products.*.id', [1, 2, 4, 7, 9]);
        $this->getJson('/api/products/medjool-dates/related')->assertOk()
            ->assertJsonPath('data.*.id', [8, 9, 6, 2, 3]);
    }

    public function test_category_thumbnails_follow_visible_members_and_available_photos(): void
    {
        $this->getJson('/api/collections')->assertOk()
            ->assertJsonPath('data.0.is_category', false)
            ->assertJsonPath('data.5.is_category', true)
            ->assertJsonPath('data.5.thumbnail', '/food/medjool-dates-green.webp');

        DB::table('products')->where('id', 1)->update(['published' => false]);
        DB::table('product_images')->where('product_id', 8)->where('position', 1)->delete();
        $this->getJson('/api/collections/dry-food')->assertJsonPath('data.thumbnail', '/food/golden-raisins.webp');
        DB::table('product_images')->where('product_id', 8)->delete();
        $this->getJson('/api/collections')->assertJsonPath('data.5.thumbnail', null);
    }

    public function test_sale_membership_tracks_discounts_on_any_variant(): void
    {
        $this->getJson('/api/collections/sale')->assertOk()->assertJsonPath('data.products.*.id', [1]);
        DB::table('variants')->where('id', 2)->update(['regular_price_minor' => null]);
        $this->getJson('/api/collections/sale')->assertOk()->assertJsonPath('data.products', []);
    }

    public function test_multiple_bands_are_applied_before_sorting_and_pagination(): void
    {
        $url = '/api/collections/all?price_ranges[]=0-250&price_ranges[]=1000%2B&sort=price-desc&per_page=2&page=2';
        $this->getJson($url)->assertOk()->assertJsonPath('data.products.*.id', [8, 5])
            ->assertJsonPath('meta.current_page', 2)->assertJsonPath('meta.per_page', 2)
            ->assertJsonPath('meta.last_page', 3)->assertJsonPath('meta.total', 5);
    }

    public function test_band_boundaries_and_ties_use_the_first_pack_and_product_id(): void
    {
        DB::table('variants')->whereIn('id', [1, 4])->update(['price_minor' => 25000]);
        DB::table('variants')->where('id', 6)->update(['price_minor' => 50000]);
        $this->getJson('/api/products?price_ranges[]=250-500&sort=price-asc')
            ->assertOk()->assertJsonPath('data.*.id', [1, 2, 6]);
    }

    public function test_search_matches_literal_text_and_stays_in_collection(): void
    {
        $this->getJson('/api/products?q=CarAMel')->assertOk()->assertJsonPath('data.*.id', [1, 3]);
        $this->getJson('/api/products?q=%25')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/api/collections/dry-food?q=honey')->assertOk()->assertJsonPath('meta.total', 0);
        $this->getJson('/api/products?sort=name-asc&per_page=1')->assertOk()->assertJsonPath('data.0.id', 6);
    }

    public function test_hidden_and_missing_records_are_not_discoverable(): void
    {
        DB::table('products')->where('id', 8)->update(['published' => false]);
        DB::table('collections')->where('id', 5)->update(['published' => false]);
        DB::table('variants')->where('id', 18)->delete();
        foreach (['products/golden-raisins', 'products/golden-raisins/related', 'products/whole-cashews',
            'products/unknown', 'collections/sale', 'collections/unknown'] as $path) {
            $this->getJson('/api/'.$path)->assertNotFound();
        }
        $this->getJson('/api/products')->assertJsonPath('meta.total', 7);
        $this->getJson('/api/collections')->assertJsonPath('meta.total', 11);
        $this->getJson('/api/collections/dry-food')->assertJsonPath('data.products.*.id', [1]);
        $this->getJson('/api/products/medjool-dates/related')->assertJsonPath('data.*.id', [6, 2, 3]);
    }

    public function test_invalid_filters_return_field_errors(): void
    {
        $this->getJson('/api/products?sort=bad&page=0&per_page=49&price_ranges[]=bad&q[]=x')
            ->assertUnprocessable()->assertJsonValidationErrors(['sort', 'page', 'per_page', 'price_ranges.0', 'q']);
    }

    public function test_reseeding_preserves_inventory_and_does_not_duplicate_packs(): void
    {
        DB::table('variants')->where('id', 1)->update(['stock' => 1]);
        $this->seed(CatalogSeeder::class);
        $this->assertDatabaseCount('variants', 19);
        $this->assertDatabaseHas('variants', ['id' => 1, 'stock' => 1]);
    }

    public function test_database_rejects_negative_stock(): void
    {
        $this->expectException(QueryException::class);
        DB::table('variants')->where('id', 1)->update(['stock' => -1]);
    }
}
