<?php

namespace App\Services\Commerce\Gateways;

use App\Models\Order;
use App\Models\Payment;

class ManualGateway implements PaymentGateway
{
    public function key(): string
    {
        return 'manual';
    }

    public function label(): string
    {
        return 'bKash or bank transfer (verified by our team)';
    }

    public function available(): bool
    {
        return (bool) config('services.manual_payment.enabled', true);
    }

    public function initiate(Order $order, Payment $payment): array
    {
        $payment->update(['status' => 'pending']);
        $payment->log('initiate');

        return ['instructions' => [
            'bkash_number' => config('services.manual_payment.bkash_number'),
            'bank_details' => config('services.manual_payment.bank_details'),
            'reference' => $order->number,
            'amount' => $payment->amount,
            'currency' => $payment->currency,
        ]];
    }
}
