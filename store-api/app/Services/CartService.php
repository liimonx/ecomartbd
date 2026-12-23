<?php

namespace App\Services;

use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Variant;
use Closure;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class CartService
{
    private const GUEST_KEY = 'guest_cart_key';

    public function current(Request $request, ?Closure $edit = null): Cart
    {
        $owner = $request->user()
            ? ['user_id' => $request->user()->id]
            : ['guest_key' => $request->session()->remember(self::GUEST_KEY, fn () => (string) Str::uuid())];

        return DB::transaction(function () use ($owner, $edit) {
            $cart = $this->lockCart($owner);
            if ($edit) {
                $edit($cart);
            }

            return $cart->load(['items.variant.product.images', 'items.variant.product.variants']);
        }, 3);
    }

    private function lockCart(array $owner): Cart
    {
        // The unique owner constraint also serializes simultaneous first visits.
        Cart::firstOrCreate($owner);

        return Cart::where($owner)->lockForUpdate()->firstOrFail();
    }

    public function add(Cart $cart, int $productId, int $variantId, int $quantity): void
    {
        $variant = Variant::where('product_id', $productId)->lockForUpdate()->find($variantId);
        if (! $variant) {
            throw ValidationException::withMessages(['variant_id' => 'Choose a pack belonging to this product.']);
        }

        $item = $cart->items()->firstOrNew(['variant_id' => $variantId]);
        $this->saveQuantity($item, $variant, $quantity + ($item->quantity ?? 0));
    }

    public function update(Cart $cart, int $itemId, int $quantity): void
    {
        $item = $cart->items()->findOrFail($itemId);
        $this->saveQuantity($item, $item->variant()->lockForUpdate()->firstOrFail(), $quantity);
    }

    private function saveQuantity(CartItem $item, Variant $variant, int $quantity): void
    {
        $product = $variant->product;
        $published = $product->published && $product->variants()->where('position', 0)->exists();
        $available = $published ? $variant->stock : 0;

        // Let the storefront's minus button resolve an overage one unit at a time.
        if ($quantity > $available && (! $item->exists || $quantity >= $item->quantity)) {
            throw new HttpResponseException(response()->json([
                'message' => 'Stock changed.',
                'code' => 'stock_conflict',
                'available' => $available,
            ], 409));
        }

        $item->quantity = $quantity;
        if ($published) {
            $item->quoted_price_minor = $variant->price_minor;
        }
        $item->save();
    }

    public function mergeGuest(Request $request): void
    {
        $key = $request->session()->get(self::GUEST_KEY);
        if (! $key) {
            return;
        }

        DB::transaction(function () use ($key, $request) {
            $guest = Cart::where('guest_key', $key)->lockForUpdate()->first();
            if (! $guest) {
                return;
            }

            $account = $this->lockCart(['user_id' => $request->user()->id]);
            $existing = $account->items->keyBy('variant_id');
            foreach ($guest->items as $line) {
                $match = $existing->get($line->variant_id);
                if ($match) {
                    // Preserve the full requested quantity. No inventory is reserved.
                    $match->increment('quantity', $line->quantity);
                } else {
                    $account->items()->save($line);
                }
            }
            $guest->delete();
        }, 3);

        $request->session()->forget(self::GUEST_KEY);
    }
}
