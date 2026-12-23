<?php

namespace Tests\Feature;

use App\Models\StaffAction;
use App\Models\User;
use App\Models\Variant;
use Database\Seeders\CatalogSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withHeader('Origin', 'http://localhost:3001');
    }

    public function test_scope_and_counts_match_filtered_totals_across_pages(): void
    {
        $this->getJson('/api/staff/overview')->assertUnauthorized();
        $buyer = User::factory()->create();
        $this->actingAs($buyer)->getJson('/api/staff/overview')->assertForbidden();
        $this->seed(CatalogSeeder::class);
        DB::table('products')->where('id', 1)->update(['published' => false]);
        foreach (['unfulfilled', 'packed', 'pending', 'executing', 'refunding', 'creating', 'refund_due', 'paid'] as $state) {
            $packing = in_array($state, ['unfulfilled', 'packed']);
            for ($i = 0; $i < ($state === 'pending' ? 22 : 1); $i++) {
                $buyer->orders()->create([
                    'name' => 'Private buyer', 'address' => 'Private street', 'email' => 'private@example.test',
                    'status' => $packing ? 'confirmed' : 'pending_payment', 'currency' => 'BDT', 'subtotal_minor' => 500, 'total_minor' => 500,
                    'payment_method' => 'bkash', 'payment_status' => $packing ? 'paid' : $state,
                ])->forceFill(['fulfillment_status' => $packing ? $state : 'unfulfilled'])->save();
            }
        }
        $paths = [
            'hidden_products' => 'products?visibility=hidden',
            'out_of_stock' => 'variants?stock=out',
            'awaiting_packing' => 'orders?status=confirmed&fulfillment_status=unfulfilled',
            'awaiting_shipment' => 'orders?status=confirmed&fulfillment_status=packed',
            'unresolved_payments' => 'payments?payment_status=unresolved',
            'refunds_due' => 'payments?payment_status=refund_due',
        ];
        $this->actingAs(User::factory()->create(['role' => 'admin']));
        $result = $this->getJson('/api/staff/overview')->assertOk()->assertHeader('Cache-Control', 'no-store, private')
            ->assertJsonPath('data.counts.unresolved_payments', 25)->assertJsonPath('data.recent', []);
        foreach ($paths as $key => $path) {
            $this->assertSame($this->getJson('/api/staff/'.$path)->assertOk()->json('meta.total'), $result->json('data.counts.'.$key));
        }
        foreach (['catalog' => ['hidden_products'], 'inventory' => ['out_of_stock'],
            'fulfillment' => ['awaiting_packing', 'awaiting_shipment'], 'finance' => ['unresolved_payments', 'refunds_due']] as $role => $keys) {
            $this->actingAs(User::factory()->create(['role' => $role]));
            $response = $this->getJson('/api/staff/overview')->assertOk()->assertJsonMissingPath('data.recent');
            $this->assertSame($keys, array_keys($response->json('data.counts')));
            $this->getJson('/api/staff/audit')->assertForbidden();
        }
    }

    public function test_audit_filters_dhaka_day_pagination_and_redaction(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $this->actingAs($admin);
        foreach (['2026-01-01 17:59:59', '2026-01-01 18:00:00', '2026-01-02 17:59:59', '2026-01-02 18:00:00'] as $time) {
            StaffAction::record($admin, 'pricing', (new Variant)->forceFill(['id' => 9]), 'Test price',
                ['price_minor' => 100, 'email' => 'private@example.test'], ['price_minor' => 101, 'transaction_id' => 'secret'])
                ->forceFill(['created_at' => $time])->save();
        }
        $url = '/api/staff/audit';
        $this->getJson($url."?user_id=$admin->id&subject_type=Variant&subject_id=9&action=pricing&from=2026-01-02&to=2026-01-02")
            ->assertOk()->assertHeader('Cache-Control', 'no-store, private')->assertJsonPath('total', 2)
            ->assertJsonPath('data.0.after.price_minor', 101)->assertJsonMissingPath('data.0.after.transaction_id')
            ->assertJsonMissingPath('data.0.before.email');
        foreach (['subject_id=8', 'subject_type=Order', 'action=catalog', 'user_id=99999'] as $filter) {
            $this->getJson($url.'?'.$filter)->assertJsonPath('total', 0);
        }
        $this->getJson($url.'?from=2026-01-03&to=2026-01-02&page=0')->assertUnprocessable()->assertJsonValidationErrors(['to', 'page']);
        $this->getJson('/api/staff/overview')->assertJsonCount(4, 'data.recent')->assertJsonMissingPath('data.recent.0.reason');
        $this->getJson($url.'?page=2')->assertJsonCount(0, 'data')->assertJsonPath('current_page', 2);
    }

    public function test_read_only_rollout_and_rollback_are_enforced_even_for_admins(): void
    {
        Log::spy();
        $this->actingAs(User::factory()->create(['role' => 'admin']));
        config(['store.staff_writes' => []]);
        $this->getJson('/api/staff/me')->assertJsonPath('data.write_abilities', []);
        $this->getJson('/api/staff/products')->assertOk();
        $this->patchJson('/api/staff/products/1')->assertForbidden();
        $this->patchJson('/api/staff/variants/1/price')->assertForbidden();
        $this->postJson('/api/staff/variants/1/adjustments')->assertForbidden();
        $this->patchJson('/api/staff/orders/1/fulfillment')->assertForbidden();
        $this->postJson('/api/staff/orders/1/refund')->assertForbidden();
        $this->postJson('/api/staff/orders/1/reconcile')->assertForbidden();
        Log::shouldHaveReceived('warning')->with('staff.request_failed', [
            'route' => 'api/staff/orders/{id}/refund', 'method' => 'POST', 'status' => 403,
        ])->once();
        config(['store.staff_writes' => ['catalog']]);
        $this->getJson('/api/staff/me')->assertJsonPath('data.write_abilities', ['catalog']);
        $this->patchJson('/api/staff/products/1')->assertUnprocessable();
        config(['store.staff_writes' => []]);
        $this->patchJson('/api/staff/products/1')->assertForbidden();
    }

    public function test_https_cookie_flags_and_exact_origin(): void
    {
        config(['session.secure' => true]);
        $response = $this->get('https://localhost:8000/sanctum/csrf-cookie')->assertNoContent()
            ->assertHeader('Access-Control-Allow-Origin', 'http://localhost:3001')
            ->assertHeader('Access-Control-Allow-Credentials', 'true');
        $cookies = collect($response->headers->getCookies())->keyBy(fn ($cookie) => $cookie->getName());
        $session = $cookies[config('session.cookie')];
        $this->assertTrue($session->isSecure() && $session->isHttpOnly());
        $this->assertTrue($cookies['XSRF-TOKEN']->isSecure());
        $this->assertFalse($cookies['XSRF-TOKEN']->isHttpOnly());
        $this->withHeader('Origin', 'https://untrusted.example')->get('/sanctum/csrf-cookie')
            ->assertHeaderMissing('Access-Control-Allow-Origin');
    }
}
