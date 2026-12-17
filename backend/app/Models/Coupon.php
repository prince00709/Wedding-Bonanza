<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Coupon extends Model
{
    protected $fillable = [
        'code', 'description', 'type', 'value', 'min_subtotal', 'max_discount', 'starts_at', 'ends_at',
        'usage_limit', 'per_customer_limit', 'theme_ids', 'is_active',
    ];

    protected function casts(): array
    {
        return [
            'value' => 'integer',
            'min_subtotal' => 'integer',
            'max_discount' => 'integer',
            'usage_limit' => 'integer',
            'per_customer_limit' => 'integer',
            'used_count' => 'integer',
            'is_active' => 'boolean',
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
            'theme_ids' => 'array',
        ];
    }

    /** active | scheduled | expired | exhausted | inactive */
    public function state(): string
    {
        if (! $this->is_active) {
            return 'inactive';
        }
        if ($this->ends_at && $this->ends_at->isPast()) {
            return 'expired';
        }
        if ($this->starts_at && $this->starts_at->isFuture()) {
            return 'scheduled';
        }
        if ($this->usage_limit !== null && $this->used_count >= $this->usage_limit) {
            return 'exhausted';
        }

        return 'active';
    }

    public function appliesToDesign(?int $themeId): bool
    {
        $ids = array_map('intval', $this->theme_ids ?? []);

        return $ids === [] || ($themeId !== null && in_array($themeId, $ids, true));
    }

    public function redemptions(): HasMany
    {
        return $this->hasMany(CouponRedemption::class);
    }

    /** Returns null when usable, otherwise the reason it cannot be used. */
    public function unusableReason(int $subtotal, ?Customer $customer, ?int $themeId = null): ?string
    {
        if (! $this->appliesToDesign($themeId)) {
            return 'This code does not apply to this design.';
        }
        if (! $this->is_active) {
            return 'This code is no longer active.';
        }
        if ($this->starts_at && $this->starts_at->isFuture()) {
            return 'This code is not active yet.';
        }
        if ($this->ends_at && $this->ends_at->isPast()) {
            return 'This code has expired.';
        }
        if ($this->usage_limit !== null && $this->used_count >= $this->usage_limit) {
            return 'This code has been fully used.';
        }
        if ($subtotal < $this->min_subtotal) {
            return 'Your order is below the minimum for this code.';
        }
        if ($customer && $this->per_customer_limit !== null) {
            $used = $this->redemptions()->where('customer_id', $customer->id)->count();
            if ($used >= $this->per_customer_limit) {
                return 'You have already used this code.';
            }
        }

        return null;
    }

    public function discountFor(int $subtotal): int
    {
        $discount = $this->type === 'percent'
            ? intdiv($subtotal * min(100, $this->value), 100)
            : $this->value;

        if ($this->max_discount !== null) {
            $discount = min($discount, $this->max_discount);
        }

        return min($discount, $subtotal);
    }
}
