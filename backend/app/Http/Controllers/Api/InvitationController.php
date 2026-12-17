<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Invitation;
use App\Models\InvitationLink;
use App\Models\Rsvp;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class InvitationController extends Controller
{
    public function show(Request $request, string $slug): JsonResponse
    {
        $preview = $request->boolean('preview');
        $token = $request->string('token')->toString();

        $query = Invitation::query()->where('slug', $slug);

        if ($preview && $token) {
            $invitation = $query->firstOrFail();
            if (! $invitation->previewTokenValid($token)) {
                abort(403, 'Invalid or expired preview token');
            }
        } else {
            $invitation = $query->published()->first() ?? $this->viaOldLink($slug);
        }

        $invitation->ensureDefaultSections();

        return response()->json([
            'data' => $invitation->toPublicArray(),
            'message' => 'Invitation loaded',
        ]);
    }

    /** Links that were renamed keep working: the old slug resolves to the invitation's current one. */
    private function viaOldLink(string $slug): Invitation
    {
        $link = InvitationLink::where('slug', $slug)->firstOrFail();

        return Invitation::query()->published()->whereKey($link->invitation_id)->firstOrFail();
    }

    public function recordView(string $slug): JsonResponse
    {
        $id = Invitation::query()->published()->where('slug', $slug)->value('id');
        if ($id) {
            DB::table('invitation_views')->upsert(
                [['invitation_id' => $id, 'day' => now()->toDateString(), 'views' => 1]],
                ['invitation_id', 'day'],
                ['views' => DB::raw('views + 1')],
            );
        }

        return response()->json(['ok' => true]);
    }

    public function storeRsvp(Request $request, string $slug): JsonResponse
    {
        $invitation = Invitation::query()
            ->published()
            ->where('slug', $slug)
            ->firstOrFail();

        $validated = $request->validate([
            'guest_name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:190'],
            'phone' => ['nullable', 'string', 'max:40'],
            'attendance' => ['required', 'in:attending,not_attending,maybe'],
            'guest_count' => ['nullable', 'integer', 'min:1', 'max:20'],
            'meal_preference' => ['nullable', 'string', 'max:120'],
            'message' => ['nullable', 'string', 'max:1000'],
        ]);

        $payload = [
            ...$validated,
            'guest_count' => $validated['guest_count'] ?? 1,
            'status' => 'pending',
        ];

        $rsvp = Rsvp::query()
            ->where('invitation_id', $invitation->id)
            ->where('email', $validated['email'])
            ->latest('id')
            ->first();

        if ($rsvp) {
            $rsvp->update($payload);

            return response()->json([
                'data' => $rsvp,
                'message' => 'RSVP updated successfully',
            ]);
        }

        $rsvp = Rsvp::create([
            ...$payload,
            'invitation_id' => $invitation->id,
        ]);

        return response()->json([
            'data' => $rsvp,
            'message' => 'RSVP submitted successfully',
        ], 201);
    }
}
