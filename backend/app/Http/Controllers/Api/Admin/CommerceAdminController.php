<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Coupon;
use App\Models\Customer;
use App\Models\Order;
use App\Models\Payment;
use App\Models\SupportMessage;
use App\Models\Theme;
use App\Services\Commerce\OrderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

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

    /* ——— Orders ——— */

    public function orders(Request $request): JsonResponse
    {
        $q = Order::query()->with(['customer', 'design', 'payments', 'items', 'invitation'])->latest('id');
        if ($status = $request->string('status')->toString()) {
            $q->where('status', $status);
        }
        if ($search = trim($request->string('q')->toString())) {
            $q->where(fn ($w) => $w->where('number', 'like', "%{$search}%")
                ->orWhereHas('customer', fn ($c) => $c->where('email', 'like', "%{$search}%")->orWhere('name', 'like', "%{$search}%")));
        }
        $page = $q->paginate(20);

        return response()->json([
            'data' => collect($page->items())->map(fn (Order $o) => $o->toPublicArray(true))->values(),
            'meta' => ['total' => $page->total(), 'page' => $page->currentPage(), 'last_page' => $page->lastPage()],
        ]);
    }

    public function order(string $number): JsonResponse
    {
        $order = Order::where('number', $number)->with('payments.events')->firstOrFail();

        return response()->json(['data' => [
            ...$order->toPublicArray(true),
            'events' => $order->payments->flatMap(fn (Payment $p) => $p->events->map(fn ($e) => [
                'payment_id' => $p->id, 'type' => $e->type, 'verified' => $e->verified, 'payload' => $e->payload, 'at' => $e->created_at?->toIso8601String(),
            ]))->sortByDesc('at')->values(),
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

        return response()->json(['data' => $order->toPublicArray(true)]);
    }

    /* ——— Customers ——— */

    public function customers(Request $request): JsonResponse
    {
        $q = Customer::query()->withCount(['orders', 'invitations'])->latest('id');
        if ($search = trim($request->string('q')->toString())) {
            $q->where(fn ($w) => $w->where('email', 'like', "%{$search}%")->orWhere('name', 'like', "%{$search}%")->orWhere('phone', 'like', "%{$search}%"));
        }
        $page = $q->paginate(25);

        return response()->json([
            'data' => collect($page->items())->map(fn (Customer $c) => [
                ...$c->toPublicArray(), 'status' => $c->status, 'orders_count' => $c->orders_count,
                'invitations_count' => $c->invitations_count, 'last_login_at' => $c->last_login_at?->toIso8601String(),
            ])->values(),
            'meta' => ['total' => $page->total(), 'page' => $page->currentPage(), 'last_page' => $page->lastPage()],
        ]);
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

    /* ——— Coupons ——— */

    public function coupons(): JsonResponse
    {
        return response()->json(['data' => Coupon::latest('id')->get()]);
    }

    public function saveCoupon(Request $request, ?int $id = null): JsonResponse
    {
        $data = $request->validate([
            'code' => ['required', 'string', 'max:40', 'alpha_dash', Rule::unique('coupons', 'code')->ignore($id)],
            'type' => ['required', 'in:percent,fixed'],
            'value' => ['required', 'integer', 'min:1'],
            'min_subtotal' => ['nullable', 'integer', 'min:0'],
            'max_discount' => ['nullable', 'integer', 'min:0'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
            'usage_limit' => ['nullable', 'integer', 'min:1'],
            'per_customer_limit' => ['nullable', 'integer', 'min:1'],
            'is_active' => ['boolean'],
        ]);
        $data['code'] = strtoupper($data['code']);
        $data['min_subtotal'] ??= 0;
        if ($data['type'] === 'percent' && $data['value'] > 100) {
            return response()->json(['message' => 'A percentage cannot be over 100.', 'errors' => ['value' => ['A percentage cannot be over 100.']]], 422);
        }

        $coupon = $id ? tap(Coupon::findOrFail($id))->update($data) : Coupon::create($data);
        AuditLog::record($request->user()->id, $id ? 'coupon.update' : 'coupon.create', Coupon::class, $coupon->id, null, $request->ip());

        return response()->json(['data' => $coupon->fresh()], $id ? 200 : 201);
    }

    public function deleteCoupon(Request $request, int $id): JsonResponse
    {
        $coupon = Coupon::findOrFail($id);
        $coupon->redemptions()->exists() ? $coupon->update(['is_active' => false]) : $coupon->delete();
        AuditLog::record($request->user()->id, 'coupon.delete', Coupon::class, $id, null, $request->ip());

        return response()->json(['message' => 'Coupon removed']);
    }

    /* ——— Design pricing ——— */

    public function designs(): JsonResponse
    {
        return response()->json(['data' => Theme::orderBy('sort_order')->get()->map(fn (Theme $t) => [
            ...$t->toStoreArray(), 'status' => $t->status,
            'orders' => Order::where('theme_id', $t->id)->whereIn('status', [Order::PAID, Order::FULFILLED])->count(),
        ])->values()]);
    }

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

    /* ——— Support inbox ——— */

    public function support(): JsonResponse
    {
        return response()->json(['data' => SupportMessage::latest('id')->limit(200)->get()]);
    }

    public function supportStatus(Request $request, int $id): JsonResponse
    {
        $data = $request->validate(['status' => ['required', 'in:open,closed']]);
        $message = SupportMessage::findOrFail($id);
        $message->update($data);

        return response()->json(['data' => $message]);
    }
}
