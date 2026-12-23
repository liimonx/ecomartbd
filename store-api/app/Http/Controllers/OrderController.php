<?php

namespace App\Http\Controllers;

use App\Http\Requests\CheckoutRequest;
use App\Http\Resources\OrderResource;
use App\Services\CheckoutQuote;
use App\Services\PlaceOrder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class OrderController extends Controller
{
    public function quote(Request $request, CheckoutQuote $quotes): JsonResponse
    {
        return response()->json(['data' => $quotes->issue($request->user())])
            ->header('Cache-Control', 'private, no-store');
    }

    public function store(CheckoutRequest $request, PlaceOrder $checkout): JsonResponse
    {
        $order = $checkout->handle(
            $request->user(),
            $request->validated('idempotency_key'),
            $request->safe()->only(['name', 'email', 'address']),
            $request->validated('quote_id'),
        );

        return (new OrderResource($order))->response()
            ->setStatusCode($order->wasRecentlyCreated ? 201 : 200)
            ->header('Cache-Control', 'private, no-store');
    }

    public function recover(Request $request): JsonResponse
    {
        $input = Validator::make(
            ['key' => $request->header('Idempotency-Key')],
            ['key' => ['required', 'uuid']],
        )->validate();

        $customer = $request->user();
        $claim = DB::table('checkout_requests')
            ->where('user_id', $customer->id)
            ->where('idempotency_key', $input['key'])
            ->select('order_id');

        $order = $customer->orders()->with('items')->whereIn('id', $claim)->first();
        if (! $order) {
            // A concurrent transaction may still be committing this key.
            return response()->json(['message' => 'No completed order found.'], 404)
                ->header('Cache-Control', 'private, no-store');
        }

        return (new OrderResource($order))->response()->header('Cache-Control', 'private, no-store');
    }

    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'page' => ['sometimes', 'integer', 'between:1,1000000'],
            'per_page' => ['sometimes', 'integer', 'between:1,48'],
        ]);
        $orders = $request->user()->orders()->with('items')->latest('id')
            ->paginate($request->integer('per_page', 12))->withQueryString();

        return OrderResource::collection($orders)->response()->header('Cache-Control', 'private, no-store');
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $order = $request->user()->orders()->with('items')->findOrFail($id);

        return (new OrderResource($order))->response()->header('Cache-Control', 'private, no-store');
    }
}
