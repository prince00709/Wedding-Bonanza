<?php

namespace App\Http\Controllers\Api\Account;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email:rfc', 'max:190'],
            'phone' => ['nullable', 'string', 'max:32'],
            'password' => ['required', 'confirmed', Password::min(8)],
        ]);
        $data['email'] = Str::lower($data['email']);

        if (Customer::withTrashed()->where('email', $data['email'])->exists()) {
            throw ValidationException::withMessages(['email' => 'An account with this email already exists. Sign in instead.']);
        }

        $customer = Customer::create([...$data, 'status' => 'active', 'last_login_at' => now()]);
        $this->sendVerification($customer);

        return $this->tokenResponse($customer, 201);
    }

    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $customer = Customer::where('email', Str::lower($data['email']))->first();
        if (! $customer || ! Hash::check($data['password'], $customer->password)) {
            throw ValidationException::withMessages(['email' => 'That email and password do not match.']);
        }
        if ($customer->status !== 'active') {
            throw ValidationException::withMessages(['email' => 'This account is suspended. Contact support.']);
        }

        $customer->update(['last_login_at' => now()]);

        return $this->tokenResponse($customer);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()?->currentAccessToken()?->delete();

        return response()->json(['message' => 'Signed out']);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['data' => $request->user()->toPublicArray()]);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $customer = $request->user();
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'phone' => ['nullable', 'string', 'max:32'],
        ]);
        $customer->update($data);

        return response()->json(['data' => $customer->toPublicArray(), 'message' => 'Profile saved']);
    }

    public function updatePassword(Request $request): JsonResponse
    {
        $customer = $request->user();
        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'confirmed', Password::min(8)],
        ]);
        if (! Hash::check($data['current_password'], $customer->password)) {
            throw ValidationException::withMessages(['current_password' => 'Your current password is not correct.']);
        }
        $customer->update(['password' => $data['password']]);
        $customer->tokens()->where('id', '!=', $customer->currentAccessToken()->id)->delete();

        return response()->json(['message' => 'Password changed. Other devices were signed out.']);
    }

    public function forgot(Request $request): JsonResponse
    {
        $data = $request->validate(['email' => ['required', 'email']]);
        $customer = Customer::where('email', Str::lower($data['email']))->first();

        if ($customer) {
            $token = Str::random(64);
            DB::table('customer_password_resets')->updateOrInsert(
                ['email' => $customer->email],
                ['token' => hash('sha256', $token), 'created_at' => now()],
            );
            $url = rtrim(config('services.frontend_url'), '/').'/account/reset-password?token='.$token.'&email='.urlencode($customer->email);
            Mail::raw("Reset your Wedding Bonanza password:\n\n{$url}\n\nThis link expires in 60 minutes.", function ($m) use ($customer) {
                $m->to($customer->email)->subject('Reset your password');
            });
        }

        return response()->json(['message' => 'If that email has an account, a reset link is on its way.']);
    }

    public function reset(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'token' => ['required', 'string'],
            'password' => ['required', 'confirmed', Password::min(8)],
        ]);
        $row = DB::table('customer_password_resets')->where('email', Str::lower($data['email']))->first();

        if (! $row || ! hash_equals($row->token, hash('sha256', $data['token'])) || now()->subMinutes(60)->gt($row->created_at)) {
            throw ValidationException::withMessages(['token' => 'This reset link is invalid or has expired.']);
        }

        $customer = Customer::where('email', $row->email)->firstOrFail();
        $customer->update(['password' => $data['password']]);
        $customer->tokens()->delete();
        DB::table('customer_password_resets')->where('email', $row->email)->delete();

        return response()->json(['message' => 'Password reset. You can sign in now.']);
    }

    public function resendVerification(Request $request): JsonResponse
    {
        $customer = $request->user();
        if (! $customer->email_verified_at) {
            $this->sendVerification($customer);
        }

        return response()->json(['message' => 'Verification email sent.']);
    }

    /** Signed link from the email. Marks the address verified and returns the customer to their account. */
    public function verify(Request $request, int $id, string $hash): RedirectResponse
    {
        $front = rtrim(config('services.frontend_url'), '/');
        $customer = Customer::find($id);

        if (! $request->hasValidSignature() || ! $customer || ! hash_equals(sha1($customer->email), $hash)) {
            return redirect()->away($front.'/account?verified=invalid');
        }
        if (! $customer->email_verified_at) {
            $customer->forceFill(['email_verified_at' => now()])->save();
        }

        return redirect()->away($front.'/account?verified=1');
    }

    private function sendVerification(Customer $customer): void
    {
        $url = URL::temporarySignedRoute('customer.verify', now()->addDay(), ['id' => $customer->id, 'hash' => sha1($customer->email)]);
        Mail::raw("Welcome to Wedding Bonanza, {$customer->name}.\n\nConfirm your email to publish your invitation:\n\n{$url}", function ($m) use ($customer) {
            $m->to($customer->email)->subject('Confirm your email');
        });
    }

    private function tokenResponse(Customer $customer, int $status = 200): JsonResponse
    {
        $token = $customer->createToken('customer', ['customer'], now()->addDays(30))->plainTextToken;

        return response()->json([
            'data' => ['token' => $token, 'customer' => $customer->toPublicArray()],
            'message' => 'Signed in',
        ], $status);
    }
}
