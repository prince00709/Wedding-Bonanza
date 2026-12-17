<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Coupon;
use App\Models\CouponRedemption;
use App\Models\Theme;
use App\Services\Export\Exporter;
use App\Support\Admin\ListQuery;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\Response;

class CouponAdminController extends Controller
{
    private const SORTS = [
        'created_at' => 'coupons.created_at', 'code' => 'coupons.code', 'used' => 'coupons.used_count',
        'ends_at' => 'coupons.ends_at', 'discount' => 'discount_given',
    ];

    public function index(Request $request): JsonResponse
    {
        $q = $this->filtered($request);
        ListQuery::sort($q, $request, self::SORTS, 'created_at');
        $themes = Theme::query()->pluck('name', 'id');

        return response()->json(ListQuery::paginate($q, $request, fn (Coupon $c) => $this->row($c, $themes), 25, 100, [
            'counts' => collect(['active', 'scheduled', 'expired', 'exhausted', 'inactive'])
                ->mapWithKeys(fn ($s) => [$s => $this->state(Coupon::query(), $s)->count()])->all(),
        ]));
    }

    public function stats(Request $request): JsonResponse
    {
        [$from, $to] = DashboardController::range($request);
        $bucket = DashboardController::bucket($from, $to);
        $range = CouponRedemption::query()->whereBetween('created_at', [$from, $to]);
        $daily = (clone $range)->selectRaw(DashboardController::bucketSql('created_at', $bucket).' b, COUNT(*) c, SUM(amount) a')->groupBy('b')->get()->keyBy('b');

        return response()->json(['data' => [
            'redemptions' => (clone $range)->count(),
            'discount' => (int) (clone $range)->sum('amount'),
            'customers' => (clone $range)->distinct('customer_id')->count('customer_id'),
            'all_time_discount' => (int) CouponRedemption::sum('amount'),
            'top' => CouponRedemption::query()->whereBetween('coupon_redemptions.created_at', [$from, $to])
                ->join('coupons', 'coupons.id', '=', 'coupon_redemptions.coupon_id')
                ->selectRaw('coupons.id, coupons.code, COUNT(*) uses, SUM(coupon_redemptions.amount) discount')
                ->groupBy('coupons.id', 'coupons.code')->orderByDesc('uses')->limit(5)->get(),
            'series' => DashboardController::fill($from, $to, fn ($k) => [
                'uses' => (int) ($daily[$k]->c ?? 0),
                'discount' => (int) ($daily[$k]->a ?? 0),
            ], $bucket),
        ]]);
    }

    public function show(int $id): JsonResponse
    {
        $coupon = $this->filtered(new Request)->findOrFail($id);
        $redemptions = CouponRedemption::query()->where('coupon_id', $id)->with(['order:id,number,total,status', 'customer:id,name,email'])->latest('id')->limit(100)->get();

        return response()->json(['data' => [
            ...$this->row($coupon, Theme::query()->pluck('name', 'id')),
            'redemptions' => $redemptions->map(fn (CouponRedemption $r) => [
                'id' => $r->id, 'amount' => $r->amount, 'order' => $r->order?->number, 'order_total' => $r->order?->total,
                'customer' => $r->customer?->name, 'email' => $r->customer?->email, 'at' => $r->created_at?->toIso8601String(),
            ]),
        ]]);
    }

