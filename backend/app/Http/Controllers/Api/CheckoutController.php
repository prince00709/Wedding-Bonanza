<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Payment;
use App\Services\Commerce\Gateways\TestGateway;
use App\Services\Commerce\OrderService;
use App\Services\Commerce\PricingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CheckoutController extends Controller
{
    public function quote(Request $request, PricingService $pricing): JsonResponse
    {
        $data = $request->validate([
            'design' => ['required', 'string', 'max:80'],
            'addons' => ['array', 'max:10'],
            'addons.*' => ['string', 'max:40'],
            'coupon' => ['nullable', 'string', 'max:40'],
        ]);

        $quote = $pricing->quote($data['design'], $data['addons'] ?? [], $data['coupon'] ?? null, $request->user('sanctum') instanceof \App\Models\Customer ? $request->user('sanctum') : null);

        return response()->json(['data' => $pricing->toArray($quote)]);
    }

    public function place(Request $request, OrderService $orders): JsonResponse
    {
        $data = $request->validate([
            'design' => ['required', 'string', 'max:80'],
            'addons' => ['array', 'max:10'],
            'addons.*' => ['string', 'max:40'],
            'coupon' => ['nullable', 'string', 'max:40'],
            'gateway' => ['required', 'string', 'in:sslcommerz,manual,test'],
            'accept_terms' => ['accepted'],
        ]);

        $result = $orders->place(
            $request->user(),
            $data,
            $request->header('Idempotency-Key'),
            $request->ip(),
            $request->userAgent(),
        );

        return response()->json([
            'data' => [
                'order' => $result['order']->toPublicArray(),
                'next' => $result['next'],
                'payment_id' => $result['payment_id'] ?? null,
            ],
        ], 201);
    }

    public function retry(Request $request, OrderService $orders, string $number): JsonResponse
    {
        $data = $request->validate(['gateway' => ['required', 'string', 'in:sslcommerz,manual,test']]);
        $order = $this->owned($request, $number);
        $result = $orders->retry($order, $data['gateway']);

        return response()->json(['data' => [
            'order' => $result['order']->toPublicArray(),
            'next' => $result['next'],
            'payment_id' => $result['payment_id'],
        ]]);
    }

    public function manualProof(Request $request, OrderService $orders, string $number): JsonResponse
    {
        $data = $request->validate([
            'method' => ['required', 'in:bkash,nagad,rocket,bank'],
            'reference' => ['required', 'string', 'min:4', 'max:80'],
        ]);
        $order = $this->owned($request, $number);
        $payment = $order->payments()->where('gateway', 'manual')->firstOrFail();
        $orders->submitManualProof($order, $payment, $data['method'], $data['reference']);

        return response()->json(['data' => $order->fresh()->toPublicArray(), 'message' => 'Thank you. We will confirm your payment shortly.']);
    }

    public function cancel(Request $request, OrderService $orders, string $number): JsonResponse
    {
        $order = $this->owned($request, $number);
        $orders->cancel($order);

        return response()->json(['data' => $order->fresh()->toPublicArray()]);
    }

    /** Local-only: completes or fails a test payment so the full flow can be exercised. */
    public function testComplete(Request $request, OrderService $orders, TestGateway $gateway, string $number): JsonResponse
    {
        abort_unless($gateway->available(), 404);
        $data = $request->validate(['outcome' => ['required', 'in:success,fail']]);
        $order = $this->owned($request, $number);
        $payment = $order->payments()->where('gateway', 'test')->whereIn('status', ['pending', 'initiated'])->latest('id')->firstOrFail();

        $data['outcome'] === 'success'
            ? $orders->markPaid($payment, ['simulated' => true], 'test')
            : $orders->markFailed($payment, 'Test payment declined', ['simulated' => true]);

        return response()->json(['data' => $order->fresh()->toPublicArray()]);
    }

    private function owned(Request $request, string $number): Order
    {
        return Order::where('number', $number)->where('customer_id', $request->user()->id)->firstOrFail();
    }
}
