<?php

namespace App\Http\Controllers\Api\Account;

use App\Http\Controllers\Api\Admin\PublishController;
use App\Http\Controllers\Controller;
use App\Models\Invitation;
use App\Models\Order;
use App\Models\Theme;
use App\Services\Invitations\SlugService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class AccountController extends Controller
{
    public function dashboard(Request $request): JsonResponse
    {
        $customer = $request->user();
        $invitations = $customer->invitations()->with(['catalogTheme', 'couple'])->withCount('rsvps')->get();

        return response()->json(['data' => [
            'customer' => $customer->toPublicArray(),
            'invitations' => $invitations->map(fn (Invitation $i) => $this->card($i))->values(),
            'orders' => $customer->orders()->limit(5)->get()->map->toPublicArray()->values(),
        ]]);
    }

    public function orders(Request $request): JsonResponse
    {
        return response()->json(['data' => $request->user()->orders()->get()->map->toPublicArray()->values()]);
    }

    public function order(Request $request, string $number): JsonResponse
    {
        $order = Order::where('number', $number)->where('customer_id', $request->user()->id)->firstOrFail();

        return response()->json(['data' => $order->toPublicArray()]);
    }

    public function invitation(Request $request, int $id): JsonResponse
    {
        $invitation = $this->owned($request, $id)->load(['catalogTheme', 'couple', 'links']);
        $rsvps = $invitation->rsvps()->get();
        $views = \DB::table('invitation_views')->where('invitation_id', $invitation->id)->where('day', '>=', now()->subDays(13)->toDateString())->orderBy('day')->get(['day', 'views']);

        return response()->json(['data' => [
            ...$this->card($invitation),
            'old_links' => $invitation->links->pluck('slug'),
            'slug_changes_left' => max(0, (int) ($invitation->entitlements['slug_changes'] ?? 1) - $invitation->slug_changes),
            'suggested_slug' => app(SlugService::class)->suggest($invitation),
            'entitlements' => $invitation->entitlements,
            'rsvp_summary' => [
                'total' => $rsvps->count(),
                'attending' => $rsvps->where('attendance', 'attending')->sum('guest_count'),
                'not_attending' => $rsvps->where('attendance', 'not_attending')->count(),
                'maybe' => $rsvps->where('attendance', 'maybe')->count(),
            ],
            'rsvps' => $rsvps->map->only(['id', 'guest_name', 'email', 'phone', 'attendance', 'guest_count', 'meal_preference', 'message', 'created_at'])->values(),
            'views' => $views,
            'email_verified' => $request->user()->email_verified_at !== null,
        ]]);
    }

    public function updateRsvp(Request $request, int $id, int $rsvpId): JsonResponse
    {
        $invitation = $this->owned($request, $id);
        $rsvp = $invitation->rsvps()->whereKey($rsvpId)->firstOrFail();
        $data = $request->validate([
            'attendance' => ['required', 'in:attending,not_attending,maybe'],
            'guest_count' => ['required', 'integer', 'min:1', 'max:20'],
        ]);
        $rsvp->update($data);

        return response()->json([
            'data' => $rsvp->only(['id', 'guest_name', 'email', 'phone', 'attendance', 'guest_count', 'meal_preference', 'message', 'created_at']),
            'message' => 'Reply updated',
        ]);
    }

    public function destroyRsvp(Request $request, int $id, int $rsvpId): JsonResponse
    {
        $invitation = $this->owned($request, $id);
        $invitation->rsvps()->whereKey($rsvpId)->firstOrFail()->delete();

        return response()->json(['message' => 'Reply removed']);
    }

    public function updateSlug(Request $request, SlugService $slugs, int $id): JsonResponse
    {
        $data = $request->validate(['slug' => ['required', 'string', 'max:80']]);
        $invitation = $slugs->change($this->owned($request, $id), $data['slug']);

        return response()->json(['data' => ['slug' => $invitation->slug], 'message' => 'Link updated. Your old link now forwards here.']);
    }

    public function publish(Request $request, int $id): JsonResponse
    {
        $customer = $request->user();
        $invitation = $this->owned($request, $id);

        if (! $customer->email_verified_at) {
            throw ValidationException::withMessages(['email' => 'Confirm your email address before publishing. Check your inbox or resend the link.']);
        }
        if (in_array($invitation->lifecycle, ['archived', 'expired'], true)) {
            throw ValidationException::withMessages(['invitation' => 'This invitation can no longer be published.']);
        }

        $validity = (int) ($invitation->entitlements['validity_days'] ?? 90);
        $expires = $invitation->wedding_date ? $invitation->wedding_date->copy()->endOfDay()->addDays($validity) : now()->addYear();

        $request->setUserResolver(fn () => null);
        app(PublishController::class)->publish($request, $invitation->id);
        $invitation->update(['lifecycle' => 'live', 'published_at' => $invitation->published_at ?? now(), 'expires_at' => $expires]);

        return response()->json(['data' => $this->card($invitation->fresh(['catalogTheme', 'couple'])), 'message' => 'Your invitation is live.']);
    }

    public function pause(Request $request, int $id): JsonResponse
    {
        $invitation = $this->owned($request, $id);
        if ($invitation->lifecycle !== 'live') {
            throw ValidationException::withMessages(['invitation' => 'Only a live invitation can be paused.']);
        }
        $invitation->update(['lifecycle' => 'paused']);

        return response()->json(['data' => $this->card($invitation), 'message' => 'Paused. Guests will see that the invitation is unavailable.']);
    }

    public function resume(Request $request, int $id): JsonResponse
    {
        $invitation = $this->owned($request, $id);
        if ($invitation->lifecycle !== 'paused') {
            throw ValidationException::withMessages(['invitation' => 'This invitation is not paused.']);
        }
        $invitation->update(['lifecycle' => 'live']);

        return response()->json(['data' => $this->card($invitation), 'message' => 'Your invitation is live again.']);
    }

    public function designs(): JsonResponse
    {
        return response()->json(['data' => Theme::query()->published()->get()->map->toCatalogArray()->values()]);
    }

    private function owned(Request $request, int $id): Invitation
    {
        return Invitation::whereKey($id)->where('customer_id', $request->user()->id)->firstOrFail();
    }

    private function card(Invitation $i): array
    {
        $i->loadMissing(['catalogTheme', 'couple']);
        $couple = $i->couple;
        $names = trim(($couple?->bride_first_name ?? '').' & '.($couple?->groom_first_name ?? ''), ' &');

        return [
            'id' => $i->id,
            'slug' => $i->slug,
            'title' => $i->title,
            'names' => $names ?: null,
            'status' => $i->status,
            'lifecycle' => $i->lifecycle,
            'wedding_date' => $i->wedding_date?->format('Y-m-d'),
            'design' => $i->catalogTheme ? ['slug' => $i->catalogTheme->slug, 'name' => $i->catalogTheme->name, 'art' => $i->catalogTheme->art] : null,
            'published_at' => $i->published_at?->toIso8601String(),
            'expires_at' => $i->expires_at?->toIso8601String(),
            'rsvps_count' => $i->rsvps_count ?? $i->rsvps()->count(),
            'url' => rtrim(config('services.frontend_url'), '/').'/i/'.$i->slug,
        ];
    }
}
