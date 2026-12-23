<?php

namespace App\Services;

use App\Models\BkashPayment;
use App\Models\Order;
use App\Models\StaffAction;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

class BkashPayments
{
    public function __construct(private readonly BkashGateway $gateway) {}

    public function start(Order $order): string
    {
        BkashGateway::ensureConfigured();
        $payment = DB::transaction(function () use ($order) {
            $locked = Order::lockForUpdate()->findOrFail($order->id);
            abort_unless($locked->payment_method === 'bkash' && $locked->currency === 'BDT'
                && $locked->status === 'pending_payment' && $locked->payment_status === 'pending', 409, 'Payment is not available.');
            $payment = BkashPayment::firstOrCreate(['order_id' => $locked->id], ['reference' => (string) Str::uuid()]);
            if (! $payment->checkout_url) {
                $locked->payment_status = 'creating';
                $locked->save();
            }

            return $payment;
        });
        if ($payment->checkout_url) {
            return $payment->checkout_url;
        }

        try {
            $result = $this->gateway->create($order, $payment);
            DB::transaction(function () use ($payment, $result) {
                $payment->payment_id = $result['paymentID'];
                $payment->checkout_url = $result['bkashURL'];
                $payment->save();
                Order::whereKey($payment->order_id)->update(['payment_status' => 'pending']);
            });

            return $payment->checkout_url;
        } finally {
            // Creating a hosted URL cannot debit the payer.
            Order::whereKey($order->id)->where('payment_status', 'creating')->update(['payment_status' => 'pending']);
        }
    }

    public function complete(BkashPayment $payment, bool $callback): Order
    {
        $order = Order::findOrFail($payment->order_id);
        if (! in_array($order->payment_status, ['pending', 'executing'], true)) {
            return $order;
        }

        BkashGateway::ensureConfigured();
        // Commit the claim before contacting bKash. Ambiguous outcomes are queried only.
        $execute = $callback && Order::whereKey($order->id)->where('payment_status', 'pending')
            ->update(['payment_status' => 'executing']);
        try {
            $trx = $this->gateway->payment($order, $payment, $execute);
        } catch (HttpException $error) {
            if (! $execute || $error->getStatusCode() !== 502) {
                throw $error;
            }
            $trx = $this->gateway->payment($order, $payment, false);
        }

        if ($trx !== null) {
            DB::transaction(function () use ($payment, $trx) {
                $order = Order::lockForUpdate()->findOrFail($payment->order_id);
                if (! in_array($order->payment_status, ['pending', 'executing'], true)) {
                    return;
                }
                $payment->transaction_id = $trx;
                $payment->save();
                $order->payment_status = 'paid';
                $order->status = 'confirmed';
                $order->save();
            });
        }

        return $order->refresh();
    }

    public function refund(int $orderId, User $actor, string $reason, bool $submit): Order
    {
        BkashGateway::ensureConfigured();
        $payment = BkashPayment::where('order_id', $orderId)->firstOrFail();
        $order = DB::transaction(function () use ($orderId, $actor, $reason, $submit) {
            $order = Order::lockForUpdate()->findOrFail($orderId);
            if ($order->payment_status === 'refunded') {
                return $order;
            }
            abort_unless($order->status === 'cancelled' && $order->payment_method === 'bkash'
                && $order->payment_status === ($submit ? 'refund_due' : 'refunding'), 409, 'Invalid refund state.');
            if ($submit) {
                StaffAction::record($actor, 'refund', $order, $reason, ['payment_status' => 'refund_due'],
                    ['payment_status' => 'refunding', 'amount_minor' => $order->total_minor]);
                $order->payment_status = 'refunding';
                $order->save();
            }

            return $order;
        });
        if ($order->payment_status === 'refunded') {
            return $order;
        }
        $refund = $this->gateway->refund($order, $payment, $submit);

        return DB::transaction(function () use ($payment, $refund) {
            $order = Order::lockForUpdate()->findOrFail($payment->order_id);
            if ($order->payment_status === 'refunding') {
                $payment->refund_id = $refund;
                $payment->save();
                $order->payment_status = 'refunded';
                $order->save();
            }

            return $order;
        });
    }
}
