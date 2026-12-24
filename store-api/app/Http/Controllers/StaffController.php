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

    public function createProduct(Request $request)
    {
        $input = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'slug' => ['required', 'string', 'max:255', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', 'unique:products,slug'],
            'description' => ['required', 'string', 'max:10000'],
            'published' => ['required', 'boolean:strict'],
            'reason' => self::REASON,
            'images' => ['present', 'array', 'max:20'],
            'images.*' => ['required', 'string', 'max:1000', 'regex:~^/[a-zA-Z0-9/_-]+\.(?:webp|png|jpe?g)$~'],
            'variants' => ['required', 'array', 'min:1', 'max:50'],
            'variants.*.sku' => ['required', 'string', 'max:255', 'distinct', 'unique:variants,sku'],
            'variants.*.name' => ['required', 'string', 'max:255'],
            'variants.*.value' => ['required', 'string', 'max:255'],
            'variants.*.price_minor' => ['required', 'integer:strict', 'between:0,2147483647'],
            'variants.*.regular_price_minor' => ['present', 'nullable', 'integer:strict', 'between:0,2147483647'],
            'variants.*.stock' => ['required', 'integer:strict', 'between:0,2147483647'],
        ]);
        foreach ($input['variants'] as $index => $variant) {
            if ($variant['regular_price_minor'] !== null && $variant['regular_price_minor'] <= $variant['price_minor']) {
                throw \Illuminate\Validation\ValidationException::withMessages(["variants.$index.regular_price_minor" => 'Regular price must exceed selling price.']);
            }
        }

        return DB::transaction(function () use ($request, $input) {
            $product = new Product;
            $product->forceFill(collect($input)->only(['name', 'slug', 'description', 'published'])->all())->save();
            foreach (array_values($input['images']) as $position => $path) {
                $image = new \App\Models\ProductImage;
                $image->forceFill(['product_id' => $product->id, 'position' => $position, 'path' => $path])->save();
            }
            foreach (array_values($input['variants']) as $position => $variant) {
                $pack = new Variant;
                $pack->forceFill([...$variant, 'product_id' => $product->id, 'position' => $position])->save();
            }
            StaffAction::record($request->user(), 'catalog', $product, $input['reason'],
                [], $product->only(['name', 'slug', 'published']));
            return response()->json(['data' => ['id' => $product->id]], 201)->header('Cache-Control', 'private, no-store');
        });
    }

    public function product(Request $request, int $id)
    {
        $input = $request->validate([
            'reason' => self::REASON,
            'expected_version' => ['required', 'integer:strict', 'min:1'],
            'name' => ['required_without_all:description,published', 'filled', 'string', 'max:255'],
            'description' => ['sometimes', 'required', 'string', 'max:10000'],
            'published' => ['sometimes', 'boolean:strict'],
        ]);

        return DB::transaction(function () use ($request, $id, $input) {
            $product = Product::lockForUpdate()->findOrFail($id);
            abort_if($product->catalog_version !== $input['expected_version'], 409, 'Catalog changed. Review it again.');
            $changes = array_diff_key($input, ['reason' => true, 'expected_version' => true]);
            $before = $product->only(array_keys($changes));
            $product->catalog_version++;
            $product->forceFill($changes)->save();
            StaffAction::record($request->user(), 'catalog', $product, $input['reason'], $before, $changes);

            return response()->json(['data' => $product->only(['id', 'name', 'description', 'published', 'catalog_version'])])->header('Cache-Control', 'private, no-store');
        });
    }

    public function price(Request $request, int $id)
    {
        $input = $request->validate([
            'reason' => self::REASON,
            'expected_version' => ['required', 'integer:strict', 'min:1'],
            'price_minor' => ['required', 'integer:strict', 'between:0,2147483647'],
            'regular_price_minor' => ['present', 'nullable', 'integer:strict', 'gt:price_minor', 'max:2147483647'],
        ]);

        return DB::transaction(function () use ($request, $id, $input) {
            $pack = Variant::lockForUpdate()->findOrFail($id);
            abort_if($pack->catalog_version !== $input['expected_version'], 409, 'Catalog changed. Review it again.');
            $changes = array_diff_key($input, ['reason' => true, 'expected_version' => true]);
            $before = $pack->only(array_keys($changes));
            $pack->catalog_version++;
            $pack->forceFill($changes)->save();
            StaffAction::record($request->user(), 'pricing', $pack, $input['reason'], $before, $changes);

            return (new VariantResource($pack))->additional(['catalog_version' => $pack->catalog_version])
                ->response()->header('Cache-Control', 'private, no-store');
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
            if ($pack->stock !== $input['expected_stock']) {
                return response()->json([
                    'message' => 'Stock changed. Refresh before adjusting.',
                    'current_stock' => $pack->stock,
                ], 409)->header('Cache-Control', 'private, no-store');
            }
            $audit = StaffAction::record($request->user(), 'inventory', $pack, $input['reason'],
                ['stock' => $pack->stock], ['stock' => $pack->stock + $input['delta']]);
            StockAdjustment::apply($pack, $input['delta'], $audit);

            return (new VariantResource($pack))->response()->header('Cache-Control', 'private, no-store');
        });
    }

    public function orders(Request $request)
    {
        $filters = $request->validate([
            'id' => ['sometimes', 'regex:/^[1-9][0-9]{0,17}$/D'],
            'status' => ['sometimes', 'in:pending_payment,confirmed,completed,cancelled'],
            'payment_method' => ['sometimes', 'in:test,bkash'],
            'payment_status' => ['sometimes', 'in:unpaid,pending,creating,executing,paid,void,refund_due,refunding,refunded'],
            'fulfillment_status' => ['sometimes', 'in:unfulfilled,packed,shipped,delivered,cancelled'],
            'page' => ['sometimes', 'integer', 'between:1,1000000'],
        ]);
        unset($filters['page']);
        $orders = Order::where($filters)->with('items')->latest('id')->paginate(20)->appends($filters);

        return OrderResource::collection($orders)->response()->header('Cache-Control', 'private, no-store');
    }

    public function order(int $id)
    {
        return (new OrderResource(Order::with('items')->findOrFail($id)))->response()
            ->header('Cache-Control', 'private, no-store');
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
            'expected_payment_status' => ['sometimes', 'string', 'max:32'],
            'expected_fulfillment_status' => ['sometimes', 'string', 'max:32'],
            'tracking_number' => ['required_if:status,shipped', 'string', 'max:255'],
        ]);

        return (new OrderResource($service->handle($request->user(), $id, $input)))->response()
            ->header('Cache-Control', 'private, no-store');
    }
}
