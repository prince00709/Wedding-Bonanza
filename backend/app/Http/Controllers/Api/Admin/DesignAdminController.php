<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Addon;
use App\Models\AuditLog;
use App\Models\Order;
use App\Models\Theme;
use App\Services\Export\Exporter;
use App\Support\Admin\ListQuery;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\Response;

/**
 * The shop side of themes: pricing, availability, featured placement and add-on
 * packages. Price changes are versioned in design_price_history; existing orders
 * keep the prices captured on their own order_items rows.
 */
class DesignAdminController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $q = $this->filtered($request);
        ListQuery::sort($q, $request, [
            'sort_order' => 'themes.sort_order', 'name' => 'themes.name', 'price' => 'themes.price',
            'sales' => 'paid_orders', 'revenue' => 'revenue',
        ], 'sort_order', 'asc');

        $themes = $q->get();
        $last = DB::table('design_price_history')
            ->whereIn('id', DB::table('design_price_history')->selectRaw('MAX(id)')->whereIn('theme_id', $themes->pluck('id'))->groupBy('theme_id'))
            ->get(['theme_id', 'old_price', 'created_at'])->keyBy('theme_id');

        return response()->json([
            'data' => $themes->map(fn (Theme $t) => $this->row($t, $last[$t->id] ?? null))->values(),
            'meta' => [
                'categories' => Theme::query()->whereNotNull('category')->distinct()->orderBy('category')->pluck('category'),
                'summary' => [
                    'total' => Theme::count(),
                    'on_sale' => Theme::query()->where('status', 'published')->where('is_purchasable', true)->count(),
                    'featured' => Theme::query()->where('featured', true)->count(),
                    'avg_price' => (int) round((float) Theme::query()->where('is_purchasable', true)->avg('price')),
                ],
            ],
        ]);
    }

    public function export(Request $request, Exporter $exporter): Response
    {
        $q = $this->filtered($request)->orderBy('sort_order');
        if ($ids = ListQuery::ids($request)) {
            $q->whereIn('themes.id', $ids);
        }

        return $exporter->download((string) $request->input('format', 'xlsx'), 'Designs and pricing', [
            'name' => ['Design'],
            'slug' => ['Slug'],
            'category' => ['Category'],
            'status' => ['Status'],
            'on_sale' => ['On sale'],
            'featured' => ['Featured'],
            'price' => ['Price', 'money'],
            'compare' => ['Compare-at', 'money'],
            'orders' => ['Paid orders', 'number'],
            'revenue' => ['Revenue', 'money'],
        ], $q, fn (Theme $t) => [
            'name' => $t->name, 'slug' => $t->slug, 'category' => $t->category, 'status' => ucfirst($t->status),
            'on_sale' => (bool) $t->is_purchasable, 'featured' => (bool) $t->featured, 'price' => $t->price,
            'compare' => $t->compare_at_price, 'orders' => (int) $t->paid_orders, 'revenue' => (int) $t->revenue,
        ]);
    }

    public function bulk(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1', 'max:100'],
            'ids.*' => ['integer', 'exists:themes,id'],
            'action' => ['required', 'in:publish,unpublish,feature,unfeature,on_sale,off_sale'],
        ]);
        $patch = match ($data['action']) {
            'publish' => ['status' => 'published'],
            'unpublish' => ['status' => 'draft'],
            'feature' => ['featured' => true],
            'unfeature' => ['featured' => false],
            'on_sale' => ['is_purchasable' => true],
            'off_sale' => ['is_purchasable' => false],
        };
        $count = Theme::query()->whereIn('id', $data['ids'])->update($patch);
        AuditLog::record($request->user()->id, 'design.bulk_'.$data['action'], Theme::class, null, ['ids' => $data['ids']], $request->ip());

        return response()->json(['data' => ['done' => $count], 'message' => $count.' '.Str::plural('design', $count).' updated']);
    }

    public function priceHistory(int $id): JsonResponse
    {
        Theme::findOrFail($id);

        return response()->json(['data' => DB::table('design_price_history')
            ->leftJoin('users', 'users.id', '=', 'design_price_history.changed_by')
            ->where('theme_id', $id)->orderByDesc('design_price_history.id')->limit(50)
            ->get(['design_price_history.id', 'old_price', 'new_price', 'users.name as changed_by', 'design_price_history.created_at'])
            ->map(fn ($r) => [...(array) $r, 'created_at' => $r->created_at ? \Illuminate\Support\Carbon::parse($r->created_at)->toIso8601String() : null])]);
    }

    /* ——— Add-on packages ——— */

    public function addons(): JsonResponse
    {
        $usage = DB::table('order_items')->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->whereIn('orders.status', [Order::PAID, Order::FULFILLED])->whereNotNull('addon_id')
            ->selectRaw('addon_id, COUNT(*) c, SUM(order_items.total) t')->groupBy('addon_id')->get()->keyBy('addon_id');

        return response()->json(['data' => Addon::query()->orderBy('sort_order')->orderBy('id')->get()->map(fn (Addon $a) => [
            'id' => $a->id, 'key' => $a->key, 'name' => $a->name, 'description' => $a->description, 'price' => $a->price,
            'is_active' => (bool) $a->is_active, 'sort_order' => $a->sort_order,
            'sold' => (int) ($usage[$a->id]->c ?? 0), 'revenue' => (int) ($usage[$a->id]->t ?? 0),
        ])]);
    }

    public function saveAddon(Request $request, ?int $id = null): JsonResponse
    {
        $addon = $id ? Addon::findOrFail($id) : new Addon;
        $data = $request->validate([
            'key' => [$id ? 'sometimes' : 'required', 'string', 'max:40', 'alpha_dash', Rule::unique('addons', 'key')->ignore($id)],
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:255'],
            'price' => ['required', 'integer', 'min:0', 'max:100000000'],
            'is_active' => ['boolean'],
            'sort_order' => ['integer', 'min:0'],
        ]);
        if ($id) {
            unset($data['key']);
        }
        $addon->fill($data)->save();
        AuditLog::record($request->user()->id, $id ? 'addon.update' : 'addon.create', Addon::class, $addon->id, ['price' => $addon->price], $request->ip());

        return response()->json(['data' => $addon->fresh(), 'message' => 'Package saved'], $id ? 200 : 201);
    }

    public function deleteAddon(Request $request, int $id): JsonResponse
    {
        $addon = Addon::findOrFail($id);
        $used = DB::table('order_items')->where('addon_id', $id)->exists();
        $used ? $addon->update(['is_active' => false]) : $addon->delete();
        AuditLog::record($request->user()->id, 'addon.delete', Addon::class, $id, ['soft' => $used], $request->ip());

        return response()->json(['message' => $used ? 'This package was bought before, so it was switched off instead of deleted.' : 'Package deleted']);
    }

    private function filtered(Request $request): Builder
    {
        $paid = [Order::PAID, Order::FULFILLED];
        $q = Theme::query()
            ->withCount(['orders as paid_orders' => fn ($o) => $o->whereIn('status', $paid), 'invitations'])
            ->withSum(['orders as revenue' => fn ($o) => $o->whereIn('status', $paid)], 'total')
            ->with('demoInvitation:id,slug');

        if ($search = trim($request->string('q')->toString())) {
            $like = ListQuery::like($search);
            $q->where(fn ($w) => $w->where('themes.name', 'like', $like)->orWhere('themes.slug', 'like', $like)->orWhere('themes.tagline', 'like', $like));
        }
        foreach (['status', 'category'] as $f) {
            if ($v = $request->string($f)->toString()) {
                $q->where('themes.'.$f, $v);
            }
        }
        foreach (['featured', 'is_purchasable'] as $f) {
            if ($request->filled($f)) {
                $q->where('themes.'.$f, $request->boolean($f));
            }
        }

        return $q;
    }

    private function row(Theme $t, ?object $last): array
    {
        return [
            ...$t->toStoreArray(),
            'status' => $t->status,
            'sort_order' => $t->sort_order,
            'paid_orders' => (int) ($t->paid_orders ?? 0),
            'revenue' => (int) ($t->revenue ?? 0),
            'invitations_count' => (int) ($t->invitations_count ?? 0),
            'last_price_change' => $last ? ['old_price' => $last->old_price, 'at' => \Illuminate\Support\Carbon::parse($last->created_at)->toIso8601String()] : null,
        ];
    }
}
