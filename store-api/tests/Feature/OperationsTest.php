<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\CatalogSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class OperationsTest extends TestCase
{
    use RefreshDatabase;

    private const CONTACT = ['name' => 'Customer', 'email' => 'customer@example.test', 'address' => '1 Example Road'];

    private const REASON = ['reason' => 'Test change'];

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(CatalogSeeder::class);
        $this->withHeader('Origin', 'http://localhost:3000')->withHeader('Idempotency-Key', (string) Str::uuid());
    }

    private function buyer(): User
    {
        $buyer = User::factory()->create();
        $this->actingAs($buyer)->postJson('/api/cart/items', ['product_id' => 1, 'variant_id' => 1, 'quantity' => 2])->assertOk();

        return $buyer;
    }

    public function test_customers_cannot_access_staff_actions_or_choose_a_role(): void
    {
        $this->getJson('/api/staff/orders')->assertUnauthorized();
        $this->postJson('/api/register', [...self::CONTACT, 'password' => 'secure-test', 'password_confirmation' => 'secure-test', 'role' => 'admin'])->assertCreated();
        $this->assertDatabaseHas('users', ['email' => self::CONTACT['email'], 'role' => 'customer']);
        $this->getJson('/api/staff/orders')->assertForbidden();
        $this->getJson('/api/staff/audit')->assertForbidden();
        $this->patchJson('/api/staff/products/1')->assertForbidden();
        $this->patchJson('/api/staff/variants/1/price')->assertForbidden();
        $this->postJson('/api/staff/variants/1/adjustments')->assertForbidden();
        $this->patchJson('/api/staff/orders/1/fulfillment')->assertForbidden();
        $this->postJson('/api/staff/orders/1/refund')->assertForbidden();
        $this->postJson('/api/staff/orders/1/reconcile')->assertForbidden();
        $this->assertDatabaseCount('staff_actions', 0);
    }

    public function test_catalog_and_inventory_permissions_and_audit_trail(): void
    {
        $editor = User::factory()->create();
        $this->artisan('store:role', ['email' => $editor->email, 'role' => 'catalog'])->assertSuccessful();
        $this->actingAs($editor->refresh());
        $this->patchJson('/api/staff/products/1', ['published' => false, 'expected_version' => 1, ...self::REASON])->assertOk();
        $this->getJson('/api/products/medjool-dates')->assertNotFound();
        $this->patchJson('/api/staff/variants/1/price', ['expected_version' => 1, 'price_minor' => 555, 'regular_price_minor' => 699, ...self::REASON])
            ->assertOk()->assertJsonPath('data.price', '5.55');
        $this->postJson('/api/staff/variants/1/adjustments')->assertForbidden();
        $this->actingAs(User::factory()->create(['role' => 'inventory']));
        $this->patchJson('/api/staff/products/1')->assertForbidden();
        $this->getJson('/api/staff/orders')->assertForbidden();
        $change = ['expected_stock' => 3, 'delta' => -2, ...self::REASON];
        $this->postJson('/api/staff/variants/1/adjustments', [...$change, 'delta' => -5])->assertConflict();
        $this->postJson('/api/staff/variants/1/adjustments', $change)->assertOk()->assertJsonPath('data.stock', 1);
        $this->postJson('/api/staff/variants/1/adjustments', $change)->assertConflict();
        $this->assertDatabaseCount('stock_adjustments', 1);
        $this->assertDatabaseCount('staff_actions', 3);
        $this->actingAs(User::factory()->create(['role' => 'admin']))->getJson('/api/staff/audit')
            ->assertOk()->assertJsonPath('data.0.before.stock', 3)->assertJsonPath('data.0.after.stock', 1);
    }

    public function test_quotes_use_minor_units_and_require_review_after_changes(): void
    {
        $this->buyer();
        config(['store.shipping_minor' => 100, 'store.discount_bps' => 1000, 'store.tax_bps' => 500]);
        $this->postJson('/api/orders', self::CONTACT)->assertConflict()->assertJsonPath('code', 'quote_changed');
        $quote = $this->postJson('/api/checkout/quote')->assertOk()
            ->assertJsonPath('data.subtotal', '1398.00')->assertJsonPath('data.discount', '139.80')
            ->assertJsonPath('data.tax', '62.91')->assertJsonPath('data.total', '1322.11')->json('data.quote_id');
        config(['store.shipping_minor' => 200]);
        $this->postJson('/api/orders', [...self::CONTACT, 'quote_id' => $quote])->assertConflict();
        $quote = $this->postJson('/api/checkout/quote')->json('data.quote_id');
        $this->postJson('/api/cart/items', ['product_id' => 1, 'variant_id' => 1, 'quantity' => 1])->assertOk();
        $this->postJson('/api/orders', [...self::CONTACT, 'quote_id' => $quote])->assertConflict();
        $quote = $this->postJson('/api/checkout/quote')->json('data.quote_id');
        $body = [...self::CONTACT, 'quote_id' => $quote, 'total' => '0.01'];
        $this->postJson('/api/orders', $body)->assertCreated()->assertJsonPath('data.total', '1983.67');
        $this->postJson('/api/orders', $body)->assertOk()->assertJsonPath('data.shipping', '2.00');
    }

    public function test_only_permitted_fulfillment_transitions_reach_order_history(): void
    {
        $buyer = $this->buyer();
        $id = $this->postJson('/api/orders', self::CONTACT)->assertCreated()->json('data.id');
        $this->actingAs(User::factory()->create(['role' => 'fulfillment']));
        $this->getJson('/api/staff/orders')->assertOk()->assertJsonPath('data.0.id', $id);
        $this->getJson("/api/staff/orders/$id/shipping")->assertOk()->assertJsonPath('data.address', self::CONTACT['address']);
        $this->actingAs(User::factory()->create(['role' => 'finance']));
        $this->getJson('/api/staff/orders?fulfillment_status=unfulfilled')->assertOk()->assertJsonMissingPath('data.0.address');
        $this->getJson("/api/staff/orders/$id/shipping")->assertForbidden();
        $this->actingAs(User::factory()->create(['role' => 'fulfillment']));
        $path = "/api/staff/orders/$id/fulfillment";
        $this->patchJson($path, ['status' => 'delivered', ...self::REASON])->assertConflict();
        $this->patchJson($path, ['status' => 'packed', ...self::REASON])->assertOk();
        $this->patchJson($path, ['status' => 'shipped', ...self::REASON])->assertUnprocessable();
        $this->patchJson($path, ['status' => 'shipped', 'tracking_number' => 'TR-19', ...self::REASON])->assertOk();
        $this->patchJson($path, ['status' => 'cancelled', ...self::REASON])->assertConflict();
        $this->patchJson($path, ['status' => 'delivered', ...self::REASON])->assertOk();
        $this->actingAs($buyer)->getJson("/api/orders/$id")->assertJsonPath('data.tracking_number', 'TR-19')
            ->assertJsonPath('data.status', 'completed')->assertJsonPath('data.fulfillment_status', 'delivered');
        $this->assertDatabaseCount('stock_adjustments', 0);
    }

    public function test_staff_order_filters_and_detail_keep_customer_contact_private(): void
    {
        $this->getJson('/api/staff/orders/1')->assertUnauthorized();
        $this->buyer();
        $id = $this->postJson('/api/orders', self::CONTACT)->assertCreated()->json('data.id');
        $path = "/api/staff/orders/$id";
        $this->getJson($path)->assertForbidden();
        $this->actingAs(User::factory()->create(['role' => 'finance']));
        $this->getJson($path)->assertOk()->assertHeader('Cache-Control', 'no-store, private')
            ->assertJsonPath('data.items.0.quantity', 2)->assertJsonMissingPath('data.address')
            ->assertJsonMissingPath('data.name')->assertJsonMissingPath('data.email');
        $this->getJson('/api/staff/orders/999999')->assertNotFound();
        $this->getJson("/api/staff/orders?id=$id&status=confirmed&payment_method=test&payment_status=unpaid&fulfillment_status=unfulfilled")
            ->assertOk()->assertJsonPath('meta.total', 1)->assertJsonMissingPath('data.0.email');
        foreach (['id=999999', 'status=cancelled', 'payment_method=bkash', 'payment_status=paid', 'fulfillment_status=packed'] as $filter) {
            $this->getJson("/api/staff/orders?$filter")->assertOk()->assertJsonCount(0, 'data');
        }
        $this->getJson('/api/staff/orders?id=-1&status=unknown')->assertUnprocessable()->assertJsonValidationErrors(['id', 'status']);
        $this->patchJson("$path/fulfillment", ['status' => 'packed', ...self::REASON])->assertForbidden();
        $this->actingAs(User::factory()->create(['role' => 'fulfillment']));
        $this->patchJson("$path/fulfillment", ['status' => 'cancelled', 'expected_payment_status' => 'paid', ...self::REASON])->assertConflict();
        $this->patchJson("$path/fulfillment", ['status' => 'packed', ...self::REASON])->assertOk();
        $this->patchJson("$path/fulfillment", ['status' => 'cancelled', 'expected_fulfillment_status' => 'unfulfilled', ...self::REASON])->assertConflict();
        $this->assertDatabaseCount('stock_adjustments', 0);
    }

    public function test_cancellation_reverses_each_sale_once(): void
    {
        $this->buyer();
        $this->postJson('/api/cart/items', ['product_id' => 1, 'variant_id' => 2, 'quantity' => 2])->assertOk();
        $id = $this->postJson('/api/orders', self::CONTACT)->json('data.id');
        $this->actingAs(User::factory()->create(['role' => 'fulfillment']));
        foreach ([1, 2] as $attempt) {
            $this->patchJson("/api/staff/orders/$id/fulfillment", ['status' => 'cancelled', ...self::REASON])
                ->assertOk()->assertJsonPath('data.payment_status', 'void');
        }
        $this->assertDatabaseHas('variants', ['id' => 1, 'stock' => 3]);
        $this->assertDatabaseHas('variants', ['id' => 2, 'stock' => 7]);
        $this->assertDatabaseCount('stock_adjustments', 2);
        $this->assertDatabaseCount('staff_actions', 1);
    }
}
