<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        Password::defaults(function () {
            $rule = Password::min(12)->letters()->mixedCase()->numbers()->symbols();

            // HaveIBeenPwned check needs outbound network; keep local seed/reset usable offline
            if (! app()->environment('local')) {
                $rule = $rule->uncompromised();
            }

            return $rule;
        });

        // Named limiter kept for route middleware compatibility; AuthController
        // only hits this key on failed attempts and clears it on success.
        RateLimiter::for('admin-login', function (Request $request) {
            $email = strtolower((string) $request->input('email', 'unknown'));

            return Limit::perMinute(20)->by($request->ip().'|'.$email);
        });

        RateLimiter::for('admin-password-reset', function (Request $request) {
            return Limit::perMinute(3)->by(strtolower($request->ip().'|'.(string) $request->input('email')));
        });
    }
}
