<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Theme;
use App\Services\Export\Exporter;
use App\Support\Admin\ListQuery;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class OrderAdminController extends Controller
{
    public const STATUS_LABELS = [
        Order::PENDING => 'Awaiting payment',
        Order::AWAITING => 'Verifying payment',
        Order::FAILED => 'Payment failed',
        Order::PAID => 'Paid',
        Order::FULFILLED => 'Completed',
        Order::CANCELLED => 'Cancelled',
        Order::REFUNDED => 'Refunded',
    ];

    private const SORTS = [
        'created_at' => 'orders.created_at',
        'paid_at' => 'orders.paid_at',
        'total' => 'orders.total',
        'number' => 'orders.number',
        'status' => 'orders.status',
    ];

    public function index(Request $request): JsonResponse
    {
        $query = $this->filtered($request);
        ListQuery::sort($query, $request, self::SORTS, 'created_at');

        $base = $this->filtered($request, withStatus: false, light: true);
        $counts = (clone $base)->selectRaw('orders.status, COUNT(*) c')->groupBy('orders.status')->pluck('c', 'status');
        $summary = $this->filtered($request, light: true)
            ->selectRaw('COUNT(*) orders, COALESCE(SUM(CASE WHEN orders.status IN (?, ?) THEN orders.total ELSE 0 END), 0) revenue, COALESCE(SUM(CASE WHEN orders.status IN (?, ?) THEN 1 ELSE 0 END), 0) paid, COALESCE(SUM(orders.discount_total), 0) discounts', [Order::PAID, Order::FULFILLED, Order::PAID, Order::FULFILLED])
            ->first();

        return response()->json(ListQuery::paginate($query, $request, fn (Order $o) => $this->row($o), 20, 100, [
            'counts' => ['all' => (int) $counts->sum(), ...$counts->map(fn ($c) => (int) $c)->all()],
            'summary' => [
                'orders' => (int) $summary->orders,
                'paid' => (int) $summary->paid,
                'revenue' => (int) $summary->revenue,
                'discounts' => (int) $summary->discounts,
                'average' => $summary->paid ? (int) round($summary->revenue / $summary->paid) : 0,
            ],
            'gateways' => Payment::query()->distinct()->orderBy('gateway')->pluck('gateway'),
        ]));
    }

    public function analytics(Request $request): JsonResponse
    {
        [$from, $to, $preset] = DashboardController::range($request);
        $paid = [Order::PAID, Order::FULFILLED];
        $bucket = DashboardController::bucket($from, $to, $preset);
        $daily = Order::query()->whereIn('status', $paid)->whereBetween('paid_at', [$from, $to])
            ->selectRaw(DashboardController::bucketSql('paid_at', $bucket).' d, COUNT(*) orders, SUM(total) revenue')->groupBy('d')->orderBy('d')->get()->keyBy('d');

        return response()->json(['data' => [
            'from' => $from->toDateString(),
            'to' => $to->toDateString(),
            'bucket' => $bucket,
            'series' => DashboardController::fill($from, $to, fn ($day) => [
                'revenue' => (int) ($daily[$day]->revenue ?? 0),
                'orders' => (int) ($daily[$day]->orders ?? 0),
            ], $bucket),
            'by_status' => Order::query()->whereBetween('created_at', [$from, $to])->selectRaw('status, COUNT(*) c, SUM(total) t')->groupBy('status')->get()
                ->map(fn ($r) => ['status' => $r->status, 'label' => self::STATUS_LABELS[$r->status] ?? $r->status, 'count' => (int) $r->c, 'total' => (int) $r->t])->values(),
            'by_gateway' => Payment::query()->where('status', 'succeeded')->whereBetween('paid_at', [$from, $to])
                ->selectRaw('gateway, COUNT(*) c, SUM(amount) t')->groupBy('gateway')->get()
                ->map(fn ($r) => ['gateway' => $r->gateway, 'count' => (int) $r->c, 'total' => (int) $r->t])->values(),
        ]]);
    }

    public function show(string $number): JsonResponse
    {
        $order = Order::where('number', $number)->with(['payments.events', 'customer', 'items', 'invitation', 'design', 'coupon'])->firstOrFail();
        $customer = $order->customer;

        return response()->json(['data' => [
            ...$order->toPublicArray(true),
            'status_label' => self::STATUS_LABELS[$order->status] ?? $order->status,
            'design' => $order->design ? ['id' => $order->design->id, 'slug' => $order->design->slug, 'name' => $order->design->name, 'cover' => $order->design->art['cover'] ?? $order->design->preview_image] : null,
            'customer' => $customer ? [
                ...$customer->toPublicArray(),
                'status' => $customer->status,
                'orders_count' => $customer->orders()->count(),
                'total_spent' => (int) $customer->orders()->whereIn('status', [Order::PAID, Order::FULFILLED])->sum('total'),
            ] : null,
            'meta' => collect($order->meta ?? [])->only(['addons'])->all(),
            'allowed_actions' => $this->allowedActions($order),
            'events' => $order->payments->flatMap(fn (Payment $p) => $p->events->map(fn ($e) => [
                'payment_id' => $p->id, 'type' => $e->type, 'verified' => $e->verified, 'at' => $e->created_at?->toIso8601String(),
            ]))->sortByDesc('at')->values(),
            'timeline' => $this->timeline($order),
        ]]);
    }

    public function export(Request $request, Exporter $exporter): Response
    {
        $query = $this->filtered($request);
        if ($ids = ListQuery::ids($request)) {
            $query->whereIn('orders.id', $ids);
        }
        ListQuery::sort($query, $request, self::SORTS, 'created_at');
        AuditLog::record($request->user()->id, 'order.export', null, null, ['format' => $request->input('format'), 'ids' => count($ids)], $request->ip());

        return $exporter->download((string) $request->input('format', 'xlsx'), 'Orders', [
            'number' => ['Order'],
            'placed_at' => ['Placed', 'datetime'],
            'status' => ['Status'],
            'customer' => ['Customer'],
            'email' => ['Email'],
            'design' => ['Design'],
            'gateway' => ['Payment method'],
            'payment_status' => ['Payment status'],
            'coupon' => ['Coupon'],
            'subtotal' => ['Subtotal', 'money'],
            'discount' => ['Discount', 'money'],
            'total' => ['Total', 'money'],
            'paid_at' => ['Paid', 'datetime'],
        ], $query, function (Order $o) {
            $p = $o->payments->first();

            return [
                'number' => $o->number,
                'placed_at' => $o->placed_at ?? $o->created_at,
                'status' => self::STATUS_LABELS[$o->status] ?? $o->status,
                'customer' => $o->customer?->name,
                'email' => $o->customer?->email,
                'design' => $o->design?->name,
                'gateway' => $p?->gateway,
                'payment_status' => $p?->status,
                'coupon' => $o->coupon_code,
                'subtotal' => $o->subtotal,
                'discount' => $o->discount_total,
                'total' => $o->total,
                'paid_at' => $o->paid_at,
            ];
        }, $this->filterSummary($request));
    }

    public function invoice(Request $request, string $number, Exporter $exporter): Response
    {
        $order = Order::where('number', $number)->with(['customer', 'items', 'payments', 'design'])->firstOrFail();
        AuditLog::record($request->user()->id, 'order.invoice', Order::class, $order->id, null, $request->ip());

        $html = view('exports.invoice', [
            'order' => $order,
            'statusLabel' => self::STATUS_LABELS[$order->status] ?? $order->status,
            'company' => ['email' => config('mail.from.address')],
        ])->render();

        return $exporter->renderPdf($html, 'invoice-'.$order->number.'.pdf');
    }

    private function allowedActions(Order $order): array
    {
        return array_values(array_filter([
            $order->status === Order::AWAITING ? 'approve' : null,
            $order->status === Order::AWAITING ? 'reject' : null,
            in_array($order->status, [Order::PAID, Order::FULFILLED], true) ? 'refund' : null,
            in_array($order->status, [Order::PENDING, Order::FAILED, Order::AWAITING], true) ? 'cancel' : null,
        ]));
    }

    private function timeline(Order $order): array
    {
        $items = [];
        $push = function ($at, string $title, ?string $detail = null, string $tone = 'muted') use (&$items) {
            if ($at) {
                $items[] = ['at' => $at->toIso8601String(), 'title' => $title, 'detail' => $detail, 'tone' => $tone];
            }
        };
        $push($order->placed_at ?? $order->created_at, 'Order placed', $order->customer?->email, 'info');
        foreach ($order->payments as $p) {
            $push($p->created_at, 'Payment started', ucfirst($p->gateway).($p->method ? ' · '.$p->method : ''), 'muted');
            if ($p->paid_at) {
                $push($p->paid_at, 'Payment received', ucfirst($p->gateway).($p->gateway_txn_id ? ' · '.$p->gateway_txn_id : ''), 'ok');
            }
            if ($p->failure_reason) {
                $push($p->updated_at, 'Payment failed', $p->failure_reason, 'bad');
            }
        }
        $push($order->fulfilled_at, 'Invitation delivered', $order->invitation ? '/i/'.$order->invitation->slug : null, 'ok');
        $push($order->cancelled_at, 'Order cancelled', null, 'bad');

        $labels = [
            'order.manual_approved' => ['Manual payment approved', 'ok'],
            'order.manual_rejected' => ['Manual payment rejected', 'bad'],
            'order.refunded' => ['Refunded', 'bad'],
            'order.cancelled' => ['Cancelled by admin', 'bad'],
            'order.note' => ['Internal note updated', 'muted'],
            'order.invoice' => ['Invoice downloaded', 'muted'],
        ];
        AuditLog::query()->where('subject_type', Order::class)->where('subject_id', $order->id)->with('user:id,name')->oldest()->get()
            ->each(function (AuditLog $log) use ($push, $labels) {
                [$title, $tone] = $labels[$log->action] ?? [$log->action, 'muted'];
                $reason = $log->meta['reason'] ?? null;
                $push($log->created_at, $title, trim(($log->user?->name ?? 'System').($reason ? ' · '.$reason : '')), $tone);
            });

        usort($items, fn ($a, $b) => strcmp($a['at'], $b['at']));

        return $items;
    }

    private function filtered(Request $request, bool $withStatus = true, bool $light = false): Builder
    {
        $q = Order::query();
        if (! $light) {
            $q->with(['customer:id,name,email,phone', 'design:id,name,slug', 'payments', 'invitation:id,order_id,slug,lifecycle'])->withCount('items');
        }

        if ($search = trim($request->string('q')->toString())) {
            $like = ListQuery::like($search);
            $q->where(fn ($w) => $w->where('orders.number', 'like', $like)
                ->orWhereHas('customer', fn ($c) => $c->where('email', 'like', $like)->orWhere('name', 'like', $like)->orWhere('phone', 'like', $like)));
        }
        if ($withStatus && ($status = $request->string('status')->toString())) {
            $q->whereIn('orders.status', explode(',', $status));
        }
        if ($ps = $request->string('payment_status')->toString()) {
            $q->whereHas('payments', fn ($p) => $p->where('status', $ps));
        }
        if ($gateway = $request->string('gateway')->toString()) {
            $q->whereHas('payments', fn ($p) => $p->where('gateway', $gateway));
        }
        if ($request->filled('theme_id')) {
            $q->where('orders.theme_id', (int) $request->input('theme_id'));
        }
        if ($request->filled('customer_id')) {
            $q->where('orders.customer_id', (int) $request->input('customer_id'));
        }
        if ($coupon = $request->string('coupon')->toString()) {
            $q->where('orders.coupon_code', $coupon);
        }
        if ($request->filled('min')) {
            $q->where('orders.total', '>=', (int) round((float) $request->input('min') * 100));
        }
        if ($request->filled('max')) {
            $q->where('orders.total', '<=', (int) round((float) $request->input('max') * 100));
        }
        ListQuery::dateRange($q, $request, 'orders.created_at');
        ListQuery::dateRange($q, $request, 'orders.paid_at', 'paid_');

        return $q;
    }

    private function filterSummary(Request $request): array
    {
        $out = [];
        foreach (['q' => 'Search', 'status' => 'Status', 'payment_status' => 'Payment status', 'gateway' => 'Method', 'from' => 'From', 'to' => 'To', 'min' => 'Min total (BDT)', 'max' => 'Max total (BDT)', 'coupon' => 'Coupon'] as $k => $label) {
            if ($request->filled($k)) {
                $out[] = $label.': '.$request->input($k);
            }
        }
        if ($request->filled('theme_id')) {
            $out[] = 'Design: '.(Theme::find((int) $request->input('theme_id'))?->name ?? '#'.$request->input('theme_id'));
        }

        return $out;
    }

    private function row(Order $o): array
    {
        $p = $o->payments->first();

        return [
            'id' => $o->id,
            'number' => $o->number,
            'status' => $o->status,
            'status_label' => self::STATUS_LABELS[$o->status] ?? $o->status,
            'currency' => $o->currency,
            'subtotal' => $o->subtotal,
            'discount_total' => $o->discount_total,
            'total' => $o->total,
            'coupon_code' => $o->coupon_code,
            'items_count' => (int) ($o->items_count ?? 0),
            'design' => $o->design ? ['id' => $o->design->id, 'name' => $o->design->name, 'slug' => $o->design->slug] : null,
            'customer' => $o->customer ? ['id' => $o->customer->id, 'name' => $o->customer->name, 'email' => $o->customer->email] : null,
            'payment' => $p ? ['gateway' => $p->gateway, 'status' => $p->status, 'method' => $p->method, 'reference' => $p->payer_reference] : null,
            'invitation' => $o->invitation ? ['id' => $o->invitation->id, 'slug' => $o->invitation->slug, 'lifecycle' => $o->invitation->lifecycle] : null,
            'placed_at' => ($o->placed_at ?? $o->created_at)?->toIso8601String(),
            'paid_at' => $o->paid_at?->toIso8601String(),
            'created_at' => $o->created_at?->toIso8601String(),
        ];
    }
}
