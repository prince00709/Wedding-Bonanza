<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Middleware\EnsureAdminRole;
use App\Models\AuditLog;
use App\Models\User;
use App\Notifications\AdminResetPasswordNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email', 'max:190'],
            'password' => ['required', 'string', 'max:255'],
        ]);

        $throttleKey = $this->loginThrottleKey($request, $credentials['email']);

        if (RateLimiter::tooManyAttempts($throttleKey, 10)) {
            $seconds = RateLimiter::availableIn($throttleKey);

            throw new TooManyRequestsHttpException(
                $seconds,
                "Too many login attempts. Please try again in {$seconds} seconds."
            );
        }

        $user = User::query()->where('email', $credentials['email'])->first();

        if (
            ! $user
            || ! Hash::check($credentials['password'], $user->password)
            || ! in_array($user->role, EnsureAdminRole::ALLOWED_ROLES, true)
        ) {
            RateLimiter::hit($throttleKey, 60);

            AuditLog::record(null, 'auth.login_failed', User::class, $user?->id, [
                'email' => $credentials['email'],
            ], $request->ip());

            throw ValidationException::withMessages([
                'email' => ['The provided credentials are incorrect.'],
            ]);
        }

        RateLimiter::clear($throttleKey);

        // Single active admin session per user
        $user->tokens()->delete();

        $expiresAt = now()->addMinutes((int) config('sanctum.expiration', 480));
        $token = $user->createToken('admin', ['admin'], $expiresAt)->plainTextToken;

        $user->forceFill([
            'last_login_at' => now(),
            'last_login_ip' => $request->ip(),
        ])->save();

        AuditLog::record($user->id, 'auth.login', User::class, $user->id, null, $request->ip());

        return response()->json([
            'data' => [
                'token' => $token,
                'expires_at' => $expiresAt->toIso8601String(),
                'user' => $this->publicUser($user),
            ],
            'message' => 'Logged in',
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $user = $request->user();
        $token = $user?->currentAccessToken();

        if ($token) {
            $token->delete();
        }

        AuditLog::record($user?->id, 'auth.logout', User::class, $user?->id, null, $request->ip());

        return response()->json([
            'data' => null,
            'message' => 'Logged out',
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->publicUser($request->user()),
            'message' => 'OK',
        ]);
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email', 'max:190'],
        ]);

        $user = User::query()
            ->where('email', $validated['email'])
            ->whereIn('role', EnsureAdminRole::ALLOWED_ROLES)
            ->first();

        // Always return the same message to avoid account enumeration
        $message = 'If that email is registered, a reset link has been sent.';

        if (! $user) {
            return response()->json(['data' => null, 'message' => $message]);
        }

        $plain = Str::random(64);

        DB::table('password_reset_tokens')->updateOrInsert(
            ['email' => $user->email],
            [
                'token' => Hash::make($plain),
                'created_at' => now(),
            ]
        );

        $frontend = rtrim((string) config('app.frontend_url'), '/');
        $resetUrl = $frontend.'/admin/reset-password?'.http_build_query([
            'email' => $user->email,
            'token' => $plain,
        ]);

        $user->notify(new AdminResetPasswordNotification($resetUrl, $plain));

        AuditLog::record(null, 'auth.password_reset_requested', User::class, $user->id, [
            'email' => $user->email,
        ], $request->ip());

        return response()->json([
            'data' => null,
            'message' => $message,
        ]);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email', 'max:190'],
            'token' => ['required', 'string'],
            'password' => ['required', 'confirmed', PasswordRule::defaults()],
        ]);

        $row = DB::table('password_reset_tokens')->where('email', $validated['email'])->first();

        if (
            ! $row
            || ! Hash::check($validated['token'], $row->token)
            || now()->subMinutes(60)->greaterThan($row->created_at)
        ) {
            throw ValidationException::withMessages([
                'token' => ['This password reset token is invalid or has expired.'],
            ]);
        }

        $user = User::query()
            ->where('email', $validated['email'])
            ->whereIn('role', EnsureAdminRole::ALLOWED_ROLES)
            ->first();

        if (! $user) {
            throw ValidationException::withMessages([
                'email' => ['Unable to reset password for this account.'],
            ]);
        }

        $user->forceFill([
            'password' => $validated['password'],
        ])->save();

        $user->tokens()->delete();
        DB::table('password_reset_tokens')->where('email', $user->email)->delete();

        AuditLog::record($user->id, 'auth.password_reset', User::class, $user->id, null, $request->ip());

        return response()->json([
            'data' => null,
            'message' => 'Password updated. You can sign in with your new password.',
        ]);
    }

    private function publicUser(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'permissions' => \App\Http\Middleware\EnsureAdminPermission::permissionsFor($user->role),
            'last_login_at' => optional($user->last_login_at)?->toIso8601String(),
        ];
    }

    private function loginThrottleKey(Request $request, string $email): string
    {
        return 'admin-login:'.strtolower($request->ip().'|'.$email);
    }
}
