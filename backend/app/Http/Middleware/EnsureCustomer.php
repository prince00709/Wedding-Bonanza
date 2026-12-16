<?php

namespace App\Http\Middleware;

use App\Models\Customer;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureCustomer
{
    public function handle(Request $request, Closure $next): Response
    {
        $customer = $request->user();

        if (! $customer instanceof Customer) {
            return response()->json(['message' => 'Please sign in to your account.'], 401);
        }
        if ($customer->status !== 'active') {
            return response()->json(['message' => 'This account is suspended. Contact support.'], 403);
        }

        return $next($request);
    }
}
