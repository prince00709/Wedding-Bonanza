<?php

namespace App\Services\Commerce;

use App\Models\Addon;
use App\Models\Coupon;
use App\Models\Customer;
use App\Models\Theme;
use Illuminate\Validation\ValidationException;

class PricingService
{
    /**
     * Server-authoritative quote. The client only sends identifiers, never prices.
     *
     * @param  list<string>  $addonKeys
     */
    public function quote(string $designSlug, array $addonKeys = [], ?string $couponCode = null, ?Customer $customer = null): array
    {
        $design = Theme::query()->published()->where('slug', $designSlug)->first();
        if (! $design || ! $design->is_purchasable || $design->price <= 0) {
            throw ValidationException::withMessages(['design' => 'This design is not available to buy right now.']);
        }

        $addons = Addon::active()->whereIn('key', array_unique($addonKeys))->get();

        $lines = [[
            'type' => 'design',
            'theme_id' => $design->id,
            'addon_id' => null,
            'key' => $design->slug,
            'name' => $design->name.' invitation',
            'unit_price' => $design->price,
            'quantity' => 1,
            'total' => $design->price,
        ]];

        foreach ($addons as $addon) {
            $lines[] = [
                'type' => 'addon',
                'theme_id' => null,
                'addon_id' => $addon->id,
                'key' => $addon->key,
                'name' => $addon->name,
                'unit_price' => $addon->price,
                'quantity' => 1,
                'total' => $addon->price,
            ];
        }

        $subtotal = array_sum(array_column($lines, 'total'));
        $coupon = null;
        $couponError = null;
        $discount = 0;

        if ($couponCode) {
            $coupon = Coupon::query()->whereRaw('UPPER(code) = ?', [strtoupper(trim($couponCode))])->first();
            $couponError = $coupon ? $coupon->unusableReason($subtotal, $customer, $design->id) : 'We could not find that code.';
            if ($couponError) {
                $coupon = null;
            } else {
                $discount = $coupon->discountFor($subtotal);
            }
        }

        return [
            'design' => $design,
            'coupon' => $coupon,
            'lines' => $lines,
            'currency' => $design->currency,
            'subtotal' => $subtotal,
            'discount_total' => $discount,
            'total' => $subtotal - $discount,
            'coupon_error' => $couponError,
            'compare_at_price' => $design->compare_at_price,
        ];
    }

    public function toArray(array $quote): array
    {
        return [
            'design' => $quote['design']->toStoreArray(),
            'lines' => array_map(fn ($l) => collect($l)->only(['type', 'key', 'name', 'unit_price', 'quantity', 'total'])->all(), $quote['lines']),
            'currency' => $quote['currency'],
            'subtotal' => $quote['subtotal'],
            'discount_total' => $quote['discount_total'],
            'total' => $quote['total'],
            'coupon' => $quote['coupon'] ? ['code' => $quote['coupon']->code] : null,
            'coupon_error' => $quote['coupon_error'],
        ];
    }
}
