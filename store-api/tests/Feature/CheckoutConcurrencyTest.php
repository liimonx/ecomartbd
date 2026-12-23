<?php

namespace Tests\Feature;

use App\Models\Cart;
use App\Models\User;
use App\Services\PlaceOrder;
use Database\Seeders\CatalogSeeder;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Support\Facades\Concurrency;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class CheckoutConcurrencyTest extends TestCase
{
    // Child processes need committed fixtures, outside RefreshDatabase's transaction.
    use DatabaseMigrations;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(CatalogSeeder::class);
        DB::table('variants')->where('id', 1)->update(['stock' => 1]);
    }

    private function buyer(): int
    {
        $id = User::factory()->create()->id;
        Cart::create(['user_id' => $id])->items()->create([
            'variant_id' => 1, 'quantity' => 1, 'quoted_price_minor' => 69900,
        ]);

        return $id;
    }

    private function race(int $first, int $second): array
    {
        $key = (string) Str::uuid();
        $workers = [];
        foreach ([$first, $second] as $id) {
            $workers[] = static function () use ($id, $key) {
                // Do not inherit the development database from a local .env.
                config(['database.connections.pgsql.database' => 'ecomart_test', 'database.connections.pgsql.url' => null]);
                DB::purge('pgsql');
                DB::setDefaultConnection('pgsql');
                $buyer = User::findOrFail($id);
                try {
                    $order = app(PlaceOrder::class)->handle($buyer, $key, [
                        'name' => 'Customer', 'email' => $buyer->email, 'address' => '1 Example Road',
                    ]);

                    return $order->wasRecentlyCreated ? 201 : 200;
                } catch (HttpResponseException $exception) {
                    return $exception->getResponse()->getStatusCode();
                }
            };
        }

        $statuses = Concurrency::driver('process')->run($workers);
        sort($statuses);
        $this->assertDatabaseCount('orders', 1);
        $this->assertDatabaseCount('order_items', 1);
        $this->assertDatabaseCount('inventory_movements', 1);
        $this->assertDatabaseCount('checkout_requests', 1);
        $this->assertDatabaseHas('variants', ['id' => 1, 'stock' => 0]);

        return $statuses;
    }

    public function test_two_customers_cannot_buy_the_same_last_pack(): void
    {
        $this->assertSame([201, 409], $this->race($this->buyer(), $this->buyer()));
        $this->assertDatabaseCount('cart_items', 1);
    }

    public function test_concurrent_identical_submissions_commit_once(): void
    {
        $buyer = $this->buyer();
        $this->assertSame([200, 201], $this->race($buyer, $buyer));
        $this->assertDatabaseCount('cart_items', 0);
    }
}
