<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Customer;
use App\Models\Invitation;
use App\Models\Order;
use App\Models\SupportMessage;
use App\Services\Export\Exporter;
use App\Support\Admin\ListQuery;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CustomerAdminController extends Controller
{
    private const SORTS = [
        'created_at' => 'customers.created_at',
        'name' => 'customers.name',
        'last_login_at' => 'customers.last_login_at',
        'total_spent' => 'total_spent',
        'orders_count' => 'orders_count',
    ];

    public function index(Request $request): JsonResponse
    {
        $query = $this->filtered($request);
        ListQuery::sort($query, $request, self::SORTS, 'created_at');

        $statusCounts = Customer::query()->selectRaw('status, COUNT(*) c')->groupBy('status')->pluck('c', 'status');

        return response()->json(ListQuery::paginate($query, $request, fn (Customer $c) => $this->row($c), 25, 100, [
            'counts' => ['all' => (int) $statusCounts->sum(), ...$statusCounts->map(fn ($c) => (int) $c)->all()],
            'summary' => [
                'new_30d' => Customer::query()->where('created_at', '>=', now()->subDays(30))->count(),
                'buyers' => Customer::query()->whereHas('orders', fn ($o) => $o->whereIn('status', [Order::PAID, Order::FULFILLED]))->count(),
                'active_30d' => Customer::query()->where('last_login_at', '>=', now()->subDays(30))->count(),
            ],
        ]));
    }

    public function show(int $id): JsonResponse
    {
        $c = Customer::query()->withCount(['orders', 'invitations', 'orders as paid_orders_count' => fn ($o) => $o->whereIn('status', [Order::PAID, Order::FULFILLED])])
            ->withSum(['orders as total_spent' => fn ($o) => $o->whereIn('status', [Order::PAID, Order::FULFILLED])], 'total')
            ->findOrFail($id);

        $orders = $c->orders()->with(['design:id,name', 'payments'])->limit(50)->get();
        $invitations = $c->invitations()->with('catalogTheme:id,name')->withCount('rsvps')->limit(50)->get();
        $tickets = SupportMessage::query()->where(fn ($q) => $q->where('customer_id', $c->id)->orWhere('email', $c->email))->latest('id')->limit(20)->get();

        return response()->json(['data' => [
            ...$this->row($c),
            'orders' => $orders->map(fn (Order $o) => [
                'number' => $o->number, 'status' => $o->status, 'status_label' => OrderAdminController::STATUS_LABELS[$o->status] ?? $o->status,
                'total' => $o->total, 'design' => $o->design?->name, 'gateway' => $o->payments->first()?->gateway,
                'placed_at' => ($o->placed_at ?? $o->created_at)?->toIso8601String(), 'paid_at' => $o->paid_at?->toIso8601String(),
            ]),
            'invitations' => $invitations->map(fn (Invitation $i) => [
                'id' => $i->id, 'title' => $i->title, 'slug' => $i->slug, 'status' => $i->status, 'lifecycle' => $i->lifecycle,
                'theme' => $i->catalogTheme?->name, 'rsvps' => $i->rsvps_count, 'created_at' => $i->created_at?->toIso8601String(),
            ]),
            'tickets' => $tickets->map(fn (SupportMessage $t) => ['id' => $t->id, 'ticket' => $t->ticketNumber(), 'subject' => $t->subject, 'status' => $t->status, 'at' => $t->created_at?->toIso8601String()]),
            'timeline' => $this->timeline($c, $orders, $invitations, $tickets),
        ]]);
    }

    public function export(Request $request, Exporter $exporter): Response
    {
        $query = $this->filtered($request);
        if ($ids = ListQuery::ids($request)) {
            $query->whereIn('customers.id', $ids);
        }
        ListQuery::sort($query, $request, self::SORTS, 'created_at');
        AuditLog::record($request->user()->id, 'customer.export', null, null, ['format' => $request->input('format'), 'ids' => count($ids)], $request->ip());

        return $exporter->download((string) $request->input('format', 'xlsx'), 'Customers', [
            'id' => ['ID', 'number'],
            'name' => ['Name'],
            'email' => ['Email'],
            'phone' => ['Phone'],
            'status' => ['Status'],
            'verified' => ['Email verified'],
            'orders' => ['Orders', 'number'],
            'paid' => ['Paid orders', 'number'],
            'spent' => ['Total spent', 'money'],
            'invitations' => ['Invitations', 'number'],
            'created_at' => ['Registered', 'datetime'],
            'last_login_at' => ['Last login', 'datetime'],
        ], $query, fn (Customer $c) => [
            'id' => $c->id,
            'name' => $c->name,
            'email' => $c->email,
            'phone' => $c->phone,
            'status' => ucfirst($c->status ?? 'active'),
            'verified' => $c->email_verified_at !== null,
            'orders' => $c->orders_count,
            'paid' => $c->paid_orders_count,
            'spent' => (int) $c->total_spent,
            'invitations' => $c->invitations_count,
            'created_at' => $c->created_at,
            'last_login_at' => $c->last_login_at,
        ], array_values(array_filter([
            $request->filled('q') ? 'Search: '.$request->input('q') : null,
            $request->filled('status') ? 'Status: '.$request->input('status') : null,
            $request->filled('from') ? 'Registered from: '.$request->input('from') : null,
            $request->filled('to') ? 'Registered to: '.$request->input('to') : null,
            $request->filled('orders') ? 'Orders: '.$request->input('orders') : null,
            $request->filled('activity') ? 'Activity: '.$request->input('activity') : null,
        ])));
    }

    private function timeline(Customer $c, $orders, $invitations, $tickets): array
    {
        $items = [['at' => $c->created_at?->toIso8601String(), 'title' => 'Registered', 'detail' => $c->email, 'tone' => 'info']];
        if ($c->email_verified_at) {
            $items[] = ['at' => $c->email_verified_at->toIso8601String(), 'title' => 'Email verified', 'detail' => null, 'tone' => 'ok'];
        }
        foreach ($orders as $o) {
            $items[] = ['at' => ($o->placed_at ?? $o->created_at)?->toIso8601String(), 'title' => 'Placed order '.$o->number, 'detail' => $o->design?->name, 'tone' => 'muted'];
            if ($o->paid_at) {
                $items[] = ['at' => $o->paid_at->toIso8601String(), 'title' => 'Paid order '.$o->number, 'detail' => null, 'tone' => 'ok'];
            }
        }
        foreach ($invitations as $i) {
            $items[] = ['at' => $i->created_at?->toIso8601String(), 'title' => 'Invitation created', 'detail' => $i->title, 'tone' => 'muted'];
            if ($i->published_at) {
                $items[] = ['at' => $i->published_at->toIso8601String(), 'title' => 'Invitation went live', 'detail' => '/i/'.$i->slug, 'tone' => 'ok'];
            }
        }
        foreach ($tickets as $t) {
            $items[] = ['at' => $t->created_at?->toIso8601String(), 'title' => 'Contacted support', 'detail' => $t->subject, 'tone' => 'muted'];
        }
        AuditLog::query()->where('subject_type', Customer::class)->where('subject_id', $c->id)->with('user:id,name')->get()
            ->each(function (AuditLog $l) use (&$items) {
                $items[] = ['at' => $l->created_at?->toIso8601String(), 'title' => match ($l->action) {
                    'customer.suspended' => 'Account suspended',
                    'customer.active' => 'Account reactivated',
                    default => $l->action,
                }, 'detail' => $l->user?->name, 'tone' => $l->action === 'customer.suspended' ? 'bad' : 'info'];
            });
        if ($c->last_login_at) {
            $items[] = ['at' => $c->last_login_at->toIso8601String(), 'title' => 'Last signed in', 'detail' => null, 'tone' => 'muted'];
        }

        $items = array_values(array_filter($items, fn ($i) => $i['at']));
        usort($items, fn ($a, $b) => strcmp($b['at'], $a['at']));

        return $items;
    }

    private function filtered(Request $request): Builder
    {
        $paid = [Order::PAID, Order::FULFILLED];
        $q = Customer::query()
            ->withCount(['orders', 'invitations', 'orders as paid_orders_count' => fn ($o) => $o->whereIn('status', $paid)])
            ->withSum(['orders as total_spent' => fn ($o) => $o->whereIn('status', $paid)], 'total');

        if ($search = trim($request->string('q')->toString())) {
            $like = ListQuery::like($search);
            $q->where(function ($w) use ($search, $like) {
                $w->where('customers.name', 'like', $like)->orWhere('customers.email', 'like', $like)->orWhere('customers.phone', 'like', $like);
                if (ctype_digit($search)) {
                    $w->orWhere('customers.id', (int) $search);
                }
            });
        }
        if ($status = $request->string('status')->toString()) {
            $q->where('customers.status', $status);
        }
        if ($request->filled('verified')) {
            $request->boolean('verified') ? $q->whereNotNull('email_verified_at') : $q->whereNull('email_verified_at');
        }
        match ($request->string('orders')->toString()) {
            'none' => $q->doesntHave('orders'),
            'any' => $q->has('orders'),
            'paid' => $q->whereHas('orders', fn ($o) => $o->whereIn('status', $paid)),
            'repeat' => $q->whereHas('orders', fn ($o) => $o->whereIn('status', $paid), '>=', 2),
            default => null,
        };
        match ($request->string('activity')->toString()) {
            'active_7d' => $q->where('last_login_at', '>=', now()->subDays(7)),
            'active_30d' => $q->where('last_login_at', '>=', now()->subDays(30)),
            'dormant_90d' => $q->where(fn ($w) => $w->whereNull('last_login_at')->orWhere('last_login_at', '<', now()->subDays(90))),
            'never' => $q->whereNull('last_login_at'),
            default => null,
        };
        ListQuery::dateRange($q, $request, 'customers.created_at');

        return $q;
    }

    private function row(Customer $c): array
    {
        return [
            ...$c->toPublicArray(),
            'status' => $c->status ?? 'active',
            'orders_count' => (int) ($c->orders_count ?? 0),
            'paid_orders_count' => (int) ($c->paid_orders_count ?? 0),
            'total_spent' => (int) ($c->total_spent ?? 0),
            'invitations_count' => (int) ($c->invitations_count ?? 0),
            'last_login_at' => $c->last_login_at?->toIso8601String(),
        ];
    }
}
