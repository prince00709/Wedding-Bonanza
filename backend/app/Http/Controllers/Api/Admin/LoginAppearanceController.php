<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\ContentSnapshot;
use App\Models\LoginAppearance;
use App\Models\MediaAsset;
use App\Support\LoginAppearanceDefaults;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class LoginAppearanceController extends Controller
{
    public function show(): JsonResponse
    {
        $row = LoginAppearance::current();

        return response()->json([
            'data' => [
                'appearance' => [
                    'id' => $row->id,
                    'status' => $row->status,
                    'config' => $row->resolvedConfig(),
                    'updated_at' => optional($row->updated_at)?->toIso8601String(),
                ],
                'snapshots' => ContentSnapshot::query()
                    ->with('author:id,name')
                    ->where('surface', 'admin_login')
                    ->where('subject_id', $row->id)
                    ->latest('id')
                    ->limit(20)
                    ->get(['id', 'label', 'created_by', 'created_at'])
                    ->map(fn (ContentSnapshot $s) => [
                        'id' => $s->id,
                        'label' => $s->label,
                        'created_at' => $s->created_at?->toIso8601String(),
                        'author' => $s->author?->name,
                    ]),
                'defaults' => LoginAppearanceDefaults::config(),
            ],
            'message' => 'Login appearance',
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'config' => ['required', 'array'],
            'status' => ['sometimes', 'in:draft,published'],
        ]);

        $row = LoginAppearance::current();
        $config = LoginAppearanceDefaults::merge($validated['config']);
        $config = $this->resolveMediaUrls($config);

        $row->update([
            'config' => $config,
            'status' => $validated['status'] ?? 'draft',
        ]);

        AuditLog::record(
            $request->user()?->id,
            'login.appearance.update',
            LoginAppearance::class,
            $row->id,
            null,
            $request->ip()
        );

        return response()->json([
            'data' => [
                'id' => $row->id,
                'status' => $row->status,
                'config' => $row->resolvedConfig(),
                'updated_at' => optional($row->fresh()->updated_at)?->toIso8601String(),
            ],
            'message' => 'Login appearance draft saved',
        ]);
    }

    public function publish(Request $request): JsonResponse
    {
        $row = LoginAppearance::current();
        $config = $this->resolveMediaUrls($row->resolvedConfig());
        $row->update(['config' => $config]);

        $payload = [
            'config' => $config,
            'captured_at' => now()->toIso8601String(),
        ];

        $snapshot = ContentSnapshot::create([
            'surface' => 'admin_login',
            'subject_id' => $row->id,
            'payload' => $payload,
            'label' => Str::limit(trim((string) $request->input('label')), 120, '') ?: 'Published '.now()->format('j M Y, H:i'),
            'created_by' => $request->user()?->id,
        ]);

        $row->update(['status' => 'published']);

        AuditLog::record(
            $request->user()?->id,
            'login.appearance.publish',
            LoginAppearance::class,
            $row->id,
            ['snapshot_id' => $snapshot->id],
            $request->ip()
        );

        return response()->json([
            'data' => [
                'snapshot' => $snapshot,
                'appearance' => [
                    'id' => $row->id,
                    'status' => $row->fresh()->status,
                    'config' => $config,
                ],
            ],
            'message' => 'Login appearance published',
        ]);
    }

    public function rollback(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'snapshot_id' => ['required', 'integer', 'exists:content_snapshots,id'],
        ]);

        $row = LoginAppearance::current();
        $snapshot = ContentSnapshot::query()
            ->where('id', $validated['snapshot_id'])
            ->where('surface', 'admin_login')
            ->where('subject_id', $row->id)
            ->firstOrFail();

        $config = LoginAppearanceDefaults::merge($snapshot->payload['config'] ?? []);
        $config = $this->resolveMediaUrls($config);

        $row->update([
            'config' => $config,
            'status' => 'draft',
        ]);

        AuditLog::record(
            $request->user()?->id,
            'login.appearance.rollback',
            LoginAppearance::class,
            $row->id,
            ['snapshot_id' => $snapshot->id],
            $request->ip()
        );

        return response()->json([
            'data' => [
                'id' => $row->id,
                'status' => $row->status,
                'config' => $row->resolvedConfig(),
            ],
            'message' => 'Login appearance restored to snapshot (saved as draft)',
        ]);
    }

    public function reset(Request $request): JsonResponse
    {
        $row = LoginAppearance::current();
        $row->update([
            'config' => LoginAppearanceDefaults::config(),
            'status' => 'draft',
        ]);

        AuditLog::record(
            $request->user()?->id,
            'login.appearance.reset',
            LoginAppearance::class,
            $row->id,
            null,
            $request->ip()
        );

        return response()->json([
            'data' => [
                'id' => $row->id,
                'status' => $row->status,
                'config' => $row->resolvedConfig(),
            ],
            'message' => 'Login appearance reset to defaults (draft)',
        ]);
    }

    private function resolveMediaUrls(array $config): array
    {
        $brandId = $config['brand']['logo_media_id'] ?? null;
        $brandMobileId = $config['brand']['logo_media_id_mobile'] ?? null;
        $heroId = $config['hero']['media_id'] ?? null;
        $heroMobileId = $config['hero']['media_id_mobile'] ?? null;

        $ids = array_values(array_filter([$brandId, $brandMobileId, $heroId, $heroMobileId]));
        $assets = $ids
            ? MediaAsset::query()->whereIn('id', $ids)->get()->keyBy('id')
            : collect();

        if ($brandId && $assets->has($brandId)) {
            $config['brand']['logo_url'] = $assets[$brandId]->publicUrl();
        }
        if ($brandMobileId && $assets->has($brandMobileId)) {
            $config['brand']['logo_url_mobile'] = $assets[$brandMobileId]->publicUrl();
        } elseif (empty($config['brand']['logo_url_mobile'])) {
            $config['brand']['logo_url_mobile'] = $config['brand']['logo_url'] ?? null;
        }

        if ($heroId && $assets->has($heroId)) {
            $config['hero']['image_url'] = $assets[$heroId]->publicUrl();
        }
        if ($heroMobileId && $assets->has($heroMobileId)) {
            $config['hero']['image_url_mobile'] = $assets[$heroMobileId]->publicUrl();
        }

        return $config;
    }
}
