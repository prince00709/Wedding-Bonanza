<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Addon;
use App\Models\SupportMessage;
use App\Models\Theme;
use App\Services\Commerce\GatewayRegistry;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CatalogController extends Controller
{
    public function designs(Request $request): JsonResponse
    {
        $query = Theme::query()->published()->with('demoInvitation:id,slug');

        if ($category = $request->string('category')->toString()) {
            $query->where('category', $category);
        }
        if ($request->filled('max')) {
            $query->where('price', '<=', (int) $request->input('max'));
        }

        $sort = $request->string('sort')->toString();
        match ($sort) {
            'price_asc' => $query->orderBy('price'),
            'price_desc' => $query->orderByDesc('price'),
            'newest' => $query->latest(),
            default => $query->orderByDesc('featured')->orderBy('sort_order'),
        };

        $designs = $query->get();

        return response()->json([
            'data' => $designs->map->toStoreArray()->values(),
            'meta' => ['categories' => Theme::query()->published()->whereNotNull('category')->distinct()->orderBy('category')->pluck('category')],
        ]);
    }

    public function design(string $slug): JsonResponse
    {
        $design = Theme::query()->published()->where('slug', $slug)->with('demoInvitation:id,slug')->firstOrFail();

        return response()->json(['data' => $design->toStoreArray()]);
    }

    public function checkoutOptions(GatewayRegistry $gateways): JsonResponse
    {
        return response()->json(['data' => [
            'addons' => Addon::active()->get(['key', 'name', 'description', 'price']),
            'gateways' => $gateways->available(),
            'manual' => [
                'bkash_number' => config('services.manual_payment.bkash_number'),
                'bank_details' => config('services.manual_payment.bank_details'),
            ],
        ]]);
    }

    public function contact(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:190'],
            'subject' => ['required', 'string', 'max:160'],
            'body' => ['required', 'string', 'max:4000'],
        ]);
        SupportMessage::create([
            ...$data,
            'customer_id' => \App\Models\Customer::query()->where('email', $data['email'])->value('id'),
            'status' => 'open',
            'priority' => 'normal',
        ]);

        return response()->json(['message' => 'Thank you. We reply within one working day.'], 201);
    }
}
