<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\CatalogSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StaffCatalogTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(CatalogSeeder::class);
        $this->withHeader('Origin', 'http://localhost:3001');
    }

    public function test_hidden_products_can_be_recovered_and_stale_edits_are_rejected(): void
    {
        $this->getJson('/api/staff/products')->assertUnauthorized();
        $this->actingAs(User::factory()->create(['role' => 'catalog']));
        $url = '/api/staff/products/1';
        $this->getJson($url)->assertOk()->assertHeader('Cache-Control', 'no-store, private')
            ->assertJsonPath('data.catalog_version', 1)->assertJsonPath('data.variants.0.sku', 'MEDJOOL-DATES-250g');
        $hide = ['reason' => 'Take offline', 'published' => false];
        $this->patchJson($url, $hide)->assertUnprocessable();
        $this->patchJson($url, $hide + ['expected_version' => 1])->assertOk()->assertJsonPath('data.catalog_version', 2);
        $this->getJson('/api/products/medjool-dates')->assertNotFound();
        $this->getJson('/api/staff/products?q=dates-1000G&visibility=hidden&stock=out')->assertOk()
            ->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.id', 1);
        $this->getJson('/api/staff/products?q=dates-250g&stock=out')->assertJsonCount(0, 'data');
        $this->getJson('/api/staff/products?visibility=published&q=medjool')->assertJsonCount(0, 'data');
        $this->getJson('/api/staff/products?stock=bad&page=0')->assertUnprocessable();
        $edit = ['name' => 'New name', 'description' => 'New description', 'published' => true, 'reason' => 'Back online'];
        $this->patchJson($url, $edit + ['expected_version' => 1])->assertConflict();
        $this->patchJson($url, $edit + ['expected_version' => 2])->assertOk();
        $this->getJson('/api/products/medjool-dates')->assertOk()->assertJsonPath('data.name', 'New name')
            ->assertJsonMissingPath('data.catalog_version')->assertJsonMissingPath('data.variants.0.sku');
        $this->assertDatabaseCount('staff_actions', 2);
    }

    public function test_prices_are_versioned_independently_of_stock_and_require_explicit_sale_removal(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'admin']));
        $url = '/api/staff/variants/1/price';
        $price = ['reason' => 'Sale', 'price_minor' => 9999, 'expected_version' => 1];
        $this->patchJson($url, $price)->assertUnprocessable();
        $this->patchJson($url, $price + ['regular_price_minor' => 9999])->assertUnprocessable();
        $this->postJson('/api/staff/variants/1/adjustments', ['expected_stock' => 3, 'delta' => -1, 'reason' => 'Count'])->assertOk();
        $this->patchJson($url, $price + ['regular_price_minor' => 10000])->assertOk()->assertJsonPath('catalog_version', 2);
        $this->patchJson($url, $price + ['regular_price_minor' => null])->assertConflict();
        $this->getJson('/api/products/medjool-dates')->assertJsonPath('data.variants.0.regularPrice', '100.00');
        $this->patchJson($url, [...$price, 'expected_version' => 2, 'regular_price_minor' => null])->assertOk();
        $this->getJson('/api/products/medjool-dates')->assertJsonMissingPath('data.variants.0.regularPrice')
            ->assertJsonPath('data.price', '99.99')->assertJsonPath('data.variants.0.stock', 2);
    }

    public function test_inventory_reads_and_writes_are_isolated(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'catalog']));
        $this->getJson('/api/staff/variants')->assertForbidden();
        $this->postJson('/api/staff/variants/1/adjustments')->assertForbidden();
        $this->actingAs(User::factory()->create(['role' => 'inventory']));
        $this->getJson('/api/staff/products')->assertForbidden();
        $this->getJson('/api/staff/products/1')->assertForbidden();
        $this->patchJson('/api/staff/variants/1/price')->assertForbidden();
        $this->getJson('/api/staff/variants?q=medjool-dates&stock=out')->assertOk()
            ->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.stock', 0)->assertJsonMissingPath('data.0.price_minor');
        $this->getJson('/api/staff/variants?q=Medjool%20Dates&stock=in')->assertJsonCount(2, 'data');
        $this->getJson('/api/staff/variants?q=dates-250g')->assertJsonCount(1, 'data');
        $adjust = ['expected_stock' => 3, 'reason' => 'Count'];
        $url = '/api/staff/variants/1/adjustments';
        $this->postJson($url, $adjust + ['delta' => 0])->assertUnprocessable();
        $this->postJson($url, $adjust + ['delta' => 2])->assertOk();
        $this->postJson($url, $adjust + ['delta' => -1])->assertConflict()->assertJsonPath('current_stock', 5);
        $this->assertDatabaseHas('variants', ['id' => 1, 'stock' => 5]);
        $this->assertDatabaseCount('stock_adjustments', 1);
    }
}
