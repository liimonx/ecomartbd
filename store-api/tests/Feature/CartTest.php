<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\CatalogSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class CartTest extends TestCase
{
    use RefreshDatabase;

    private const PACK = ['product_id' => 1, 'variant_id' => 1, 'quantity' => 1];

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(CatalogSeeder::class);
        $this->withHeader('Origin', 'http://localhost:3000');
    }

    public function test_guest_cart_is_private_and_uses_live_unit_prices(): void
    {
        $cart = $this->getJson('/api/cart')->assertOk()->assertHeader('Cache-Control', 'no-store, private')
            ->assertJsonPath('data.items', [])->assertJsonPath('data.total', '0.00')->json('data.id');
        $this->postJson('/api/cart/items', [...self::PACK, 'price' => '0.01', 'user_id' => 19])
            ->assertOk()->assertJsonPath('data.id', $cart)->assertJsonPath('data.total', '699.00')
            ->assertJsonPath('data.items.0.product.slug', 'medjool-dates')
            ->assertJsonPath('data.items.0.variant.value', '250 g')
            ->assertJsonMissingPath('data.guest_key');
        $this->postJson('/api/cart/items', self::PACK)->assertOk()->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.items.0.quantity', 2)->assertJsonPath('data.total', '1398.00');
        $this->postJson('/api/cart/items', [...self::PACK, 'variant_id' => 2])->assertOk()
            ->assertJsonCount(2, 'data.items')->assertJsonPath('data.items.1.price', '1199.00')
            ->assertJsonPath('data.items.1.variant.regularPrice', '1399.00')->assertJsonPath('data.total', '2597.00');
        $this->assertDatabaseHas('variants', ['id' => 1, 'stock' => 3]);
    }

    public function test_bad_packs_and_quantities_cannot_change_the_cart(): void
    {
        foreach ([null, 0, 4, 999] as $id) {
            $this->postJson('/api/cart/items', [...self::PACK, 'variant_id' => $id])
                ->assertUnprocessable()->assertJsonValidationErrors('variant_id');
        }
        foreach ([0, -1, 1.2, true, '2'] as $quantity) {
            $this->postJson('/api/cart/items', [...self::PACK, 'quantity' => $quantity])
                ->assertUnprocessable()->assertJsonValidationErrors('quantity');
        }
        $this->postJson('/api/cart/items', [...self::PACK, 'variant_id' => 3])->assertConflict()
            ->assertJsonPath('available', 0);
        $this->assertDatabaseCount('cart_items', 0);
    }

    public function test_combined_stock_conflicts_preserve_the_previous_line(): void
    {
        $id = $this->postJson('/api/cart/items', [...self::PACK, 'quantity' => 3])->assertOk()->json('data.items.0.id');
        $this->postJson('/api/cart/items', self::PACK)->assertConflict()->assertJsonPath('code', 'stock_conflict')
            ->assertJsonPath('available', 3);
        $this->patchJson("/api/cart/items/$id", ['quantity' => 4])->assertConflict();
        $this->patchJson("/api/cart/items/$id", ['quantity' => 0])->assertUnprocessable();
        $this->getJson('/api/cart')->assertJsonPath('data.items.0.quantity', 3);
        $this->patchJson("/api/cart/items/$id", ['quantity' => 2])->assertOk()->assertJsonPath('data.total', '1398.00');
        $this->deleteJson("/api/cart/items/$id")->assertOk()->assertJsonPath('data.items', [])
            ->assertJsonPath('data.total', '0.00');
        $this->deleteJson("/api/cart/items/$id")->assertNotFound();
    }

    public function test_price_and_publication_changes_are_visible_on_reload(): void
    {
        $id = $this->postJson('/api/cart/items', self::PACK)->assertOk()->json('data.items.0.id');
        DB::table('variants')->where('id', 1)->update(['price_minor' => 701]);
        $this->getJson('/api/cart')->assertJsonPath('data.items.0.price_changed', true)->assertJsonPath('data.total', '7.01');
        $this->assertDatabaseHas('cart_items', ['id' => $id, 'quoted_price_minor' => 69900]);
        $this->patchJson("/api/cart/items/$id", ['quantity' => 2])->assertOk()
            ->assertJsonPath('data.items.0.price_changed', false)->assertJsonPath('data.total', '14.02');
        DB::table('products')->where('id', 1)->update(['published' => false, 'name' => 'Draft']);
        DB::table('variants')->where('id', 1)->update(['price_minor' => 999]);
        $this->getJson('/api/cart')->assertJsonPath('data.items.0.variant.stock', 0)
            ->assertJsonMissing(['name' => 'Draft'])->assertJsonPath('data.total', '14.02')
            ->assertJsonPath('data.items.0.stock_conflict', true);
        $this->postJson('/api/cart/items', self::PACK)->assertConflict();
        $this->deleteJson("/api/cart/items/$id")->assertOk();
    }

    public function test_other_accounts_cannot_read_or_mutate_a_line(): void
    {
        $owner = User::factory()->create();
        $id = $this->actingAs($owner)->postJson('/api/cart/items', self::PACK)->assertOk()->json('data.items.0.id');
        $this->actingAs(User::factory()->create())->getJson('/api/cart?user_id='.$owner->id)
            ->assertJsonPath('data.items', []);
        $this->patchJson("/api/cart/items/$id", ['quantity' => 2])->assertNotFound();
        $this->deleteJson("/api/cart/items/$id")->assertNotFound();
        $this->actingAs($owner)->getJson('/api/cart')->assertJsonPath('data.total', '699.00');
    }

    public function test_sign_in_merges_matching_packs_once_and_allows_gradual_reductions(): void
    {
        $user = User::factory()->create(['email' => 'buyer@example.test']);
        $this->actingAs($user)->postJson('/api/cart/items', [...self::PACK, 'quantity' => 3])->assertOk();
        $this->postJson('/api/logout')->assertNoContent();
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/cart/items', [...self::PACK, 'quantity' => 2])->assertOk();
        $this->postJson('/api/cart/items', [...self::PACK, 'variant_id' => 2])->assertOk();
        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'wrong'])->assertUnauthorized();
        $this->getJson('/api/cart')->assertJsonPath('data.total', '2597.00');
        $credentials = ['email' => $user->email, 'password' => 'password'];
        $this->postJson('/api/login', $credentials)->assertOk();
        $this->postJson('/api/login', $credentials)->assertOk();
        $this->assertDatabaseCount('carts', 1);
        $id = $this->getJson('/api/cart')->assertJsonCount(2, 'data.items')
            ->assertJsonPath('data.items.0.quantity', 5)->assertJsonPath('data.items.0.stock_conflict', true)
            ->assertJsonPath('data.total', '4694.00')->json('data.items.0.id');
        $this->patchJson("/api/cart/items/$id", ['quantity' => 4])->assertOk()->assertJsonPath('data.items.0.stock_conflict', true);
        $this->patchJson("/api/cart/items/$id", ['quantity' => 3])->assertOk()->assertJsonPath('data.items.0.stock_conflict', false);
    }

    public function test_cart_routes_require_a_frontend_session(): void
    {
        $this->withHeader('Origin', 'https://other.example.test')->getJson('/api/cart')->assertForbidden();
        $this->postJson('/api/cart/items', self::PACK)->assertForbidden();
    }
}
