<?php

namespace App\Services\Commerce;

use App\Models\CouponRedemption;
use App\Models\Customer;
use App\Models\Order;
use App\Models\Payment;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use RuntimeException;

class OrderService
{
    public function __construct(
        private PricingService $pricing,
        private GatewayRegistry $gateways,
        private FulfillmentService $fulfillment,
    ) {}

    /**
     * Creates the order, its price snapshot and a payment, then asks the gateway how to pay.
     * Replaying the same idempotency key returns the original order instead of a duplicate.
     */
    public function place(Customer $customer, array $input, ?string $idempotencyKey, ?string $ip, ?string $agent): array
    {
        if ($idempotencyKey) {
            $existing = Order::where('customer_id', $customer->id)->where('idempotency_key', $idempotencyKey)->first();
            if ($existing) {
                return ['order' => $existing, 'next' => ['existing' => true]];
            }
        }

        $gateway = $this->gateways->get($input['gateway']);
        $quote = $this->pricing->quote($input['design'], $input['addons'] ?? [], $input['coupon'] ?? null, $customer);
        if (! empty($input['coupon']) && $quote['coupon_error']) {
            throw ValidationException::withMessages(['coupon' => $quote['coupon_error']]);
        }

        [$order, $payment] = DB::transaction(function () use ($customer, $quote, $gateway, $idempotencyKey, $ip, $agent) {
            $order = Order::create([
                'number' => Order::nextNumber(),
                'customer_id' => $customer->id,
                'theme_id' => $quote['design']->id,
                'status' => Order::PENDING,
                'currency' => $quote['currency'],
                'subtotal' => $quote['subtotal'],
                'discount_total' => $quote['discount_total'],
                'total' => $quote['total'],
                'coupon_id' => $quote['coupon']?->id,
                'coupon_code' => $quote['coupon']?->code,
                'idempotency_key' => $idempotencyKey,
                'ip' => $ip,
                'user_agent' => $agent ? mb_substr($agent, 0, 250) : null,
                'placed_at' => now(),
                'meta' => ['addons' => array_values(array_filter(array_map(fn ($l) => $l['type'] === 'addon' ? $l['key'] : null, $quote['lines'])))],
            ]);

            foreach ($quote['lines'] as $line) {
                $order->items()->create(collect($line)->except('key')->all());
            }

            $payment = $order->payments()->create([
                'gateway' => $gateway->key(),
                'status' => 'initiated',
                'amount' => $order->total,
                'currency' => $order->currency,
            ]);

            return [$order, $payment];
        });

        if ($order->total === 0) {
            $this->markPaid($payment, ['reason' => 'zero_total'], 'free');

            return ['order' => $order->fresh(), 'next' => ['paid' => true]];
        }

        try {
            $next = $gateway->initiate($order, $payment);
        } catch (RuntimeException $e) {
            $payment->update(['status' => 'failed', 'failure_reason' => $e->getMessage()]);
            $this->transition($order, Order::FAILED);
            throw ValidationException::withMessages(['gateway' => $e->getMessage()]);
        }

        return ['order' => $order->fresh(), 'next' => $next, 'payment_id' => $payment->id];
    }

    /** Starts a new payment attempt for an unpaid order. */
    public function retry(Order $order, string $gatewayKey): array
    {
        if (! in_array($order->status, [Order::PENDING, Order::FAILED], true)) {
            throw ValidationException::withMessages(['order' => 'This order can no longer be paid.']);
        }
        $gateway = $this->gateways->get($gatewayKey);
        if ($order->status === Order::FAILED) {
            $this->transition($order, Order::PENDING);
        }
        $payment = $order->payments()->create([
            'gateway' => $gateway->key(), 'status' => 'initiated', 'amount' => $order->total, 'currency' => $order->currency,
        ]);

        try {
            $next = $gateway->initiate($order, $payment);
        } catch (RuntimeException $e) {
            $payment->update(['status' => 'failed', 'failure_reason' => $e->getMessage()]);
            $this->transition($order, Order::FAILED);
            throw ValidationException::withMessages(['gateway' => $e->getMessage()]);
        }

        return ['order' => $order->fresh(), 'next' => $next, 'payment_id' => $payment->id];
    }

