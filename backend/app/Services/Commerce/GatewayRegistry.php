<?php

namespace App\Services\Commerce;

use App\Services\Commerce\Gateways\ManualGateway;
use App\Services\Commerce\Gateways\PaymentGateway;
use App\Services\Commerce\Gateways\SslCommerzGateway;
use App\Services\Commerce\Gateways\TestGateway;
use Illuminate\Validation\ValidationException;

class GatewayRegistry
{
    /** @return list<PaymentGateway> */
    public function all(): array
    {
        return [app(SslCommerzGateway::class), app(ManualGateway::class), app(TestGateway::class)];
    }

    /** @return list<array{key:string,label:string}> */
    public function available(): array
    {
        return array_values(array_map(
            fn (PaymentGateway $g) => ['key' => $g->key(), 'label' => $g->label()],
            array_filter($this->all(), fn (PaymentGateway $g) => $g->available()),
        ));
    }

    public function get(string $key): PaymentGateway
    {
        foreach ($this->all() as $gateway) {
            if ($gateway->key() === $key && $gateway->available()) {
                return $gateway;
            }
        }

        throw ValidationException::withMessages(['gateway' => 'That payment method is not available.']);
    }
}
