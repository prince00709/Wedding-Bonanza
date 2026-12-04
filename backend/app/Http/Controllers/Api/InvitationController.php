<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Invitation;
use App\Models\Rsvp;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class InvitationController extends Controller
{
    public function show(string $slug): JsonResponse
    {
        $invitation = Invitation::query()
            ->published()
            ->where('slug', $slug)
            ->firstOrFail();

        return response()->json([
            'data' => $invitation->toPublicArray(),
            'message' => 'Invitation loaded',
        ]);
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

        $rsvp = Rsvp::create([
            ...$validated,
            'invitation_id' => $invitation->id,
            'guest_count' => $validated['guest_count'] ?? 1,
            'status' => 'pending',
        ]);

        return response()->json([
            'data' => $rsvp,
            'message' => 'RSVP submitted successfully',
        ], 201);
    }
}
