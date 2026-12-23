<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\Product;
use App\Models\StaffAction;
use App\Models\Variant;
use App\Policies\StorePolicy;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Validation\Rule;

class StaffDashboardController extends Controller
{
    private const FIELDS = [
        'catalog' => ['name', 'description', 'published'],
        'pricing' => ['price_minor', 'regular_price_minor'],
        'inventory' => ['stock'],
        'fulfillment' => ['status', 'payment_status', 'fulfillment_status'],
        'refund' => ['payment_status', 'amount_minor'],
        'refund_confirmed' => ['payment_status', 'amount_minor'],
        'payment_reconciled' => ['status', 'payment_status'],
    ];

    private function summary(StaffAction $entry): array
    {
        return [
            ...$entry->only(['id', 'user_id', 'action', 'subject_type', 'subject_id']),
            'created_at' => $entry->created_at->toISOString(),
        ];
    }

    public function overview(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->canAny(StorePolicy::ABILITIES), 403);
        $counts = [];
        if ($user->can('catalog')) {
            $counts['hidden_products'] = Product::where('published', false)->count();
        }
        if ($user->can('inventory')) {
            $counts['out_of_stock'] = Variant::where('stock', 0)->count();
        }
        if ($user->can('fulfillment')) {
            $counts['awaiting_packing'] = Order::where(['status' => 'confirmed', 'fulfillment_status' => 'unfulfilled'])->count();
            $counts['awaiting_shipment'] = Order::where(['status' => 'confirmed', 'fulfillment_status' => 'packed'])->count();
        }
        if ($user->can('finance')) {
            $counts['unresolved_payments'] = Order::whereIn('payment_status', Order::UNRESOLVED)->count();
            $counts['refunds_due'] = Order::where('payment_status', 'refund_due')->count();
        }
        $data = ['counts' => $counts, 'as_of' => now()->toISOString()];
        if ($user->can('audit')) {
            $data['recent'] = StaffAction::latest('id')->limit(5)->get()->map($this->summary(...));
        }

        return response()->json(['data' => $data])->header('Cache-Control', 'private, no-store');
    }

    public function audit(Request $request): JsonResponse
    {
        $identifier = ['sometimes', 'regex:/^[1-9][0-9]{0,17}$/D'];
        $input = $request->validate([
            'user_id' => $identifier,
            'subject_id' => $identifier,
            'subject_type' => ['sometimes', 'in:Product,Variant,Order'],
            'action' => ['sometimes', Rule::in(array_keys(self::FIELDS))],
            'from' => ['sometimes', 'date_format:Y-m-d'],
            'to' => ['sometimes', 'date_format:Y-m-d', ...($request->has('from') ? ['after_or_equal:from'] : [])],
            'page' => ['sometimes', 'integer', 'between:1,1000000'],
        ]);
        $query = StaffAction::where(Arr::except($input, ['from', 'to', 'page']));
        if (isset($input['from'])) {
            $query->where('created_at', '>=', CarbonImmutable::parse($input['from'], 'Asia/Dhaka')->utc());
        }
        if (isset($input['to'])) {
            $query->where('created_at', '<', CarbonImmutable::parse($input['to'], 'Asia/Dhaka')->addDay()->utc());
        }
        $page = $query->latest('id')->paginate(30)->appends(Arr::except($input, ['page']));
        $page->through(function (StaffAction $entry) {
            $fields = self::FIELDS[$entry->action] ?? [];

            return [
                ...$this->summary($entry),
                'reason' => $entry->reason,
                'before' => (object) Arr::only($entry->before, $fields),
                'after' => (object) Arr::only($entry->after, $fields),
            ];
        });

        return response()->json($page)->header('Cache-Control', 'private, no-store');
    }
}
