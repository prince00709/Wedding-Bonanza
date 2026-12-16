<?php

namespace App\Services\Commerce\Gateways;

use App\Models\Order;
use App\Models\Payment;

interface PaymentGateway
{
    public function key(): string;

    public function label(): string;

    public function available(): bool;

    /**
     * Start a payment. Returns ['redirect_url' => string] for hosted gateways,
     * or ['instructions' => array] for offline ones.
     */
    public function initiate(Order $order, Payment $payment): array;
}
