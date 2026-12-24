<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CreateProductTest extends TestCase
{
    use RefreshDatabase;

    private function payload(): array
    {
        return [
            'name' => 'Test Tea', 'slug' => 'test-tea', 'description' => 'Tea',
            'published' => true, 'reason' => 'New catalog item',
            'images' => ['/products/tea.webp'],
            'variants' => [[
                'sku' => 'TEA-100', 'name' => 'Pack', 'value' => '100g',
                'price_minor' => 12000, 'regular_price_minor' => null, 'stock' => 5,
            ]],
        ];
    }

    public function test_catalog_staff_can_create_a_product(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'catalog']));
        $this->postJson('/api/staff/products', $this->payload())->assertCreated();
        $this->assertDatabaseHas('products', ['slug' => 'test-tea', 'published' => true]);
        $this->assertDatabaseHas('variants', ['sku' => 'TEA-100', 'stock' => 5, 'position' => 0]);
        $this->assertDatabaseHas('product_images', ['path' => '/products/tea.webp']);
        $this->assertDatabaseHas('staff_actions', ['action' => 'catalog']);
        $this->postJson('/api/staff/products', $this->payload())->assertUnprocessable();
    }

    public function test_inventory_staff_cannot_create_products(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'inventory']));
        $this->postJson('/api/staff/products', $this->payload())->assertForbidden();
    }
}
