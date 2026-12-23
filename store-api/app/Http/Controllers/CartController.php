<?php

namespace App\Http\Controllers;

use App\Http\Requests\CartItemRequest;
use App\Http\Resources\CartResource;
use App\Models\Cart;
use App\Services\CartService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CartController extends Controller
{
    public function __construct(private readonly CartService $carts) {}

    public function show(Request $request): JsonResponse
    {
        return $this->respond($this->carts->current($request));
    }

    public function store(CartItemRequest $request): JsonResponse
    {
        return $this->respond($this->carts->current($request, fn (Cart $cart) => $this->carts->add(
            $cart, $request->validated('product_id'), $request->validated('variant_id'), $request->validated('quantity')
        )));
    }

    public function update(CartItemRequest $request, int $itemId): JsonResponse
    {
        return $this->respond($this->carts->current($request,
            fn (Cart $cart) => $this->carts->update($cart, $itemId, $request->validated('quantity'))));
    }

    public function destroy(Request $request, int $itemId): JsonResponse
    {
        return $this->respond($this->carts->current($request,
            fn (Cart $cart) => $cart->items()->findOrFail($itemId)->delete()));
    }

    private function respond(Cart $cart): JsonResponse
    {
        return (new CartResource($cart))->response()->header('Cache-Control', 'private, no-store');
    }
}
