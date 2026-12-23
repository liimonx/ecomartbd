<?php

namespace App\Http\Controllers;

use App\Http\Resources\OrderResource;
use App\Models\BkashPayment;
use App\Models\Order;
use App\Services\BkashPayments;
use Illuminate\Http\Request;

class BkashController extends Controller
{
    public function __construct(private readonly BkashPayments $payments) {}

    public function start(Request $request, int $id)
    {
        $order = $request->user()->orders()->findOrFail($id);

        return response()->json(['data' => ['checkout_url' => $this->payments->start($order)]])
            ->header('Cache-Control', 'private, no-store');
    }

    public function callback(Request $request, string $reference)
    {
        $input = $request->validate(['paymentID' => 'required|string|max:255', 'status' => 'required|in:success,cancel,failure']);
        $payment = BkashPayment::where('reference', $reference)->where('payment_id', $input['paymentID'])->firstOrFail();
        if ($input['status'] === 'success') {
            $this->payments->complete($payment, true);
        }

        // The storefront must read the authenticated order for the actual status.
        return redirect()->away(rtrim(config('store.frontend_url'), '/').'/orders/'.$payment->order_id)
            ->header('Referrer-Policy', 'no-referrer')->header('Cache-Control', 'no-store');
    }

    public function refund(Request $request, int $id)
    {
        $input = $request->validate(['reason' => 'required|string|max:255']);
        $order = $this->payments->refund($id, $request->user(), $input['reason'], true);

        return (new OrderResource($order->load('items')))->response()->header('Cache-Control', 'private, no-store');
    }

    public function reconcile(Request $request, int $id)
    {
        $payment = BkashPayment::where('order_id', $id)->whereNotNull('payment_id')->firstOrFail();
        $order = Order::findOrFail($id);
        abort_unless(BkashPayments::action($order, $payment) === 'reconcile', 409, 'No reconciliation available.');
        $order = $order->payment_status === 'refunding'
            ? $this->payments->refund($id, $request->user(), 'Reconcile refund', false)
            : $this->payments->complete($payment, false, $request->user());

        return (new OrderResource($order->load('items')))->response()->header('Cache-Control', 'private, no-store');
    }
}
