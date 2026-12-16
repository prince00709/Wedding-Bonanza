<?php

namespace App\Http\Middleware;

use App\Models\Customer;
use App\Models\Invitation;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Lets customers reuse the studio controllers on their own invitations only.
 * Downstream audit fields reference admin users, so the customer is detached from the request after the check.
 */
class EnsureOwnsInvitation
{
    public function handle(Request $request, Closure $next): Response
    {
        $customer = $request->user();
        $id = (int) ($request->route('id') ?? $request->route('invitationId'));

        $owns = $customer instanceof Customer
            && Invitation::whereKey($id)->where('customer_id', $customer->id)->exists();

        if (! $owns) {
            return response()->json(['message' => 'Invitation not found.'], 404);
        }

        // Link, publishing state and purchase fields change only through their own rule-checked endpoints.
        foreach (['slug', 'status', 'is_active', 'theme_id', 'customer_id', 'order_id', 'lifecycle', 'expires_at', 'published_at', 'entitlements', 'slug_changes'] as $key) {
            $request->request->remove($key);
            $request->json()?->remove($key);
        }

        $request->attributes->set('customer', $customer);
        $request->setUserResolver(fn () => null);

        return $next($request);
    }
}
