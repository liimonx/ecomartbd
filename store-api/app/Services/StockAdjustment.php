<?php

namespace App\Services;

use App\Models\StaffAction;
use App\Models\Variant;
use Illuminate\Support\Facades\DB;

class StockAdjustment
{
    // Call with the variant locked, in the same transaction as the audit entry.
    public static function apply(Variant $pack, int $delta, StaffAction $action, ?int $saleId = null): void
    {
        $next = $pack->stock + $delta;
        abort_if($next < 0 || $next > 2147483647, 409, 'Stock would be outside the supported range.');
        $pack->stock = $next;
        $pack->save();
        DB::table('stock_adjustments')->insert([
            'staff_action_id' => $action->id, 'variant_id' => $pack->id,
            'inventory_movement_id' => $saleId, 'quantity_delta' => $delta, 'stock_after' => $next,
        ]);
    }
}
