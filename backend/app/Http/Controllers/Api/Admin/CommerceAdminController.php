<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Customer;
use App\Models\Order;
use App\Models\SupportMessage;
use App\Models\Theme;
use App\Services\Commerce\OrderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CommerceAdminController extends Controller
{
    public function __construct(private OrderService $orders) {}

    /* ——— Sales overview ——— */

    public function summary(): JsonResponse
    {
        $paid = [Order::PAID, Order::FULFILLED];
        $since = now()->subDays(29)->startOfDay();

        $daily = Order::query()->whereIn('status', $paid)->where('paid_at', '>=', $since)
            ->selectRaw('DATE(paid_at) as day, COUNT(*) as orders, SUM(total) as revenue')
            ->groupBy('day')->orderBy('day')->get();

        return response()->json(['data' => [
            'revenue_30d' => (int) Order::whereIn('status', $paid)->where('paid_at', '>=', $since)->sum('total'),
            'orders_30d' => Order::whereIn('status', $paid)->where('paid_at', '>=', $since)->count(),
            'awaiting_verification' => Order::where('status', Order::AWAITING)->count(),
            'customers' => Customer::count(),
            'open_support' => SupportMessage::where('status', 'open')->count(),
            'daily' => $daily,
            'top_designs' => Order::query()->whereIn('orders.status', $paid)->join('themes', 'themes.id', '=', 'orders.theme_id')
                ->selectRaw('themes.name, COUNT(*) as orders, SUM(orders.total) as revenue')->groupBy('themes.name')->orderByDesc('orders')->limit(5)->get(),
        ]]);
    }

    public function approveManual(Request $request, string $number): JsonResponse
    {
        $order = Order::where('number', $number)->firstOrFail();
        $payment = $order->payments()->where('gateway', 'manual')->whereIn('status', ['pending', 'initiated'])->latest('id')->firstOrFail();
        abort_unless($order->status === Order::AWAITING, 422, 'This order is not awaiting verification.');

        $this->orders->markPaid($payment, ['approved_by' => $request->user()->id], $payment->method);
        AuditLog::record($request->user()->id, 'order.manual_approved', Order::class, $order->id, ['number' => $number], $request->ip());

        return response()->json(['data' => $order->fresh()->toPublicArray(true), 'message' => 'Payment approved. The invitation is ready for the customer.']);
    }

    public function rejectManual(Request $request, string $number): JsonResponse
    {
        $data = $request->validate(['reason' => ['required', 'string', 'max:200']]);
        $order = Order::where('number', $number)->firstOrFail();
        $payment = $order->payments()->where('gateway', 'manual')->latest('id')->firstOrFail();
        abort_unless($order->status === Order::AWAITING, 422, 'This order is not awaiting verification.');

        $this->orders->markFailed($payment, $data['reason'], ['rejected_by' => $request->user()->id]);
        AuditLog::record($request->user()->id, 'order.manual_rejected', Order::class, $order->id, $data, $request->ip());

        return response()->json(['data' => $order->fresh()->toPublicArray(true)]);
    }

    public function refund(Request $request, string $number): JsonResponse
    {
        $data = $request->validate(['reason' => ['required', 'string', 'max:200']]);
        $order = Order::where('number', $number)->firstOrFail();
        $this->orders->refund($order, $data['reason']);
        AuditLog::record($request->user()->id, 'order.refunded', Order::class, $order->id, $data, $request->ip());

        return response()->json(['data' => $order->fresh()->toPublicArray(true), 'message' => 'Order marked as refunded and the invitation archived.']);
    }

    public function cancelOrder(Request $request, string $number): JsonResponse
    {
        $order = Order::where('number', $number)->firstOrFail();
        $this->orders->cancel($order);
        AuditLog::record($request->user()->id, 'order.cancelled', Order::class, $order->id, null, $request->ip());

        return response()->json(['data' => $order->fresh()->toPublicArray(true)]);
    }

    public function noteOrder(Request $request, string $number): JsonResponse
    {
        $data = $request->validate(['notes' => ['nullable', 'string', 'max:2000']]);
        $order = Order::where('number', $number)->firstOrFail();
        $order->update($data);
        AuditLog::record($request->user()->id, 'order.note', Order::class, $order->id, null, $request->ip());

        return response()->json(['data' => $order->toPublicArray(true)]);
    }

    public function customerStatus(Request $request, int $id): JsonResponse
    {
        $data = $request->validate(['status' => ['required', 'in:active,suspended']]);
        $customer = Customer::findOrFail($id);
        $customer->update($data);
        if ($data['status'] === 'suspended') {
            $customer->tokens()->delete();
        }
        AuditLog::record($request->user()->id, 'customer.'.$data['status'], Customer::class, $id, null, $request->ip());

        return response()->json(['data' => [...$customer->toPublicArray(), 'status' => $customer->status]]);
    }

    /* ——— Design pricing ——— */

    public function saveDesignCommerce(Request $request, int $id): JsonResponse
    {
        $theme = Theme::findOrFail($id);
        $data = $request->validate([
            'tagline' => ['nullable', 'string', 'max:160'],
            'category' => ['nullable', 'string', 'max:60'],
            'price' => ['required', 'integer', 'min:0', 'max:100000000'],
            'compare_at_price' => ['nullable', 'integer', 'gt:price'],
            'is_purchasable' => ['boolean'],
            'featured' => ['boolean'],
            'sort_order' => ['integer', 'min:0'],
            'includes' => ['array', 'max:12'],
            'includes.*' => ['string', 'max:160'],
        ]);

        DB::transaction(function () use ($theme, $data, $request) {
            if ($theme->price !== $data['price']) {
                DB::table('design_price_history')->insert([
                    'theme_id' => $theme->id, 'old_price' => $theme->price, 'new_price' => $data['price'],
                    'changed_by' => $request->user()->id, 'created_at' => now(), 'updated_at' => now(),
                ]);
            }
            $theme->update($data);
        });
        AuditLog::record($request->user()->id, 'design.commerce_update', Theme::class, $theme->id, ['price' => $data['price']], $request->ip());

        return response()->json(['data' => $theme->fresh()->toStoreArray(), 'message' => 'Pricing saved']);
    }
}
