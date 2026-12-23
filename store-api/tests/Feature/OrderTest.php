<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\CatalogSeeder;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class OrderTest extends TestCase
{
    use RefreshDatabase;

    private const CONTACT = ['name' => 'Buyer', 'email' => 'buyer@example.test', 'address' => '1 Example Road'];

    private const PACK = ['product_id' => 1, 'variant_id' => 1, 'quantity' => 2];

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(CatalogSeeder::class);
        $this->withHeader('Origin', 'http://localhost:3000');
    }

    private function buyer(): User
    {
        $buyer = User::factory()->create();
        $this->actingAs($buyer)->withHeader('Idempotency-Key', (string) Str::uuid());
        $this->postJson('/api/cart/items', self::PACK)->assertOk();

        return $buyer;
    }

    public function test_only_signed_in_customers_can_access_orders(): void
    {
        $this->getJson('/api/orders')->assertUnauthorized();
        $this->getJson('/api/orders/1')->assertUnauthorized();
        $this->postJson('/api/orders', self::CONTACT)->assertUnauthorized();
    }

    public function test_recovery_reads_only_the_owners_completed_order_by_header(): void
    {
        $path = '/api/orders/recovery';
        $key = (string) Str::uuid();
        $this->getJson($path)->assertUnauthorized();
        $this->buyer();
        $this->withoutHeader('Idempotency-Key')->getJson($path.'?key='.$key)->assertUnprocessable();
        $this->withHeader('Idempotency-Key', 'invalid')->getJson($path)->assertUnprocessable();
        $this->withHeader('Idempotency-Key', $key)->getJson($path)->assertNotFound()
            ->assertHeader('Cache-Control', 'no-store, private');
        $this->assertDatabaseCount('checkout_requests', 0);

        $quote = $this->postJson('/api/checkout/quote')->assertOk()->json('data.quote_id');
        $body = [...self::CONTACT, 'quote_id' => $quote];
        $receipt = $this->postJson('/api/orders', $body)->assertCreated()->json();
        $this->getJson($path)->assertOk()->assertHeader('Cache-Control', 'no-store, private')
            ->assertExactJson($receipt);
        $this->postJson('/api/orders', $body)->assertOk()->assertExactJson($receipt);
        $this->actingAs(User::factory()->create())->getJson($path)->assertNotFound();
        $this->getJson('/api/orders/'.$receipt['data']['id'])->assertNotFound();
        $this->assertDatabaseCount('orders', 1);
        $this->assertDatabaseCount('inventory_movements', 1);
        $this->assertDatabaseHas('variants', ['id' => 1, 'stock' => 1]);
    }

    public function test_invalid_checkout_does_not_claim_a_key(): void
    {
        $this->buyer();
        $this->withoutHeader('Idempotency-Key')->postJson('/api/orders', ['idempotency_key' => (string) Str::uuid()])
            ->assertUnprocessable()->assertJsonValidationErrors(['idempotency_key', 'name', 'email', 'address']);
        $this->withHeader('Idempotency-Key', 'bad')->postJson('/api/orders', self::CONTACT)->assertUnprocessable();
        $this->withHeader('Idempotency-Key', (string) Str::uuid())
            ->postJson('/api/orders', [...self::CONTACT, 'email' => 'invalid'])->assertUnprocessable();
        $this->assertDatabaseCount('checkout_requests', 0);
        $this->postJson('/api/orders', self::CONTACT)->assertCreated();
    }

    public function test_order_uses_the_session_cart_and_snapshots_the_original_receipt(): void
    {
        $buyer = $this->buyer();
        $this->postJson('/api/cart/items', [...self::PACK, 'variant_id' => 2, 'quantity' => 1])->assertOk();
        $receipt = $this->postJson('/api/orders', [
            ...self::CONTACT, 'total' => '0.01', 'items' => [], 'user_id' => 999, 'status' => 'paid',
        ])->assertCreated()->assertHeader('Cache-Control', 'no-store, private')
            ->assertJsonPath('data.status', 'confirmed')->assertJsonPath('data.currency', 'BDT')
            ->assertJsonPath('data.total', '2597.00')->assertJsonPath('data.items.0.price', '699.00')
            ->assertJsonPath('data.items.1.variant.regularPrice', '1399.00')
            ->assertJsonPath('data.items.0.product.images.0', '/food/medjool-dates.webp')
            ->assertJsonPath('data.items.1.product.variants.0.stock', 3)
            ->assertJsonMissingPath('data.address')->json('data');

        $this->assertDatabaseHas('orders', [...self::CONTACT, 'user_id' => $buyer->id, 'total_minor' => 259700]);
        $this->assertDatabaseHas('variants', ['id' => 1, 'stock' => 1]);
        $this->assertDatabaseHas('variants', ['id' => 2, 'stock' => 6]);
        $this->assertDatabaseCount('inventory_movements', 2);
        $this->assertDatabaseHas('inventory_movements', ['variant_id' => 1, 'quantity_delta' => -2, 'stock_after' => 1]);
        $this->getJson('/api/cart')->assertJsonPath('data.items', []);

        DB::table('products')->where('id', 1)->update(['name' => 'Edited', 'published' => false]);
        DB::table('variants')->where('id', 1)->update(['price_minor' => 500]);
        DB::table('product_images')->where('product_id', 1)->delete();
        $this->getJson('/api/orders/'.$receipt['id'])->assertOk()->assertExactJson(['data' => $receipt]);
        $this->getJson('/api/orders')->assertOk()->assertJsonPath('data.0', $receipt);
    }

    public function test_replay_does_not_consume_a_new_cart_or_duplicate_inventory_changes(): void
    {
        $this->buyer();
        $receipt = $this->postJson('/api/orders', self::CONTACT)->assertCreated()->json();
        $this->postJson('/api/orders', array_reverse(self::CONTACT))->assertOk()->assertExactJson($receipt);
        $this->postJson('/api/cart/items', [...self::PACK, 'quantity' => 1])->assertOk();
        $this->postJson('/api/orders', self::CONTACT)->assertOk()->assertExactJson($receipt);
        $this->postJson('/api/orders', [...self::CONTACT, 'address' => 'Different'])->assertConflict()
            ->assertJsonPath('code', 'idempotency_conflict');
        $this->assertDatabaseCount('orders', 1);
        $this->assertDatabaseCount('checkout_requests', 1);
        $this->assertDatabaseCount('inventory_movements', 1);
        $this->getJson('/api/cart')->assertJsonPath('data.total', '699.00');
    }

    public function test_stock_publication_and_price_conflicts_leave_the_cart_and_key_reusable(): void
    {
        $this->buyer();
        DB::table('variants')->where('id', 1)->update(['stock' => 1]);
        $this->postJson('/api/orders', self::CONTACT)->assertConflict()->assertJsonPath('available', 1);
        DB::table('variants')->where('id', 1)->update(['stock' => 3, 'price_minor' => 800]);
        DB::table('products')->where('id', 1)->update(['published' => false]);
        $this->postJson('/api/orders', self::CONTACT)->assertConflict()->assertJsonPath('available', 0);
        DB::table('products')->where('id', 1)->update(['published' => true]);
        $this->postJson('/api/orders', self::CONTACT)->assertConflict()->assertJsonPath('code', 'price_conflict');
        $this->assertDatabaseCount('orders', 0);
        $this->assertDatabaseCount('checkout_requests', 0);
        $this->assertDatabaseCount('inventory_movements', 0);
        $line = $this->getJson('/api/cart')->assertJsonPath('data.total', '16.00')->json('data.items.0.id');
        $this->patchJson("/api/cart/items/$line", ['quantity' => 2])->assertOk();
        $this->postJson('/api/orders', self::CONTACT)->assertCreated()->assertJsonPath('data.total', '16.00');
    }

    public function test_database_failure_after_stock_write_rolls_back_the_whole_purchase(): void
    {
        $this->buyer();
        DB::statement('ALTER TABLE inventory_movements ADD CONSTRAINT fail_test CHECK (stock_after < 0)');
        $this->postJson('/api/orders', self::CONTACT)->assertServerError();
        $this->assertDatabaseCount('orders', 0);
        $this->assertDatabaseCount('order_items', 0);
        $this->assertDatabaseCount('checkout_requests', 0);
        $this->assertDatabaseHas('variants', ['id' => 1, 'stock' => 3]);
        $this->getJson('/api/cart')->assertJsonPath('data.total', '1398.00');
        DB::statement('ALTER TABLE inventory_movements DROP CONSTRAINT fail_test');
        $this->postJson('/api/orders', self::CONTACT)->assertCreated();
    }

    public function test_history_and_keys_are_scoped_to_the_customer(): void
    {
        $buyer = $this->buyer();
        $first = $this->postJson('/api/orders', self::CONTACT)->assertCreated()->json('data.id');
        $this->actingAs(User::factory()->create());
        $this->getJson("/api/orders/$first")->assertNotFound();
        $this->getJson('/api/orders?user_id='.$buyer->id)->assertJsonPath('meta.total', 0);
        $this->postJson('/api/orders', self::CONTACT)->assertConflict()->assertJsonPath('code', 'empty_cart');
        $this->postJson('/api/cart/items', [...self::PACK, 'variant_id' => 2])->assertOk();
        $this->postJson('/api/orders', self::CONTACT)->assertCreated();
        $this->actingAs($buyer)->withHeader('Idempotency-Key', (string) Str::uuid());
        $this->postJson('/api/cart/items', [...self::PACK, 'quantity' => 1])->assertOk();
        $last = $this->postJson('/api/orders', self::CONTACT)->assertCreated()->json('data.id');
        $this->getJson('/api/orders?per_page=1')->assertHeader('Cache-Control', 'no-store, private')
            ->assertJsonPath('meta.total', 2)->assertJsonPath('data.0.id', $last);
        $this->getJson('/api/orders?per_page=1&page=2')->assertJsonPath('data.0.id', $first);
        $this->getJson('/api/orders?per_page=100')->assertUnprocessable();
    }

    public function test_historical_lines_cannot_be_edited(): void
    {
        $this->buyer();
        $this->postJson('/api/orders', self::CONTACT)->assertCreated();
        $this->expectException(QueryException::class);
        DB::table('order_items')->update(['quantity' => 999]);
    }
}
