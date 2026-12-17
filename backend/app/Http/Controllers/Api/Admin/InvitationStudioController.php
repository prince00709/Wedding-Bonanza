<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Customer;
use App\Models\Invitation;
use App\Models\InvitationSection;
use App\Models\InvitationThemeOverride;
use App\Models\Theme;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class InvitationStudioController extends Controller
{
    public function assignTheme(Request $request, int $id): JsonResponse
    {
        $invitation = Invitation::findOrFail($id);
        $validated = $request->validate([
            'theme_id' => ['required', 'integer', 'exists:themes,id'],
            'reset_sections' => ['nullable', 'boolean'],
        ]);

        $theme = Theme::findOrFail($validated['theme_id']);
        $invitation->update(['theme_id' => $theme->id]);

        if ($request->boolean('reset_sections') || ! $invitation->sections()->exists()) {
            InvitationSection::query()->where('invitation_id', $invitation->id)->delete();
            foreach ($theme->section_registry ?? [] as $index => $def) {
                InvitationSection::create([
                    'invitation_id' => $invitation->id,
                    'theme_section_type' => $def['type'] ?? 'meet_couple',
                    'enabled' => $def['defaultEnabled'] ?? true,
                    'sort_order' => $def['defaultOrder'] ?? $index,
                    'layout_variant' => $def['layoutVariants'][0] ?? null,
                    'content' => [],
                    'style' => [],
                ]);
            }
        }

        AuditLog::record($request->user()?->id, 'invitation.theme.assign', Invitation::class, $invitation->id, [
            'theme_id' => $theme->id,
        ], $request->ip());

        return response()->json([
            'data' => $invitation->fresh(['catalogTheme', 'sections', 'themeOverride']),
            'message' => 'Theme assigned',
        ]);
    }

    public function syncSections(Request $request, int $id): JsonResponse
    {
        $invitation = Invitation::findOrFail($id);
        $validated = $request->validate([
            'sections' => ['required', 'array'],
            'sections.*.id' => ['nullable', 'integer'],
            'sections.*.theme_section_type' => ['required', 'string'],
            'sections.*.enabled' => ['boolean'],
            'sections.*.sort_order' => ['integer'],
            'sections.*.layout_variant' => ['nullable', 'string'],
            'sections.*.content' => ['nullable', 'array'],
            'sections.*.style' => ['nullable', 'array'],
            'sections.*.visibility' => ['nullable', 'array'],
            'sections.*.media_refs' => ['nullable', 'array'],
        ]);

        $kept = [];
        foreach ($validated['sections'] as $row) {
            if (! empty($row['id'])) {
                $section = InvitationSection::where('invitation_id', $invitation->id)->findOrFail($row['id']);
                $section->update($row);
            } else {
                $section = InvitationSection::create([
                    ...$row,
                    'invitation_id' => $invitation->id,
                ]);
            }
            $kept[] = $section->id;
        }

        InvitationSection::query()
            ->where('invitation_id', $invitation->id)
            ->whereNotIn('id', $kept)
            ->delete();

        return response()->json([
            'data' => $invitation->fresh(['sections'])->sections,
            'message' => 'Sections saved',
        ]);
    }

    public function updateOverrides(Request $request, int $id): JsonResponse
    {
        $invitation = Invitation::findOrFail($id);
        $validated = $request->validate([
            'tokens' => ['nullable', 'array'],
            'section_style' => ['nullable', 'array'],
            'custom_css' => ['nullable', 'array'],
            'primary_color' => ['nullable', 'string', 'max:20'],
            'accent_color' => ['nullable', 'string', 'max:20'],
        ]);

        $fields = $request->attributes->get('customer') instanceof Customer ? ['tokens', 'section_style'] : ['tokens', 'section_style', 'custom_css'];
        $override = InvitationThemeOverride::updateOrCreate(
            ['invitation_id' => $invitation->id],
            collect($validated)->only($fields)->all()
        );

        $invitePatch = collect($validated)->only(['primary_color', 'accent_color'])->filter()->all();
        if ($invitePatch) {
            $invitation->update($invitePatch);
        }

        $invitation->update([
            'theme_overrides' => [
                'tokens' => $override->tokens,
                'section_style' => $override->section_style,
                'custom_css' => $override->custom_css,
            ],
        ]);

        return response()->json([
            'data' => [
                'override' => $override,
                'invitation' => $invitation->fresh(['themeOverride', 'catalogTheme']),
            ],
            'message' => 'Theme overrides saved',
        ]);
    }
}