    public function submitManualProof(Order $order, Payment $payment, string $method, string $reference): void
    {
        if ($payment->gateway !== 'manual' || ! in_array($order->status, [Order::PENDING, Order::FAILED], true)) {
            throw ValidationException::withMessages(['order' => 'This order is not waiting for a manual payment.']);
        }
        $payment->update(['method' => $method, 'payer_reference' => $reference, 'status' => 'pending']);
        $payment->log('manual_proof', ['method' => $method, 'reference' => $reference]);
        $this->transition($order, Order::AWAITING);
    }

    /** Idempotent: a second success callback for the same payment changes nothing. */
    public function markPaid(Payment $payment, array $evidence = [], ?string $method = null): Order
    {
        return DB::transaction(function () use ($payment, $evidence, $method) {
            $payment = Payment::whereKey($payment->id)->lockForUpdate()->first();
            $order = Order::whereKey($payment->order_id)->lockForUpdate()->first();

            if ($payment->status !== 'succeeded') {
                $payment->update(['status' => 'succeeded', 'paid_at' => now(), 'method' => $method ?? $payment->method]);
                $payment->log('succeeded', $evidence, true);
            }

            if (in_array($order->status, [Order::PENDING, Order::FAILED, Order::AWAITING], true)) {
                $this->transition($order, Order::PAID, ['paid_at' => now()]);
                if ($order->coupon_id) {
                    CouponRedemption::firstOrCreate(
                        ['coupon_id' => $order->coupon_id, 'order_id' => $order->id],
                        ['customer_id' => $order->customer_id, 'amount' => $order->discount_total],
                    );
                    $order->coupon()->increment('used_count');
                }
            }

            if ($order->status === Order::PAID) {
                $this->fulfillment->provision($order);
            }

            return $order->fresh();
        });
    }

    public function markFailed(Payment $payment, string $reason, array $evidence = []): void
    {
        if ($payment->status === 'succeeded') {
            return;
        }
        $payment->update(['status' => 'failed', 'failure_reason' => mb_substr($reason, 0, 250)]);
        $payment->log('failed', $evidence);
        $order = $payment->order;
        if ($order->canTransitionTo(Order::FAILED)) {
            $this->transition($order, Order::FAILED);
        }
    }

    public function cancel(Order $order): void
    {
        if (! $order->canTransitionTo(Order::CANCELLED)) {
            throw ValidationException::withMessages(['order' => 'This order cannot be cancelled.']);
        }
        $order->payments()->whereIn('status', ['initiated', 'pending'])->update(['status' => 'cancelled']);
        $this->transition($order, Order::CANCELLED, ['cancelled_at' => now()]);
    }

    public function refund(Order $order, string $reason): void
    {
        if (! $order->canTransitionTo(Order::REFUNDED)) {
            throw ValidationException::withMessages(['order' => 'Only paid orders can be refunded.']);
        }
        $payment = $order->payments()->where('status', 'succeeded')->first();
        $payment?->update(['status' => 'refunded']);
        $payment?->log('refunded', ['reason' => $reason], true);
        $this->transition($order, Order::REFUNDED, ['notes' => trim(($order->notes ? $order->notes."\n" : '').'Refunded: '.$reason)]);
        $order->invitation?->update(['status' => 'archived', 'lifecycle' => 'archived', 'is_active' => false]);
    }

    public function transition(Order $order, string $to, array $extra = []): void
    {
        if (! $order->canTransitionTo($to)) {
            throw new RuntimeException("Order {$order->number} cannot move from {$order->status} to {$to}.");
        }
        $order->update(['status' => $to, ...$extra]);
    }
}
