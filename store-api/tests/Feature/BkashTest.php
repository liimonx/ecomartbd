<?php

namespace Tests\Feature;

use App\Models\BkashPayment;
use App\Models\User;
use Database\Seeders\CatalogSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Tests\TestCase;

class BkashTest extends TestCase
{
    use RefreshDatabase;

    private const URL = 'https://sandbox.payment.bkash.com/checkout';

    private User $buyer;

    private string $scenario = 'completed';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(CatalogSeeder::class);
        Http::preventStrayRequests();
        config([
            'store.currency' => 'BDT', 'app.url' => 'https://api.example.test',
            'store.bkash' => ['enabled' => true, 'username' => 'user', 'password' => 'test', 'app_key' => 'key', 'app_secret' => 'secret'],
        ]);
        Http::fake(['https://tokenized.sandbox.bka.sh/*' => function (Request $request) {
            $path = basename($request->url());
            if ($path === 'grant') {
                return Http::response(['id_token' => 'sandbox-token']);
            }
            $this->assertTrue($request->hasHeader('Authorization', 'sandbox-token'));
            $this->assertTrue($request->hasHeader('X-App-Key', 'key'));
            $payment = BkashPayment::sole();
            if ($path === 'create') {
                $this->assertSame('699.00', $request['amount']);
                $this->assertSame('BDT', $request['currency']);
                $this->assertSame($payment->reference, $request['merchantInvoiceNumber']);
                $this->assertSame('https://api.example.test/api/payments/bkash/'.$payment->reference, $request['callbackURL']);

                return Http::response(['paymentID' => 'P1', 'bkashURL' => $this->scenario === 'bad_url' ? 'https://sandbox.payment.bkash.com.invalid' : self::URL]);
            }
            $this->assertSame('P1', $request['paymentID']);
            if ($path === 'refund') {
                $this->assertSame('TR1', $request['trxID']);
                if ($this->scenario === 'refund_timeout' && isset($request['amount'])) {
                    return Http::response([], 504);
                }

                return Http::response(['originalTrxID' => 'TR1', 'refundTrxID' => 'RF1', 'amount' => '699.00',
                    'currency' => 'BDT', 'transactionStatus' => 'Completed']);
            }
            $this->assertContains($path, ['execute', 'status']);
            if ($path === 'execute' && $this->scenario === 'timeout') {
                return Http::response([], 504);
            }

            return Http::response([
                'transactionStatus' => 'Completed', 'statusCode' => '0000', 'paymentID' => 'P1',
                'amount' => $this->scenario === 'wrong_amount' ? '0.01' : '699.00', 'currency' => 'BDT',
                'merchantInvoiceNumber' => $payment->reference, 'trxID' => 'TR1',
            ]);
        }]);
        $this->buyer = User::factory()->create();
        $this->actingAs($this->buyer)->withHeader('Origin', 'http://localhost:3000')
            ->withHeader('Idempotency-Key', (string) Str::uuid());
        $this->postJson('/api/cart/items', ['product_id' => 1, 'variant_id' => 1, 'quantity' => 1])->assertOk();
    }

    private function start(): BkashPayment
    {
        $quote = $this->postJson('/api/checkout/quote')->assertOk()->json('data.quote_id');
        $id = $this->postJson('/api/orders', ['name' => 'Buyer', 'address' => 'Example', 'email' => 'buyer@example.test', 'quote_id' => $quote])
            ->assertCreated()->assertJsonPath('data.status', 'pending_payment')->json('data.id');
        $this->actingAs(User::factory()->create())->postJson("/api/orders/$id/bkash")->assertNotFound();
        $this->actingAs($this->buyer);
        $this->postJson("/api/orders/$id/bkash")->assertOk()->assertJsonPath('data.checkout_url', self::URL);
        $this->postJson("/api/orders/$id/bkash")->assertOk()->assertJsonPath('data.checkout_url', self::URL);

        return BkashPayment::sole();
    }

    public function test_finance_queue_filters_and_private_actions(): void
    {
        $payment = $this->start();
        $id = $payment->order_id;
        $url = "/api/staff/payments/$id";
        $this->getJson('/api/staff/payments')->assertForbidden();
        $this->actingAs(User::factory()->create(['role' => 'fulfillment']));
        $this->getJson($url)->assertForbidden();
        $this->postJson("/api/staff/orders/$id/reconcile")->assertForbidden();
        $this->actingAs(User::factory()->create(['role' => 'finance']));
        $this->getJson('/api/staff/payments')->assertOk()->assertHeader('Cache-Control', 'no-store, private')
            ->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.payment_status', 'pending')
            ->assertJsonMissingPath('data.0.email')->assertJsonMissingPath('data.0.checkout_url');
        $this->getJson('/api/staff/payments?payment_status=bad&page=0')->assertUnprocessable();
        $this->getJson('/api/staff/payments?payment_method=test')->assertJsonCount(0, 'data');
        $this->getJson($url)->assertOk()->assertHeader('Cache-Control', 'no-store, private')
            ->assertJsonPath('data.action', 'reconcile')->assertJsonPath('data.total', '699.00')
            ->assertJsonMissingPath('data.payment_id')->assertJsonMissingPath('data.transaction_id')
            ->assertJsonMissingPath('data.reference')->assertJsonMissingPath('data.address');
        config(['store.bkash.enabled' => false]);
        $this->getJson($url)->assertJsonPath('data.action', 'unavailable');
        config(['store.bkash.enabled' => true]);
        $this->postJson("/api/staff/orders/$id/reconcile")->assertOk()->assertJsonPath('data.payment_status', 'paid');
        $this->getJson('/api/staff/payments')->assertJsonCount(0, 'data');
        $this->getJson("/api/staff/payments?id=$id&payment_status=all")->assertJsonCount(1, 'data');
        $this->getJson($url)->assertJsonPath('data.action', null);
        $this->postJson("/api/staff/orders/$id/refund", ['reason' => 'Too early'])->assertConflict();
        $this->assertDatabaseHas('staff_actions', ['action' => 'payment_reconciled', 'subject_id' => $id]);
        Http::assertSentCount(4);
    }

    public function test_pending_without_checkout_has_no_finance_action(): void
    {
        $quote = $this->postJson('/api/checkout/quote')->json('data.quote_id');
        $id = $this->postJson('/api/orders', ['name' => 'Buyer', 'address' => 'Example', 'email' => 'buyer@example.test', 'quote_id' => $quote])
            ->assertCreated()->json('data.id');
        $this->actingAs(User::factory()->create(['role' => 'finance']));
        $this->getJson("/api/staff/payments/$id")->assertOk()->assertJsonPath('data.action', null);
        $this->postJson("/api/staff/orders/$id/reconcile")->assertNotFound();
        Http::assertNothingSent();
    }

    public function test_invalid_checkout_host_is_rejected_without_clearing_the_order(): void
    {
        $this->scenario = 'bad_url';
        $quote = $this->postJson('/api/checkout/quote')->json('data.quote_id');
        $id = $this->postJson('/api/orders', ['name' => 'Buyer', 'address' => 'Example', 'email' => 'buyer@example.test', 'quote_id' => $quote])
            ->assertCreated()->json('data.id');
        $this->postJson("/api/orders/$id/bkash")->assertStatus(502);
        $this->assertDatabaseHas('orders', ['id' => $id, 'payment_status' => 'pending']);
        $this->assertDatabaseHas('bkash_payments', ['order_id' => $id, 'payment_id' => null]);
    }

    public function test_normal_execution_and_refund_are_replay_safe(): void
    {
        $payment = $this->start();
        $id = $payment->order_id;
        $url = "/api/payments/bkash/$payment->reference?paymentID=P1&status=success";
        $this->getJson($url)->assertRedirect();
        $this->getJson($url)->assertRedirect();
        $this->getJson("/api/orders/$id")->assertOk()->assertJsonPath('data.payment_status', 'paid');
        $this->actingAs(User::factory()->create(['role' => 'admin']))
            ->patchJson("/api/staff/orders/$id/fulfillment", ['status' => 'cancelled', 'reason' => 'Customer request'])->assertOk();
        foreach ([1, 2] as $attempt) {
            $this->postJson("/api/staff/orders/$id/refund", ['reason' => 'Customer request'])
                ->assertOk()->assertJsonPath('data.payment_status', 'refunded');
        }
        Http::assertSentCount(6);
        $this->assertDatabaseCount('stock_adjustments', 1);
        $this->assertDatabaseCount('staff_actions', 3);
    }

    public function test_gateway_cannot_use_usd_or_missing_credentials(): void
    {
        config(['store.currency' => 'USD']);
        $this->postJson('/api/checkout/quote')->assertStatus(503);
        config(['store.currency' => 'BDT', 'store.bkash.app_key' => null]);
        $this->postJson('/api/checkout/quote')->assertStatus(503);
        Http::assertNothingSent();
    }

    public function test_callback_requires_verified_payment_and_refund_is_applied_once(): void
    {
        $payment = $this->start();
        $id = $payment->order_id;
        $url = "/api/payments/bkash/$payment->reference";
        $this->getJson($url.'?paymentID=wrong&status=success')->assertNotFound();
        $this->getJson($url.'?paymentID=P1&status=cancel')->assertRedirect();
        $this->getJson("/api/orders/$id")->assertJsonPath('data.payment_status', 'pending');
        $staff = User::factory()->create(['role' => 'fulfillment']);
        $this->actingAs($staff)->patchJson("/api/staff/orders/$id/fulfillment", ['status' => 'packed', 'reason' => 'Test'])->assertConflict();
        $this->scenario = 'timeout';
        $this->app['auth']->forgetGuards();
        $this->getJson($url.'?paymentID=P1&status=success')->assertRedirect();
        $this->getJson($url.'?paymentID=P1&status=success')->assertRedirect();
        $this->actingAs($this->buyer, 'web')->getJson("/api/orders/$id")->assertOk()->assertJsonPath('data.payment_status', 'paid');
        $this->actingAs($staff)->patchJson("/api/staff/orders/$id/fulfillment", ['status' => 'cancelled', 'reason' => 'Cancelled'])
            ->assertOk()->assertJsonPath('data.payment_status', 'refund_due');
        $this->postJson("/api/staff/orders/$id/refund", ['reason' => 'Test'])->assertForbidden();
        $this->actingAs(User::factory()->create(['role' => 'finance']));
        $this->getJson("/api/staff/payments/$id")->assertJsonPath('data.action', 'refund');
        $this->scenario = 'refund_timeout';
        $this->postJson("/api/staff/orders/$id/refund", ['reason' => 'Test'])->assertStatus(502);
        $this->getJson("/api/staff/payments/$id")->assertJsonPath('data.action', 'reconcile');
        $this->postJson("/api/staff/orders/$id/refund", ['reason' => 'Test'])->assertConflict();
        $this->postJson("/api/staff/orders/$id/reconcile")->assertOk()->assertJsonPath('data.payment_status', 'refunded');
        $this->postJson("/api/staff/orders/$id/refund", ['reason' => 'Test'])->assertOk();
        $this->getJson($url.'?paymentID=P1&status=success')->assertRedirect();
        $this->getJson("/api/staff/payments/$id")->assertJsonPath('data.action', null);
        $this->assertDatabaseHas('bkash_payments', ['transaction_id' => 'TR1', 'refund_id' => 'RF1']);
        $this->assertDatabaseCount('stock_adjustments', 1);
        $this->assertDatabaseHas('variants', ['id' => 1, 'stock' => 3]);
        $this->assertDatabaseHas('orders', ['id' => $id, 'payment_status' => 'refunded']);
        $this->assertDatabaseHas('staff_actions', ['action' => 'refund_confirmed', 'subject_id' => $id, 'reason' => 'Refund confirmed by status check']);
        Http::assertSentCount(10);
    }

    public function test_mismatched_amount_cannot_confirm_or_release_stock(): void
    {
        $payment = $this->start();
        $id = $payment->order_id;
        $this->scenario = 'wrong_amount';
        $this->getJson("/api/payments/bkash/$payment->reference?paymentID=P1&status=success")->assertStatus(502);
        $this->assertDatabaseHas('orders', ['id' => $id, 'status' => 'pending_payment', 'payment_status' => 'executing']);
        $this->actingAs(User::factory()->create(['role' => 'fulfillment']))
            ->patchJson("/api/staff/orders/$id/fulfillment", ['status' => 'cancelled', 'reason' => 'Test'])->assertConflict();
        $this->assertDatabaseCount('stock_adjustments', 0);
        $this->scenario = 'completed';
        $this->actingAs(User::factory()->create(['role' => 'finance']))->postJson("/api/staff/orders/$id/reconcile")
            ->assertOk()->assertJsonPath('data.payment_status', 'paid');
    }
}
