<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Middleware\EnsureAdminPermission;
use App\Models\Coupon;
use App\Models\CouponRedemption;
use App\Models\Customer;
use App\Models\Invitation;
use App\Models\MediaAsset;
use App\Models\Order;
use App\Models\Rsvp;
use App\Models\SiteSetting;
use App\Models\SupportMessage;
use App\Models\Theme;
use App\Support\Admin\ListQuery;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    /** @return array{0: CarbonImmutable, 1: CarbonImmutable, 2: string} */
    public static function range(Request $request): array
    {
        $now = CarbonImmutable::now();
        $preset = $request->string('range')->toString() ?: ($request->filled('from') || $request->filled('to') ? 'custom' : '30d');

        [$from, $to] = match ($preset) {
            'today' => [$now->startOfDay(), $now->endOfDay()],
            '7d' => [$now->subDays(6)->startOfDay(), $now->endOfDay()],
            'this_month' => [$now->startOfMonth(), $now->endOfDay()],
            'last_month' => [$now->subMonthNoOverflow()->startOfMonth(), $now->subMonthNoOverflow()->endOfMonth()],
            '90d' => [$now->subDays(89)->startOfDay(), $now->endOfDay()],
            '12m' => [$now->subMonths(11)->startOfMonth(), $now->endOfDay()],
            'custom' => [
                ($f = ListQuery::date((string) $request->input('from'))) ? CarbonImmutable::instance($f)->startOfDay() : $now->subDays(29)->startOfDay(),
                ($t = ListQuery::date((string) $request->input('to'))) ? CarbonImmutable::instance($t)->endOfDay() : $now->endOfDay(),
            ],
            default => [$now->subDays(29)->startOfDay(), $now->endOfDay()],
        };
        if ($from->greaterThan($to)) {
            [$from, $to] = [$to->startOfDay(), $from->endOfDay()];
        }
        if ($from->diffInDays($to) > 731) {
            $from = $to->subDays(731)->startOfDay();
        }

        return [$from, $to, $preset];
    }

    /** Buckets: day up to 92 days, week up to ~1 year, then month. */
    public static function bucket(CarbonImmutable $from, CarbonImmutable $to, ?string $preset = null): string
    {
        if ($preset === '12m') {
            return 'month';
        }
        $days = $from->diffInDays($to);

        return $days <= 92 ? 'day' : ($days <= 370 ? 'week' : 'month');
    }

    public static function bucketSql(string $column, string $bucket): string
    {
        $isSqlite = DB::connection()->getDriverName() === 'sqlite';

        return match ($bucket) {
            'month' => $isSqlite ? "strftime('%Y-%m-01', {$column})" : "DATE_FORMAT({$column}, '%Y-%m-01')",
            'week' => $isSqlite ? "date({$column}, 'weekday 1', '-7 days')" : "DATE(DATE_SUB({$column}, INTERVAL WEEKDAY({$column}) DAY))",
            default => "DATE({$column})",
        };
    }

    /** @return list<array<string, mixed>> one entry per bucket, filled by $values($key) */
    public static function fill(CarbonImmutable $from, CarbonImmutable $to, callable $values, ?string $bucket = null): array
    {
        $bucket ??= self::bucket($from, $to);
        $cursor = match ($bucket) {
            'month' => $from->startOfMonth(),
            'week' => $from->startOfWeek(),
            default => $from->startOfDay(),
        };
        $out = [];
        while ($cursor->lessThanOrEqualTo($to)) {
            $key = $cursor->toDateString();
            $out[] = ['date' => $key, ...$values($key)];
            $cursor = match ($bucket) {
                'month' => $cursor->addMonth(),
                'week' => $cursor->addWeek(),
                default => $cursor->addDay(),
            };
        }

        return $out;
    }

    public function index(Request $request): JsonResponse
    {
        [$from, $to, $preset] = self::range($request);
        $span = $from->diffInSeconds($to);
        $prevFrom = $from->subSeconds($span + 1);
        $prevTo = $from->subSecond();
        $bucket = self::bucket($from, $to, $preset);
        $role = $request->user()->role;
        $can = fn (string $perm) => EnsureAdminPermission::can($role, $perm);
        $paid = [Order::PAID, Order::FULFILLED];

        $invByStatus = Invitation::query()->selectRaw('status, COUNT(*) c')->groupBy('status')->pluck('c', 'status');
        $data = [
            'range' => ['preset' => $preset, 'from' => $from->toDateString(), 'to' => $to->toDateString(), 'bucket' => $bucket],
            'site_status' => SiteSetting::current()->status,
            'kpis' => [
                'invitations' => (int) $invByStatus->sum(),
                'published' => (int) ($invByStatus['published'] ?? 0),
                'drafts' => (int) ($invByStatus['draft'] ?? 0),
                'archived' => (int) ($invByStatus['archived'] ?? 0),
                'invitations_new' => Invitation::query()->whereBetween('created_at', [$from, $to])->count(),
                'invitations_new_prev' => Invitation::query()->whereBetween('created_at', [$prevFrom, $prevTo])->count(),
                'rsvps' => Rsvp::count(),
                'attending' => Rsvp::where('attendance', 'attending')->count(),
                'active_themes' => Theme::query()->where('status', 'published')->count(),
                'themes' => Theme::count(),
                'media' => MediaAsset::count(),
                'media_bytes' => (int) MediaAsset::sum('size'),
            ],
        ];

        $invDaily = Invitation::query()->whereBetween('created_at', [$from, $to])
            ->selectRaw(self::bucketSql('created_at', $bucket).' b, COUNT(*) c')->groupBy('b')->pluck('c', 'b');
        $revDaily = collect();
        $ordDaily = collect();

        if ($can('sales')) {
            $orderStatus = Order::query()->selectRaw('status, COUNT(*) c')->groupBy('status')->pluck('c', 'status');
            $revenue = (int) Order::query()->whereIn('status', $paid)->whereBetween('paid_at', [$from, $to])->sum('total');
            $revenuePrev = (int) Order::query()->whereIn('status', $paid)->whereBetween('paid_at', [$prevFrom, $prevTo])->sum('total');
            $ordersRange = Order::query()->whereBetween('created_at', [$from, $to])->count();
            $redemptions = CouponRedemption::query()->whereBetween('created_at', [$from, $to]);

            $data['kpis'] += [
                'revenue' => $revenue,
                'revenue_prev' => $revenuePrev,
                'revenue_all' => (int) Order::query()->whereIn('status', $paid)->sum('total'),
                'orders' => (int) $orderStatus->sum(),
                'orders_range' => $ordersRange,
                'orders_range_prev' => Order::query()->whereBetween('created_at', [$prevFrom, $prevTo])->count(),
                'orders_pending' => (int) (($orderStatus[Order::PENDING] ?? 0) + ($orderStatus[Order::AWAITING] ?? 0)),
                'orders_awaiting' => (int) ($orderStatus[Order::AWAITING] ?? 0),
                'orders_completed' => (int) (($orderStatus[Order::FULFILLED] ?? 0) + ($orderStatus[Order::PAID] ?? 0)),
                'orders_failed' => (int) (($orderStatus[Order::FAILED] ?? 0) + ($orderStatus[Order::CANCELLED] ?? 0) + ($orderStatus[Order::REFUNDED] ?? 0)),
                'coupons_active' => Coupon::query()->where('is_active', true)->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>=', now()))->count(),
                'coupon_uses' => (clone $redemptions)->count(),
                'coupon_discount' => (int) (clone $redemptions)->sum('amount'),
            ];

            $daily = Order::query()->whereIn('status', $paid)->whereBetween('paid_at', [$from, $to])
                ->selectRaw(self::bucketSql('paid_at', $bucket).' b, SUM(total) r')->groupBy('b')->pluck('r', 'b');
            $revDaily = $daily;
            $ordDaily = Order::query()->whereBetween('created_at', [$from, $to])
                ->selectRaw(self::bucketSql('created_at', $bucket).' b, COUNT(*) c')->groupBy('b')->pluck('c', 'b');

            $data['recent_orders'] = Order::query()->with(['customer:id,name,email', 'design:id,name'])->latest('id')->limit(6)->get()
                ->map(fn (Order $o) => [
                    'number' => $o->number, 'status' => $o->status, 'status_label' => OrderAdminController::STATUS_LABELS[$o->status] ?? $o->status,
                    'total' => $o->total, 'customer' => $o->customer?->name, 'design' => $o->design?->name,
                    'at' => ($o->placed_at ?? $o->created_at)?->toIso8601String(),
                ]);
            $data['top_designs'] = Order::query()->whereIn('orders.status', $paid)->whereBetween('orders.paid_at', [$from, $to])
                ->join('themes', 'themes.id', '=', 'orders.theme_id')
                ->selectRaw('themes.id, themes.name, themes.slug, COUNT(*) orders, SUM(orders.total) revenue')
                ->groupBy('themes.id', 'themes.name', 'themes.slug')->orderByDesc('revenue')->limit(5)->get()
                ->map(fn ($r) => ['id' => $r->id, 'name' => $r->name, 'slug' => $r->slug, 'orders' => (int) $r->orders, 'revenue' => (int) $r->revenue]);
            $data['order_status'] = $orderStatus->map(fn ($c, $s) => ['status' => $s, 'label' => OrderAdminController::STATUS_LABELS[$s] ?? $s, 'count' => (int) $c])->values();
        }

        if ($can('customers')) {
            $data['kpis'] += [
                'customers' => Customer::count(),
                'customers_new' => Customer::query()->whereBetween('created_at', [$from, $to])->count(),
                'customers_new_prev' => Customer::query()->whereBetween('created_at', [$prevFrom, $prevTo])->count(),
            ];
            $data['recent_customers'] = Customer::query()->withCount('orders')->latest('id')->limit(6)->get()
                ->map(fn (Customer $c) => ['id' => $c->id, 'name' => $c->name, 'email' => $c->email, 'orders' => $c->orders_count, 'at' => $c->created_at?->toIso8601String()]);
        }

        if ($can('support')) {
            $support = SupportMessage::query()->selectRaw('status, COUNT(*) c')->groupBy('status')->pluck('c', 'status');
            $data['kpis'] += [
                'support_open' => (int) ($support['open'] ?? 0),
                'support_pending' => (int) ($support['pending'] ?? 0),
                'support_resolved' => (int) (($support['resolved'] ?? 0) + ($support['closed'] ?? 0)),
                'support_new' => SupportMessage::query()->whereBetween('created_at', [$from, $to])->count(),
            ];
            $data['recent_support'] = SupportMessage::query()->latest('id')->limit(5)->get()
                ->map(fn (SupportMessage $m) => ['id' => $m->id, 'ticket' => $m->ticketNumber(), 'subject' => $m->subject, 'name' => $m->name, 'status' => $m->status, 'priority' => $m->priority, 'at' => $m->created_at?->toIso8601String()]);
        }

        if ($can('invitations')) {
            $data['recent_invitations'] = Invitation::query()->with(['catalogTheme:id,name', 'customer:id,name'])->latest('id')->limit(6)->get()
                ->map(fn (Invitation $i) => ['id' => $i->id, 'title' => $i->title, 'slug' => $i->slug, 'status' => $i->status, 'theme' => $i->catalogTheme?->name, 'customer' => $i->customer?->name, 'at' => $i->created_at?->toIso8601String()]);
        }

        $data['popular_themes'] = Theme::query()->withCount('invitations')
            ->withCount(['orders as paid_orders' => fn ($o) => $o->whereIn('status', $paid)])
            ->orderByDesc('invitations_count')->limit(5)->get()
            ->map(fn (Theme $t) => ['id' => $t->id, 'name' => $t->name, 'slug' => $t->slug, 'status' => $t->status, 'invitations' => $t->invitations_count, 'orders' => $t->paid_orders, 'image' => $t->art['card'] ?? $t->preview_image]);

        $data['series'] = self::fill($from, $to, fn ($key) => [
            'revenue' => (int) ($revDaily[$key] ?? 0),
            'orders' => (int) ($ordDaily[$key] ?? 0),
            'invitations' => (int) ($invDaily[$key] ?? 0),
        ], $bucket);

        return response()->json(['data' => $data, 'message' => 'Dashboard stats']);
    }
}