    public function save(Request $request, ?int $id = null): JsonResponse
    {
        $data = $request->validate([
            'code' => ['required', 'string', 'max:40', 'alpha_dash', Rule::unique('coupons', 'code')->ignore($id)],
            'description' => ['nullable', 'string', 'max:255'],
            'type' => ['required', 'in:percent,fixed'],
            'value' => ['required', 'integer', 'min:1'],
            'min_subtotal' => ['nullable', 'integer', 'min:0'],
            'max_discount' => ['nullable', 'integer', 'min:1'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
            'usage_limit' => ['nullable', 'integer', 'min:1'],
            'per_customer_limit' => ['nullable', 'integer', 'min:1'],
            'theme_ids' => ['nullable', 'array', 'max:50'],
            'theme_ids.*' => ['integer', 'exists:themes,id'],
            'is_active' => ['boolean'],
        ]);
        $data['code'] = strtoupper($data['code']);
        $data['min_subtotal'] ??= 0;
        $data['theme_ids'] = array_values(array_unique(array_map('intval', $data['theme_ids'] ?? []))) ?: null;
        if ($data['type'] === 'percent' && $data['value'] > 100) {
            return response()->json(['message' => 'A percentage cannot be over 100.', 'errors' => ['value' => ['A percentage cannot be over 100.']]], 422);
        }
        if (! empty($data['ends_at'])) {
            $data['ends_at'] = \Illuminate\Support\Carbon::parse($data['ends_at'])->endOfDay();
        }

        $coupon = $id ? tap(Coupon::findOrFail($id))->update($data) : Coupon::create($data);
        AuditLog::record($request->user()->id, $id ? 'coupon.update' : 'coupon.create', Coupon::class, $coupon->id, ['code' => $coupon->code], $request->ip());

        return response()->json(['data' => $this->row($this->filtered(new Request)->find($coupon->id), Theme::query()->pluck('name', 'id')), 'message' => 'Coupon saved'], $id ? 200 : 201);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $coupon = Coupon::findOrFail($id);
        $used = $coupon->redemptions()->exists();
        $used ? $coupon->update(['is_active' => false]) : $coupon->delete();
        AuditLog::record($request->user()->id, 'coupon.delete', Coupon::class, $id, ['soft' => $used], $request->ip());

        return response()->json(['message' => $used ? 'This coupon was used before, so it was switched off to keep order history intact.' : 'Coupon deleted']);
    }

    public function export(Request $request, Exporter $exporter): Response
    {
        $q = $this->filtered($request);
        if ($ids = ListQuery::ids($request)) {
            $q->whereIn('coupons.id', $ids);
        }
        ListQuery::sort($q, $request, self::SORTS, 'created_at');
        $themes = Theme::query()->pluck('name', 'id');
        AuditLog::record($request->user()->id, 'coupon.export', null, null, ['format' => $request->input('format')], $request->ip());

        return $exporter->download((string) $request->input('format', 'xlsx'), 'Coupon report', [
            'code' => ['Code'],
            'state' => ['Status'],
            'discount' => ['Discount'],
            'min' => ['Minimum order', 'money'],
            'max' => ['Max discount', 'money'],
            'uses' => ['Uses', 'number'],
            'limit' => ['Usage limit', 'number'],
            'customers' => ['Customers', 'number'],
            'given' => ['Discount given', 'money'],
            'applies' => ['Applies to'],
            'starts' => ['Starts', 'date'],
            'ends' => ['Ends', 'date'],
        ], $q, function (Coupon $c) use ($themes) {
            $r = $this->row($c, $themes);

            return [
                'code' => $c->code, 'state' => ucfirst($r['state']),
                'discount' => $c->type === 'percent' ? $c->value.'%' : 'BDT '.number_format($c->value / 100),
                'min' => $c->min_subtotal, 'max' => $c->max_discount, 'uses' => $c->used_count, 'limit' => $c->usage_limit,
                'customers' => $r['customers'], 'given' => $r['discount_given'],
                'applies' => $r['applies_to'] ? implode(', ', array_column($r['applies_to'], 'name')) : 'All designs',
                'starts' => $c->starts_at, 'ends' => $c->ends_at,
            ];
        });
    }

    private function state(Builder $q, string $state): Builder
    {
        $now = now();

        return match ($state) {
            'inactive' => $q->where('coupons.is_active', false),
            'expired' => $q->where('coupons.is_active', true)->whereNotNull('coupons.ends_at')->where('coupons.ends_at', '<', $now),
            'scheduled' => $q->where('coupons.is_active', true)->where('coupons.starts_at', '>', $now)
                ->where(fn ($w) => $w->whereNull('coupons.ends_at')->orWhere('coupons.ends_at', '>=', $now)),
            'exhausted' => $q->where('coupons.is_active', true)->whereNotNull('coupons.usage_limit')->whereColumn('coupons.used_count', '>=', 'coupons.usage_limit')
                ->where(fn ($w) => $w->whereNull('coupons.ends_at')->orWhere('coupons.ends_at', '>=', $now)),
            'active' => $q->where('coupons.is_active', true)
                ->where(fn ($w) => $w->whereNull('coupons.starts_at')->orWhere('coupons.starts_at', '<=', $now))
                ->where(fn ($w) => $w->whereNull('coupons.ends_at')->orWhere('coupons.ends_at', '>=', $now))
                ->where(fn ($w) => $w->whereNull('coupons.usage_limit')->orWhereColumn('coupons.used_count', '<', 'coupons.usage_limit')),
            default => $q,
        };
    }

    private function filtered(Request $request): Builder
    {
        $q = Coupon::query()->withSum('redemptions as discount_given', 'amount')
            ->withCount(['redemptions as customers' => fn ($r) => $r->select(\Illuminate\Support\Facades\DB::raw('COUNT(DISTINCT customer_id)'))]);
        if ($search = trim($request->string('q')->toString())) {
            $like = ListQuery::like($search);
            $q->where(fn ($w) => $w->where('coupons.code', 'like', $like)->orWhere('coupons.description', 'like', $like));
        }
        if ($type = $request->string('type')->toString()) {
            $q->where('coupons.type', $type);
        }
        if ($state = $request->string('state')->toString()) {
            $this->state($q, $state);
        }

        return $q;
    }

    private function row(Coupon $c, $themes): array
    {
        $ids = array_map('intval', $c->theme_ids ?? []);

        return [
            'id' => $c->id,
            'code' => $c->code,
            'description' => $c->description,
            'type' => $c->type,
            'value' => $c->value,
            'min_subtotal' => $c->min_subtotal,
            'max_discount' => $c->max_discount,
            'starts_at' => $c->starts_at?->toIso8601String(),
            'ends_at' => $c->ends_at?->toIso8601String(),
            'usage_limit' => $c->usage_limit,
            'per_customer_limit' => $c->per_customer_limit,
            'used_count' => $c->used_count,
            'is_active' => $c->is_active,
            'state' => $c->state(),
            'theme_ids' => $ids,
            'applies_to' => array_values(array_map(fn ($id) => ['id' => $id, 'name' => $themes[$id] ?? '#'.$id], $ids)),
            'discount_given' => (int) ($c->discount_given ?? 0),
            'customers' => (int) ($c->customers ?? 0),
            'created_at' => $c->created_at?->toIso8601String(),
        ];
    }
}
