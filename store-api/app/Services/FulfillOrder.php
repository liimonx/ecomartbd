<?php

namespace App\Services;

use App\Models\Order;
use App\Models\StaffAction;
use App\Models\User;
use App\Models\Variant;
use Illuminate\Support\Facades\DB;

class FulfillOrder
{
    private const NEXT = [
        'unfulfilled' => ['packed', 'cancelled'],
        'packed' => ['shipped', 'cancelled'],
        'shipped' => ['delivered'],
    ];

    public function handle(User $actor, int $id, array $input): Order
    {
        return DB::transaction(function () use ($actor, $id, $input) {
            $order = Order::lockForUpdate()->findOrFail($id);
            $next = $input['status'];
            if ($order->fulfillment_status === $next) {
                abort_if($next === 'shipped' && $order->tracking_number !== $input['tracking_number'], 409, 'Tracking number differs.');

                return $order->load('items');
            }

            // Check the reviewed state under the same lock as the transition.
            foreach (['payment_status', 'fulfillment_status'] as $field) {
                $expected = $input['expected_'.$field] ?? null;
                abort_if($expected !== null && $expected !== $order->$field, 409, 'Order changed. Review it again.');
            }

            abort_unless(in_array($next, self::NEXT[$order->fulfillment_status] ?? [], true), 409, 'Invalid fulfillment transition.');
            $fields = ['status', 'fulfillment_status', 'payment_status', 'tracking_number'];
            $before = $order->only($fields);
            if ($next === 'cancelled') {
                abort_if(in_array($order->payment_status, ['executing', 'creating'], true), 409, 'Resolve the payment first.');
                $order->status = 'cancelled';
                $order->payment_status = $order->payment_status === 'paid' ? 'refund_due' : 'void';
            } else {
                abort_unless($order->status === 'confirmed', 409, 'Confirm the payment first.');
                if ($next === 'shipped') {
                    $order->tracking_number = $input['tracking_number'];
                }
                if ($next === 'delivered') {
                    $order->status = 'completed';
                }
            }

            $order->fulfillment_status = $next;
            $order->save();
            $audit = StaffAction::record($actor, 'fulfillment', $order, $input['reason'], $before, $order->only($fields));
            if ($next === 'cancelled') {
                $sales = DB::table('inventory_movements')->whereIn('order_item_id', $order->items()->select('id'))
                    ->orderBy('variant_id')->get();
                abort_if($sales->count() !== $order->items()->count(), 409, 'Incomplete inventory history.');
                foreach ($sales as $sale) {
                    $pack = Variant::lockForUpdate()->findOrFail($sale->variant_id);
                    StockAdjustment::apply($pack, -$sale->quantity_delta, $audit, $sale->id);
                }
            }

            return $order->load('items');
        }, 3);
    }
}
