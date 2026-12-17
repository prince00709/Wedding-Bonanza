<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\ContentSnapshot;
use App\Models\SiteSection;
use App\Models\SiteSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class SiteController extends Controller
{
    public function show(): JsonResponse
    {
        $settings = SiteSetting::current()->load('activeTheme');
        $sections = SiteSection::query()->orderBy('sort_order')->get();
        $snapshots = ContentSnapshot::query()
            ->with('author:id,name')
            ->where('surface', 'marketing')
            ->where('subject_id', $settings->id)
            ->latest('id')
            ->limit(20)
            ->get(['id', 'label', 'created_by', 'created_at', 'payload']);
        $live = $snapshots->first();

        return response()->json([
            'data' => [
                'settings' => $settings,
                'sections' => $sections,
                'live_snapshot_id' => $live?->id,
                'has_unpublished_changes' => $live === null || $this->fingerprint($settings->meta, $sections->map->toPublicArray()->all())
                    !== $this->fingerprint($live->payload['settings']['meta'] ?? null, $live->payload['sections'] ?? []),
                'snapshots' => $snapshots->map(fn (ContentSnapshot $s) => [
                    'id' => $s->id,
                    'label' => $s->label,
                    'created_at' => $s->created_at?->toIso8601String(),
                    'author' => $s->author?->name,
                    'sections' => count($s->payload['sections'] ?? []),
                ])->values(),
            ],
            'message' => 'Marketing CMS',
        ]);
    }

    /** Comparable digest of what visitors see: SEO/social meta plus each section's type, visibility and copy. */
    private function fingerprint(mixed $meta, array $sections): string
    {
        $norm = function ($v) use (&$norm) {
            if (! is_array($v)) {
                return $v;
            }
            $v = array_map($norm, $v);
            if (! array_is_list($v)) {
                ksort($v);
            }

            return $v;
        };

        return md5(json_encode([
            $norm($meta ?: []),
            array_map(fn ($s) => [$s['theme_section_type'] ?? null, (bool) ($s['enabled'] ?? true), $norm($s['content'] ?? [])], $sections),
        ]));
    }

    public function updateSettings(Request $request): JsonResponse
    {
        $settings = SiteSetting::current();
        $validated = $request->validate([
            'active_theme_id' => ['nullable', 'integer', 'exists:themes,id'],
            'feature_flags' => ['nullable', 'array'],
            'theme_overrides' => ['nullable', 'array'],
            'status' => ['sometimes', 'in:draft,published'],
            'meta' => ['sometimes', 'nullable', 'array'],
            'meta.seo' => ['nullable', 'array'],
            'meta.seo.title' => ['nullable', 'string', 'max:70'],
            'meta.seo.description' => ['nullable', 'string', 'max:170'],
            'meta.seo.image' => ['nullable', 'string', 'max:500'],
            'meta.social' => ['nullable', 'array'],
            'meta.social.*' => ['nullable', 'string', 'max:300', 'regex:/^(https:\/\/|mailto:|tel:)/i'],
            'meta.hero' => ['nullable', 'array'],
            'meta.hero.image' => ['nullable', 'string', 'max:500'],
        ], [
            'meta.social.*.regex' => 'Social links must start with https://, mailto: or tel:.',
        ]);
        if (array_key_exists('meta', $validated)) {
            $validated['meta'] = [
                'seo' => array_intersect_key($validated['meta']['seo'] ?? [], array_flip(['title', 'description', 'image'])),
                'social' => array_filter(array_intersect_key($validated['meta']['social'] ?? [], array_flip(['instagram', 'facebook', 'youtube', 'tiktok', 'whatsapp', 'email'])), fn ($v) => (string) $v !== ''),
                'hero' => array_intersect_key($validated['meta']['hero'] ?? [], array_flip(['image'])),
            ];
        }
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

        DB::transaction(function () use ($validated) {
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
        });
        AuditLog::record($request->user()?->id, 'site.sections.update', SiteSetting::class, SiteSetting::current()->id, [
            'sections' => count($validated['sections']),
        ], $request->ip());

        return response()->json([
            'data' => SiteSection::query()->orderBy('sort_order')->get(),
            'message' => 'Site sections saved',
        ]);
    }

    /** The unpublished draft in the same shape as the public /site payload, for the CMS preview frame. */
    public function preview(): JsonResponse
    {
        $settings = SiteSetting::current()->load('activeTheme');

        return response()->json(['data' => [
            'settings' => [
                'status' => 'draft',
                'active_theme' => $settings->activeTheme?->toCatalogArray(),
                'theme_overrides' => $settings->theme_overrides,
                'feature_flags' => $settings->feature_flags,
                'meta' => $settings->meta,
            ],
            'sections' => SiteSection::query()->where('enabled', true)->orderBy('sort_order')->get()->map->toPublicArray()->values()->all(),
        ]]);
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
            'label' => Str::limit(trim((string) $request->input('label')), 120, '') ?: 'Published '.now()->format('j M Y, H:i'),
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
                'active_theme_id', 'feature_flags', 'theme_overrides', 'meta',
            ])->all());
        }

        DB::transaction(function () use ($payload) {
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
        });

        AuditLog::record($request->user()?->id, 'site.rollback', SiteSetting::class, $settings->id, [
            'snapshot_id' => $snapshot->id,
        ], $request->ip());

        return response()->json([
            'data' => [
                'settings' => $settings->fresh('activeTheme'),
                'sections' => SiteSection::query()->orderBy('sort_order')->get(),
            ],
            'message' => 'Version restored to the draft',
        ]);
    }
}
