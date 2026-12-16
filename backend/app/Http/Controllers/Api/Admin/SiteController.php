<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\ContentSnapshot;
use App\Models\SiteSection;
use App\Models\SiteSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SiteController extends Controller
{
    public function show(): JsonResponse
    {
        $settings = SiteSetting::current()->load('activeTheme');
        $sections = SiteSection::query()->orderBy('sort_order')->get();

        return response()->json([
            'data' => [
                'settings' => $settings,
                'sections' => $sections,
                'snapshots' => ContentSnapshot::query()
                    ->where('surface', 'marketing')
                    ->where('subject_id', $settings->id)
                    ->latest()
                    ->limit(20)
                    ->get(),
            ],
            'message' => 'Marketing CMS',
        ]);
    }

    public function updateSettings(Request $request): JsonResponse
    {
        $settings = SiteSetting::current();
        $validated = $request->validate([
            'active_theme_id' => ['nullable', 'integer', 'exists:themes,id'],
            'feature_flags' => ['nullable', 'array'],
            'theme_overrides' => ['nullable', 'array'],
            'status' => ['sometimes', 'in:draft,published'],
        ]);
        $settings->update($validated);
        AuditLog::record($request->user()?->id, 'site.settings.update', SiteSetting::class, $settings->id, null, $request->ip());

        return response()->json([
            'data' => $settings->fresh('activeTheme'),
            'message' => 'Site settings saved',
        ]);
    }

    public function syncSections(Request $request): JsonResponse
    {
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
                $section = SiteSection::findOrFail($row['id']);
                $section->update($row);
            } else {
                $section = SiteSection::create($row);
            }
            $kept[] = $section->id;
        }

        SiteSection::query()->whereNotIn('id', $kept)->delete();

        return response()->json([
            'data' => SiteSection::query()->orderBy('sort_order')->get(),
            'message' => 'Site sections saved',
        ]);
    }

    public function publish(Request $request): JsonResponse
    {
        $settings = SiteSetting::current();
        $sections = SiteSection::query()->orderBy('sort_order')->get();
        $payload = [
            'settings' => $settings->toArray(),
            'sections' => $sections->map->toPublicArray()->values()->all(),
            'captured_at' => now()->toIso8601String(),
        ];

        $snapshot = ContentSnapshot::create([
            'surface' => 'marketing',
            'subject_id' => $settings->id,
            'payload' => $payload,
            'label' => $request->input('label', 'Publish '.now()->toDateTimeString()),
            'created_by' => $request->user()?->id,
        ]);

        $settings->update(['status' => 'published']);
        AuditLog::record($request->user()?->id, 'site.publish', SiteSetting::class, $settings->id, [
            'snapshot_id' => $snapshot->id,
        ], $request->ip());

        return response()->json([
            'data' => ['snapshot' => $snapshot, 'settings' => $settings->fresh()],
            'message' => 'Marketing site published',
        ]);
    }

    public function rollback(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'snapshot_id' => ['required', 'integer', 'exists:content_snapshots,id'],
        ]);
        $snapshot = ContentSnapshot::query()
            ->where('surface', 'marketing')
            ->findOrFail($validated['snapshot_id']);

        $payload = $snapshot->payload;
        $settings = SiteSetting::current();
        if (! empty($payload['settings'])) {
            $settings->update(collect($payload['settings'])->only([
                'active_theme_id', 'feature_flags', 'theme_overrides', 'status',
            ])->all());
        }

        SiteSection::query()->delete();
        foreach ($payload['sections'] ?? [] as $index => $row) {
            SiteSection::create([
                'theme_section_type' => $row['theme_section_type'],
                'enabled' => $row['enabled'] ?? true,
                'sort_order' => $row['sort_order'] ?? $index,
                'layout_variant' => $row['layout_variant'] ?? null,
                'content' => $row['content'] ?? [],
                'style' => $row['style'] ?? [],
                'visibility' => $row['visibility'] ?? [],
                'media_refs' => $row['media_refs'] ?? [],
            ]);
        }

        AuditLog::record($request->user()?->id, 'site.rollback', SiteSetting::class, $settings->id, [
            'snapshot_id' => $snapshot->id,
        ], $request->ip());

        return response()->json([
            'data' => [
                'settings' => $settings->fresh('activeTheme'),
                'sections' => SiteSection::query()->orderBy('sort_order')->get(),
            ],
            'message' => 'Marketing site rolled back',
        ]);
    }
}
