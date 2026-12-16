<?php

namespace App\Services\Commerce\Gateways;

use App\Models\Order;
use App\Models\Payment;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class SslCommerzGateway implements PaymentGateway
{
    public function key(): string
    {
        return 'sslcommerz';
    }

    public function label(): string
    {
        return 'Card, bKash, Nagad, Rocket or net banking';
    }

    public function available(): bool
    {
        return (bool) config('services.sslcommerz.store_id') && (bool) config('services.sslcommerz.store_password');
    }

    private function base(): string
    {
        return config('services.sslcommerz.sandbox') ? 'https://sandbox.sslcommerz.com' : 'https://securepay.sslcommerz.com';
    }

    public function initiate(Order $order, Payment $payment): array
    {
        $order->loadMissing('customer');
        $tranId = $order->number.'-P'.$payment->id;
        $callback = rtrim(config('app.url'), '/').'/payments/sslcommerz';

        $response = Http::asForm()->timeout(20)->post($this->base().'/gwprocess/v4/api.php', [
            'store_id' => config('services.sslcommerz.store_id'),
            'store_passwd' => config('services.sslcommerz.store_password'),
            'total_amount' => number_format($payment->amount / 100, 2, '.', ''),
            'currency' => $payment->currency,
            'tran_id' => $tranId,
            'success_url' => $callback.'/success',
            'fail_url' => $callback.'/fail',
            'cancel_url' => $callback.'/cancel',
            'ipn_url' => rtrim(config('app.url'), '/').'/api/webhooks/sslcommerz/ipn',
            'cus_name' => $order->customer->name,
            'cus_email' => $order->customer->email,
            'cus_phone' => $order->customer->phone ?: '01700000000',
            'cus_add1' => 'Bangladesh',
            'cus_city' => 'Dhaka',
            'cus_country' => 'Bangladesh',
            'shipping_method' => 'NO',
            'product_name' => 'Digital wedding invitation',
            'product_category' => 'Digital goods',
            'product_profile' => 'non-physical-goods',
            'value_a' => (string) $payment->id,
        ]);

        $body = $response->json() ?? [];
        $payment->update(['gateway_txn_id' => $tranId, 'status' => 'pending']);
        $payment->log('initiate', collect($body)->only(['status', 'failedreason', 'sessionkey'])->all());

        if (($body['status'] ?? '') !== 'SUCCESS' || empty($body['GatewayPageURL'])) {
            throw new RuntimeException($body['failedreason'] ?? 'The payment gateway is unavailable. Please try again.');
        }

        return ['redirect_url' => $body['GatewayPageURL']];
    }

    /** Confirms a transaction with SSLCommerz's validation API. Never trust the browser redirect alone. */
    public function validate(string $valId): array
    {
        $response = Http::timeout(20)->get($this->base().'/validator/api/validationserverAPI.php', [
            'val_id' => $valId,
            'store_id' => config('services.sslcommerz.store_id'),
            'store_passwd' => config('services.sslcommerz.store_password'),
            'format' => 'json',
        ]);

        return $response->json() ?? [];
    }
}
