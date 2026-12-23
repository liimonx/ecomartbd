<?php

namespace App\Http\Controllers;

use App\Models\BkashPayment;
use App\Models\Order;
use App\Services\BkashGateway;
use App\Services\BkashPayments;
use App\Support\Money;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StaffPaymentController extends Controller
{
    private const EXCEPTIONS = [...Order::UNRESOLVED, 'refund_due'];

    private function summary(Order $order): array
    {
        return [
            ...$order->only(['id', 'status', 'payment_status', 'payment_method', 'currency']),
            'total' => Money::decimal($order->total_minor),
            'updated_at' => $order->updated_at->toISOString(),
        ];
    }

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'id' => ['sometimes', 'regex:/^[1-9][0-9]{0,17}$/D'],
            'payment_method' => ['sometimes', 'in:bkash,test'],
            'payment_status' => ['sometimes', 'in:all,unresolved,unpaid,pending,creating,executing,paid,void,refund_due,refunding,refunded'],
            'page' => ['sometimes', 'integer', 'between:1,1000000'],
        ]);
        $state = $filters['payment_status'] ?? null;
        unset($filters['page'], $filters['payment_status']);
        $query = Order::where($filters);
        if ($state === null) {
            $query->whereIn('payment_status', self::EXCEPTIONS);
        } elseif ($state === 'unresolved') {
            $query->whereIn('payment_status', Order::UNRESOLVED);
        } elseif ($state !== 'all') {
            $query->where('payment_status', $state);
        }
        $page = $query->latest('updated_at')->latest('id')->paginate(20);

        return response()->json([
            'data' => $page->getCollection()->map($this->summary(...)),
            'meta' => [
                'current_page' => $page->currentPage(), 'last_page' => $page->lastPage(),
                'per_page' => $page->perPage(), 'total' => $page->total(),
            ],
        ])->header('Cache-Control', 'private, no-store');
    }

    public function show(int $id): JsonResponse
    {
        $order = Order::findOrFail($id);
        $payment = BkashPayment::where('order_id', $id)->first();
        $action = BkashPayments::action($order, $payment);

        return response()->json(['data' => [
            ...$this->summary($order),
            'action' => $action && ! BkashGateway::configured() ? 'unavailable' : $action,
        ]])->header('Cache-Control', 'private, no-store');
    }
}
