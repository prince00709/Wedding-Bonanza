<?php

use App\Http\Middleware\EnsureAdminRole;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Admin SPA uses Sanctum personal access tokens (Bearer), not cookie/CSRF SPA auth.
        // Do not call statefulApi() — it forces CSRF on requests from FRONTEND_URL origins.
        $middleware->alias([
            'admin' => EnsureAdminRole::class,
            'customer' => \App\Http\Middleware\EnsureCustomer::class,
            'owns-invitation' => \App\Http\Middleware\EnsureOwnsInvitation::class,
            'perm' => \App\Http\Middleware\EnsureAdminPermission::class,
        ]);
        $middleware->validateCsrfTokens(except: ['payments/sslcommerz/*']);
        $middleware->append(\App\Http\Middleware\SecurityHeaders::class);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(function (Request $request, \Throwable $e) {
            return $request->is('api/*') || $request->expectsJson();
        });

        $exceptions->render(function (AuthenticationException $e, Request $request) {
            if ($request->is('api/*') || $request->expectsJson()) {
                return response()->json(['message' => 'Unauthenticated.'], 401);
            }

            return null;
        });
    })->create();
