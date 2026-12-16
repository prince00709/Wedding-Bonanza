<?php

namespace App\Http\Controllers;

use App\Models\Payment;
use App\Services\Commerce\Gateways\SslCommerzGateway;
use App\Services\Commerce\OrderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * Browser redirects and IPN calls from SSLCommerz. Every success is confirmed with the
 * validation API (amount, currency and transaction must match) before the order is paid.
 */
class SslCommerzController extends Controller
{
    public function __construct(private SslCommerzGateway $gateway, private OrderService $orders) {}

    public function success(Request $request): RedirectResponse
    {
        $payment = $this->confirm($request, 'redirect_success');

        return $this->toResult($payment);
    }

    public function fail(Request $request): RedirectResponse
    {
        $payment = $this->find($request);
        if ($payment) {
            $this->orders->markFailed($payment, (string) $request->input('error', 'Payment failed'), ['tran_id' => $request->input('tran_id')]);
        }

        return $this->toResult($payment);
    }

    public function cancel(Request $request): RedirectResponse
    {
        $payment = $this->find($request);
        if ($payment) {
            $this->orders->markFailed($payment, 'Payment cancelled', ['tran_id' => $request->input('tran_id')]);
        }

        return $this->toResult($payment);
    }

    public function ipn(Request $request): JsonResponse
    {
        $payment = $this->confirm($request, 'ipn');

        return response()->json(['received' => (bool) $payment]);
    }

    private function confirm(Request $request, string $source): ?Payment
    {
        $payment = $this->find($request);
        if (! $payment) {
            return null;
        }

        $payment->log($source, $request->only(['tran_id', 'val_id', 'status', 'amount', 'currency', 'card_type']));
        $valId = (string) $request->input('val_id');
        if ($valId === '' || ! in_array($request->input('status'), ['VALID', 'VALIDATED'], true)) {
            return $payment;
        }

        $v = $this->gateway->validate($valId);
        $ok = in_array($v['status'] ?? '', ['VALID', 'VALIDATED'], true)
            && ($v['tran_id'] ?? '') === $payment->gateway_txn_id
            && (int) round(((float) ($v['currency_amount'] ?? $v['amount'] ?? 0)) * 100) === $payment->amount
            && strtoupper($v['currency_type'] ?? $v['currency'] ?? '') === strtoupper($payment->currency);

        $payment->log('validation', collect($v)->only(['status', 'tran_id', 'amount', 'currency_amount', 'currency_type', 'card_type', 'risk_level'])->all(), $ok);

        if ($ok) {
            $this->orders->markPaid($payment->fresh(), ['val_id' => $valId], $v['card_type'] ?? null);
        }

        return $payment;
    }

    private function find(Request $request): ?Payment
    {
        $tranId = (string) $request->input('tran_id');

        return $tranId === '' ? null : Payment::where('gateway', 'sslcommerz')->where('gateway_txn_id', $tranId)->first();
    }

    private function toResult(?Payment $payment): RedirectResponse
    {
        $front = rtrim(config('services.frontend_url'), '/');
        $number = $payment?->order?->number;

        return redirect()->away($front.'/checkout/result'.($number ? '?order='.urlencode($number) : ''));
    }
}
