<?php

namespace App\Services;

use App\Http\Resources\ProductResource;
use App\Http\Resources\VariantResource;
use App\Models\Order;
use App\Models\User;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Support\Facades\DB;

class PlaceOrder
{
    public function __construct(private readonly CheckoutQuote $quotes) {}

    public function handle(User $customer, string $key, array $contact, ?string $quoteId = null): Order
    {
        return DB::transaction(function () use ($customer, $key, $contact, $quoteId) {
            // PostgreSQL waits on a concurrent insertion of the same customer/key.
            // A rollback releases the claim so the corrected request can proceed.
            $identity = ['user_id' => $customer->id, 'idempotency_key' => $key];
            DB::table('checkout_requests')->insertOrIgnore($identity);
            $attempt = DB::table('checkout_requests')->where($identity)->lockForUpdate()->first();

            if ($attempt->order_id !== null) {
                $order = $customer->orders()->with('items')->findOrFail($attempt->order_id);
                if ($order->only(['name', 'email', 'address']) !== $contact || $order->quote_id !== $quoteId) {
                    $this->conflict('idempotency_conflict', 'This key was already used with different checkout details.');
                }

                return $order;
            }

            [$cart, $quote, $lines, $packs, $products] = $this->quotes->calculate($customer, false, $quoteId);
            unset($quote['contents']);
            $online = $quote['payment_method'] === 'bkash';
            $order = $customer->orders()->create([
                ...$contact, ...$quote, 'quote_id' => $quoteId,
                'status' => $online ? 'pending_payment' : 'confirmed',
                'payment_status' => $online ? 'pending' : 'unpaid',
            ]);

            foreach ($lines as $line) {
                $pack = $packs->get($line->variant_id);
                $item = $order->items()->create([
                    'sku' => $pack->sku,
                    'product_snapshot' => (new ProductResource($products->get($pack->product_id)))->resolve(),
                    'variant_snapshot' => (new VariantResource($pack))->resolve(),
                    'quantity' => $line->quantity,
                    'unit_price_minor' => $pack->price_minor,
                ]);

                $pack->decrement('stock', $line->quantity);
                DB::table('inventory_movements')->insert([
                    'variant_id' => $pack->id,
                    'order_item_id' => $item->id,
                    'quantity_delta' => -$line->quantity,
                    'stock_after' => $pack->stock,
                ]);
            }

            $cart->items()->delete();
            $cart->quote = null;
            $cart->quote_id = null;
            $cart->save();
            DB::table('checkout_requests')->where('id', $attempt->id)->update(['order_id' => $order->id]);

            // Read back the stored timestamp and JSON so retries return the same receipt.
            return $order->refresh()->load('items');
        }, 3);
    }

    private function conflict(string $code, string $message, array $details = []): never
    {
        throw new HttpResponseException(response()->json(['message' => $message, 'code' => $code, ...$details], 409));
    }
}
