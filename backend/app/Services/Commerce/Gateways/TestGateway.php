<?php

namespace App\Services\Commerce\Gateways;

use App\Models\Order;
use App\Models\Payment;

/** Local-only simulator so the full purchase flow can be exercised without gateway credentials. */
class TestGateway implements PaymentGateway
{
    public function key(): string
    {
        return 'test';
    }

    public function label(): string
    {
        return 'Test payment (local development only)';
    }

    public function available(): bool
    {
        return app()->environment('local') && (bool) config('services.test_payments');
    }

    public function initiate(Order $order, Payment $payment): array
    {
        $payment->update(['status' => 'pending', 'gateway_txn_id' => 'TEST-'.$payment->id]);
        $payment->log('initiate');

        return ['test' => true];
    }
}
