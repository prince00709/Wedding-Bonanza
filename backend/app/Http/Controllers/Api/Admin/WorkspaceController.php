<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Middleware\EnsureAdminPermission;
use App\Http\Middleware\EnsureAdminRole;
use App\Models\Customer;
use App\Models\Invitation;
use App\Models\MediaAsset;
use App\Models\Order;
use App\Models\Payment;
use App\Models\SupportMessage;
use App\Models\Theme;
use App\Models\User;
use App\Support\Admin\ListQuery;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Cross-cutting studio endpoints: global search, notifications and the team list. */
class WorkspaceController extends Controller
{
    public function search(Request $request): JsonResponse
    {
        $term = trim($request->string('q')->toString());
        if (mb_strlen($term) < 2) {
            return response()->json(['data' => []]);
        }
        $like = ListQuery::like($term);
        $can = fn (string $p) => EnsureAdminPermission::can($request->user()->role, $p);
        $groups = [];

        if ($can('invitations')) {
            $groups[] = ['type' => 'invitations', 'label' => 'Invitations', 'items' => Invitation::query()
                ->where(fn ($w) => $w->where('title', 'like', $like)->orWhere('slug', 'like', $like)->when(ctype_digit($term), fn ($x) => $x->orWhere('id', (int) $term)))
                ->latest('id')->limit(5)->get(['id', 'title', 'slug', 'status'])
                ->map(fn ($i) => ['title' => $i->title, 'subtitle' => '/invite/'.$i->slug.' · '.$i->status, 'link' => '/admin/invitations/'.$i->id])];
        }
        if ($can('sales')) {
            $groups[] = ['type' => 'orders', 'label' => 'Orders', 'items' => Order::query()->with('customer:id,name,email')
                ->where(fn ($w) => $w->where('number', 'like', $like)->orWhereHas('customer', fn ($c) => $c->where('email', 'like', $like)->orWhere('name', 'like', $like)))
                ->latest('id')->limit(5)->get()
                ->map(fn ($o) => ['title' => $o->number, 'subtitle' => ($o->customer?->name ?? '—').' · '.(OrderAdminController::STATUS_LABELS[$o->status] ?? $o->status), 'link' => '/admin/orders?order='.$o->number])];
        }
        if ($can('customers')) {
            $groups[] = ['type' => 'customers', 'label' => 'Customers', 'items' => Customer::query()
                ->where(fn ($w) => $w->where('name', 'like', $like)->orWhere('email', 'like', $like)->orWhere('phone', 'like', $like))
                ->latest('id')->limit(5)->get(['id', 'name', 'email'])
                ->map(fn ($c) => ['title' => $c->name, 'subtitle' => $c->email, 'link' => '/admin/customers?customer='.$c->id])];
        }
        if ($can('catalog')) {
            $groups[] = ['type' => 'themes', 'label' => 'Themes', 'items' => Theme::query()
                ->where(fn ($w) => $w->where('name', 'like', $like)->orWhere('slug', 'like', $like))->limit(5)->get(['id', 'name', 'status'])
                ->map(fn ($t) => ['title' => $t->name, 'subtitle' => ucfirst($t->status), 'link' => '/admin/themes?theme='.$t->id])];
        }
        if ($can('support')) {
            $groups[] = ['type' => 'support', 'label' => 'Support', 'items' => SupportMessage::query()
                ->where(fn ($w) => $w->where('subject', 'like', $like)->orWhere('email', 'like', $like)->orWhere('name', 'like', $like))
                ->latest('id')->limit(5)->get()
                ->map(fn ($m) => ['title' => $m->subject, 'subtitle' => $m->ticketNumber().' · '.$m->name, 'link' => '/admin/support?ticket='.$m->id])];
        }
        if ($can('content') || $can('catalog')) {
            $groups[] = ['type' => 'media', 'label' => 'Media', 'items' => MediaAsset::query()
                ->where(fn ($w) => $w->where('name', 'like', $like)->orWhere('original_name', 'like', $like))->latest('id')->limit(5)->get()
                ->map(fn ($a) => ['title' => $a->name, 'subtitle' => strtoupper($a->extension()).' · '.$a->folder, 'link' => '/admin/media?asset='.$a->id, 'thumb' => $a->thumbUrl()])];
        }

        return response()->json(['data' => array_values(array_filter($groups, fn ($g) => count($g['items']) > 0))]);
    }

    public function notifications(Request $request): JsonResponse
    {
        $can = fn (string $p) => EnsureAdminPermission::can($request->user()->role, $p);
        $items = [];

        if ($can('sales')) {
            Order::query()->where('status', Order::AWAITING)->with('customer:id,name')->latest('id')->limit(10)->get()
                ->each(function ($o) use (&$items) {
                    $items[] = ['id' => 'order-'.$o->id, 'type' => 'payment', 'tone' => 'wait', 'title' => 'Verify payment for '.$o->number,
                        'body' => ($o->customer?->name ?? 'A customer').' sent manual payment details.', 'link' => '/admin/orders?order='.$o->number, 'at' => ($o->updated_at)?->toIso8601String()];
                });
            Payment::query()->where('status', 'failed')->where('updated_at', '>=', now()->subDays(3))->with('order:id,number')->latest('id')->limit(5)->get()
                ->each(function ($p) use (&$items) {
                    $items[] = ['id' => 'payfail-'.$p->id, 'type' => 'payment_failed', 'tone' => 'bad', 'title' => 'Payment failed on '.($p->order?->number ?? 'an order'),
                        'body' => $p->failure_reason ?: ucfirst($p->gateway).' reported a failure.', 'link' => $p->order ? '/admin/orders?order='.$p->order->number : '/admin/orders', 'at' => $p->updated_at?->toIso8601String()];
                });
        }
        if ($can('support')) {
            SupportMessage::query()->where('status', 'open')->where(fn ($q) => $q->whereNull('assigned_to')->orWhere('assigned_to', $request->user()->id))
                ->latest('id')->limit(10)->get()
                ->each(function ($m) use (&$items) {
                    $items[] = ['id' => 'ticket-'.$m->id, 'type' => 'support', 'tone' => in_array($m->priority, ['high', 'urgent'], true) ? 'bad' : 'info', 'title' => $m->subject,
                        'body' => $m->ticketNumber().' from '.$m->name, 'link' => '/admin/support?ticket='.$m->id, 'at' => $m->created_at?->toIso8601String()];
                });
        }

        usort($items, fn ($a, $b) => strcmp((string) $b['at'], (string) $a['at']));

        return response()->json(['data' => ['items' => array_slice($items, 0, 20), 'count' => count($items)]]);
    }

    public function team(): JsonResponse
    {
        return response()->json(['data' => User::query()->whereIn('role', EnsureAdminRole::ALLOWED_ROLES)->orderBy('name')->get(['id', 'name', 'role'])
            ->map(fn ($u) => ['id' => $u->id, 'name' => $u->name, 'role' => $u->role, 'can_support' => EnsureAdminPermission::can($u->role, 'support')])]);
    }
}
