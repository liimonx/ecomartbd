<?php

namespace App\Http\Controllers;

use App\Http\Resources\OrderResource;
use App\Http\Resources\VariantResource;
use App\Models\Order;
use App\Models\Product;
use App\Models\StaffAction;
use App\Models\Variant;
use App\Services\FulfillOrder;
use App\Services\StockAdjustment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class StaffController extends Controller
{
    private const REASON = ['required', 'string', 'max:255'];

    public function product(Request $request, int $id)
    {
        $input = $request->validate([
            'reason' => self::REASON,
            'name' => ['required_without_all:description,published', 'filled', 'string', 'max:255'],
            'description' => ['sometimes', 'required', 'string', 'max:10000'],
            'published' => ['sometimes', 'boolean:strict'],
        ]);

        return DB::transaction(function () use ($request, $id, $input) {
            $product = Product::lockForUpdate()->findOrFail($id);
            $changes = array_diff_key($input, ['reason' => true]);
            $before = $product->only(array_keys($changes));
            $product->forceFill($changes)->save();
            StaffAction::record($request->user(), 'catalog', $product, $input['reason'], $before, $changes);

            return response()->json(['data' => $product->only(['id', 'name', 'description', 'published'])]);
        });
    }

    public function price(Request $request, int $id)
    {
        $input = $request->validate([
            'reason' => self::REASON,
            'price_minor' => ['required', 'integer:strict', 'between:0,2147483647'],
            'regular_price_minor' => ['present', 'nullable', 'integer:strict', 'gt:price_minor', 'max:2147483647'],
        ]);

        return DB::transaction(function () use ($request, $id, $input) {
            $pack = Variant::lockForUpdate()->findOrFail($id);
            $changes = array_diff_key($input, ['reason' => true]);
            $before = $pack->only(array_keys($changes));
            $pack->forceFill($changes)->save();
            StaffAction::record($request->user(), 'pricing', $pack, $input['reason'], $before, $changes);

            return new VariantResource($pack);
        });
    }

    public function adjust(Request $request, int $id)
    {
        $input = $request->validate([
            'reason' => self::REASON,
            'delta' => ['required', 'integer:strict', 'between:-2147483647,2147483647', 'not_in:0'],
            'expected_stock' => ['required', 'integer:strict', 'min:0'],
        ]);

        return DB::transaction(function () use ($request, $id, $input) {
            $pack = Variant::lockForUpdate()->findOrFail($id);
            abort_if($pack->stock !== $input['expected_stock'], 409, 'Stock changed. Refresh before adjusting.');
            $audit = StaffAction::record($request->user(), 'inventory', $pack, $input['reason'],
                ['stock' => $pack->stock], ['stock' => $pack->stock + $input['delta']]);
            StockAdjustment::apply($pack, $input['delta'], $audit);

            return new VariantResource($pack);
        });
    }

    public function orders(Request $request)
    {
        $filters = $request->validate([
            'payment_status' => ['sometimes', 'string', 'max:32'],
            'fulfillment_status' => ['sometimes', 'string', 'max:32'],
            'page' => ['sometimes', 'integer', 'between:1,1000000'],
        ]);
        unset($filters['page']);
        $orders = Order::where($filters)->with('items')->latest('id')->paginate(20)->withQueryString();

        return OrderResource::collection($orders)->response()->header('Cache-Control', 'private, no-store');
    }

    public function shipping(int $id)
    {
        $order = Order::findOrFail($id);

        return response()->json(['data' => $order->only(['id', 'name', 'address', 'email', 'tracking_number'])])
            ->header('Cache-Control', 'private, no-store');
    }

    public function fulfillment(Request $request, int $id, FulfillOrder $service)
    {
        $input = $request->validate([
            'reason' => self::REASON,
            'status' => ['required', 'in:packed,shipped,delivered,cancelled'],
            'tracking_number' => ['required_if:status,shipped', 'string', 'max:255'],
        ]);

        return (new OrderResource($service->handle($request->user(), $id, $input)))->response()
            ->header('Cache-Control', 'private, no-store');
    }

    public function audit()
    {
        return response()->json(StaffAction::latest('id')->paginate(30))->header('Cache-Control', 'private, no-store');
    }
}
