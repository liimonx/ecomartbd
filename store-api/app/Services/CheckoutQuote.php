<?php

namespace App\Services;

use App\Models\Cart;
use App\Models\Product;
use App\Models\User;
use App\Models\Variant;
use App\Support\Money;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class CheckoutQuote
{
    public function issue(User $customer): array
    {
        return DB::transaction(function () use ($customer) {
            [$cart, $quote] = $this->calculate($customer, true);
            $cart->quote_id = (string) Str::uuid();
            $cart->quote = $quote;
            $cart->save();

            $result = ['quote_id' => $cart->quote_id, 'currency' => $quote['currency'], 'payment_method' => $quote['payment_method']];
            foreach (['subtotal', 'discount', 'shipping', 'tax', 'total'] as $field) {
                $result[$field] = Money::decimal($quote[$field.'_minor']);
            }

            return $result;
        }, 3);
    }

    // Both quote and placement use this calculation inside the caller's transaction.
    public function calculate(User $customer, bool $preview, ?string $quoteId = null): array
    {
        abort_if(app()->isProduction(), 503, 'Live checkout is not enabled.');
        $cart = Cart::where('user_id', $customer->id)->lockForUpdate()->first();
        $lines = $cart?->items()->lockForUpdate()->get();
        if (! $lines || $lines->isEmpty()) {
            $this->conflict('empty_cart', 'Your cart is empty.');
        }

        $packs = Variant::whereKey($lines->pluck('variant_id'))->orderBy('id')
            ->lockForUpdate()->get()->keyBy('id');
        $products = Product::whereKey($packs->pluck('product_id')->unique())->orderBy('id')
            ->with(['images', 'variants'])->sharedLock()->get()->keyBy('id');

        $subtotal = 0;
        $contents = [];
        foreach ($lines as $line) {
            $pack = $packs->get($line->variant_id);
            $product = $products->get($pack->product_id);
            $visible = $product->published && $product->variants->first()?->position === 0;
            if (! $visible || $line->quantity > $pack->stock) {
                $this->conflict('stock_conflict', 'Availability changed. Review your cart.', [
                    'item_id' => $line->id, 'available' => $visible ? $pack->stock : 0,
                ]);
            }
            if (! $preview && ! $quoteId && $pack->price_minor !== $line->quoted_price_minor) {
                $this->conflict('price_conflict', 'A price changed. Review your cart.', ['item_id' => $line->id]);
            }

            $contents[] = [$line->id, $pack->id, $pack->price_minor, $line->quantity];
            $subtotal = $this->add($subtotal, $pack->price_minor * $line->quantity);
        }

        $shipping = config('store.shipping_minor');
        abort_if($shipping < 0, 503, 'Invalid shipping rate.');
        $discount = $this->rate($subtotal, config('store.discount_bps'));
        $tax = $this->rate($subtotal - $discount, config('store.tax_bps'));
        $total = $this->add($this->add($subtotal - $discount, $shipping), $tax);
        $bkash = config('store.bkash.enabled');
        if ($bkash) {
            BkashGateway::ensureConfigured();
            if ($total === 0) {
                $this->conflict('zero_total', 'A bKash payment requires a positive total.');
            }
        }

        $quote = [
            'contents' => $contents, 'currency' => config('store.currency'),
            'subtotal_minor' => $subtotal, 'discount_minor' => $discount,
            'shipping_minor' => $shipping, 'tax_minor' => $tax, 'total_minor' => $total,
            'payment_method' => $bkash ? 'bkash' : 'test',
        ];

        // Legacy merchandise-only orders remain available until a quote is requested.
        if (! $preview && ($quoteId || $cart->quote_id || $shipping || $tax || $discount || $bkash)) {
            if (! $quoteId || $quoteId !== $cart->quote_id || $cart->quote !== $quote) {
                $this->conflict('quote_changed', 'Request and review a new checkout quote.');
            }
        }

        return [$cart, $quote, $lines, $packs, $products];
    }

    private function rate(int $amount, int $bps): int
    {
        abort_if($bps < 0 || $bps > 10000, 503, 'Invalid store rate.');

        return intdiv($amount, 10000) * $bps + intdiv(($amount % 10000) * $bps + 5000, 10000);
    }

    private function add(int $amount, int $extra): int
    {
        if ($amount > PHP_INT_MAX - $extra) {
            $this->conflict('total_limit', 'The order total exceeds the supported limit.');
        }

        return $amount + $extra;
    }

    private function conflict(string $code, string $message, array $details = []): never
    {
        throw new HttpResponseException(response()->json(['message' => $message, 'code' => $code, ...$details], 409));
    }
}
