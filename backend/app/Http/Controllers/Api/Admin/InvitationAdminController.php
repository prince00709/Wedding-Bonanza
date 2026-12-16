<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Invitation;
use App\Models\Theme;
use App\Models\ThemeSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class InvitationAdminController extends Controller
{
    public function index(): JsonResponse
    {
        $items = Invitation::query()
            ->with(['couple', 'theme', 'catalogTheme'])
            ->latest()
            ->get();

        return response()->json([
            'data' => $items,
            'message' => 'Invitations list',
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:190'],
            'slug' => ['nullable', 'string', 'max:190', 'unique:invitations,slug'],
            'status' => ['nullable', 'in:draft,published,archived'],
            'wedding_date' => ['nullable', 'date'],
            'wedding_time' => ['nullable', 'date_format:H:i'],
            'invitation_message' => ['nullable', 'string'],
            'closing_message' => ['nullable', 'string'],
            'cover_image' => ['nullable', 'string'],
            'music_url' => ['nullable', 'string'],
            'music_enabled' => ['nullable', 'boolean'],
            'primary_color' => ['nullable', 'string', 'max:20'],
            'accent_color' => ['nullable', 'string', 'max:20'],
            'is_active' => ['nullable', 'boolean'],
            'theme_id' => ['nullable', 'integer', 'exists:themes,id'],
        ]);

        $validated['slug'] = $validated['slug'] ?? Str::slug($validated['title']).'-'.Str::random(4);
        $validated['status'] = $validated['status'] ?? 'draft';
        $validated['theme_id'] = $validated['theme_id']
            ?? Theme::query()->where('slug', 'royal')->value('id');

        $invitation = Invitation::create($validated);
        ThemeSetting::create(['invitation_id' => $invitation->id]);
        $invitation->ensureDefaultSections();

        return response()->json([
            'data' => $invitation->load(['couple', 'theme', 'catalogTheme', 'sections', 'themeOverride']),
            'message' => 'Invitation created',
        ], 201);
    }

    public function show(int $id): JsonResponse
    {
        $invitation = Invitation::with([
            'couple', 'family', 'events', 'venues', 'gallery', 'contacts', 'theme', 'rsvps',
            'catalogTheme', 'sections', 'themeOverride',
        ])->findOrFail($id);
        $invitation->ensureDefaultSections();
        $invitation->load('sections');

        return response()->json([
            'data' => $invitation,
            'message' => 'Invitation detail',
        ]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $invitation = Invitation::findOrFail($id);

        $validated = $request->validate([
            'title' => ['sometimes', 'string', 'max:190'],
            'slug' => ['sometimes', 'string', 'max:190', 'unique:invitations,slug,'.$invitation->id],
            'status' => ['sometimes', 'in:draft,published,archived'],
            'wedding_date' => ['nullable', 'date'],
            'wedding_time' => ['nullable', 'date_format:H:i'],
            'invitation_message' => ['nullable', 'string'],
            'closing_message' => ['nullable', 'string'],
            'cover_image' => ['nullable', 'string'],
            'music_url' => ['nullable', 'string'],
            'music_enabled' => ['nullable', 'boolean'],
            'primary_color' => ['nullable', 'string', 'max:20'],
            'accent_color' => ['nullable', 'string', 'max:20'],
            'is_active' => ['nullable', 'boolean'],
            'theme_id' => ['nullable', 'integer', 'exists:themes,id'],
        ]);

        if (array_key_exists('music_enabled', $validated)) {
            $validated['music_enabled'] = filter_var($validated['music_enabled'], FILTER_VALIDATE_BOOLEAN);
        }
        if (array_key_exists('is_active', $validated)) {
            $validated['is_active'] = filter_var($validated['is_active'], FILTER_VALIDATE_BOOLEAN);
        }

        $invitation->update($validated);

        return response()->json([
            'data' => $invitation->fresh(['couple', 'theme', 'catalogTheme', 'sections', 'themeOverride']),
            'message' => 'Invitation updated',
        ]);
    }

    public function destroy(int $id): JsonResponse
    {
        Invitation::findOrFail($id)->delete();

        return response()->json([
            'data' => null,
            'message' => 'Invitation deleted',
        ]);
    }

    public function updateCouple(Request $request, int $id): JsonResponse
    {
        $invitation = Invitation::findOrFail($id);

        $validated = $request->validate([
            'bride_first_name' => ['nullable', 'string', 'max:120'],
            'bride_last_name' => ['nullable', 'string', 'max:120'],
            'bride_full_name' => ['required', 'string', 'max:190'],
            'bride_bio' => ['nullable', 'string'],
            'bride_photo' => ['nullable', 'string'],
            'groom_first_name' => ['nullable', 'string', 'max:120'],
            'groom_last_name' => ['nullable', 'string', 'max:120'],
            'groom_full_name' => ['required', 'string', 'max:190'],
            'groom_bio' => ['nullable', 'string'],
            'groom_photo' => ['nullable', 'string'],
            'couple_story' => ['nullable', 'string'],
        ]);

        $couple = $invitation->couple()->updateOrCreate(
            ['invitation_id' => $invitation->id],
            $validated
        );

        return response()->json([
            'data' => $couple,
            'message' => 'Couple details saved',
        ]);
    }

    public function updateTheme(Request $request, int $id): JsonResponse
    {
        $invitation = Invitation::findOrFail($id);

        $validated = $request->validate([
            'ring_instruction_text' => ['nullable', 'string', 'max:255'],
            'card_headline' => ['nullable', 'string', 'max:255'],
            'hall_ambiance' => ['nullable', 'string', 'max:50'],
            'particle_intensity' => ['nullable', 'numeric', 'min:0', 'max:2'],
            'enable_audio' => ['nullable', 'boolean'],
            'custom_css' => ['nullable', 'string'],
        ]);

        $theme = $invitation->theme()->updateOrCreate(
            ['invitation_id' => $invitation->id],
            $validated
        );

        return response()->json([
            'data' => $theme,
            'message' => 'Theme saved',
        ]);
    }

    public function rsvps(int $id): JsonResponse
    {
        $invitation = Invitation::findOrFail($id);

        return response()->json([
            'data' => $invitation->rsvps,
            'message' => 'RSVP list',
        ]);
    }
}
