<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Theme;
use App\Models\ThemeVersion;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class ThemeController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'data' => Theme::query()->orderBy('name')->get()->map->toCatalogArray(),
            'message' => 'Theme catalog',
        ]);
    }

    public function show(int $id): JsonResponse
    {
        $theme = Theme::with('versions')->findOrFail($id);

        return response()->json([
            'data' => array_merge($theme->toCatalogArray(), [
                'versions' => $theme->versions,
            ]),
            'message' => 'Theme detail',
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'slug' => ['required', 'string', 'max:80', 'unique:themes,slug'],
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string'],
            'preview_image' => ['nullable', 'string'],
            'status' => ['nullable', 'in:draft,published'],
            'default_tokens' => ['nullable', 'array'],
            'section_registry' => ['nullable', 'array'],
            'capabilities' => ['nullable', 'array'],
        ]);

        $theme = Theme::create([
            ...$validated,
            'status' => $validated['status'] ?? 'draft',
            'is_system' => false,
        ]);

        ThemeVersion::create([
            'theme_id' => $theme->id,
            'version' => 1,
            'registry' => $theme->section_registry,
            'default_tokens' => $theme->default_tokens,
            'section_defs' => $theme->section_registry,
        ]);

        AuditLog::record($request->user()?->id, 'theme.create', Theme::class, $theme->id, null, $request->ip());

        return response()->json([
            'data' => $theme->toCatalogArray(),
            'message' => 'Theme created',
        ], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $theme = Theme::findOrFail($id);
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'description' => ['nullable', 'string'],
            'preview_image' => ['nullable', 'string'],
            'status' => ['sometimes', 'in:draft,published'],
            'default_tokens' => ['nullable', 'array'],
            'section_registry' => ['nullable', 'array'],
            'capabilities' => ['nullable', 'array'],
        ]);

        $theme->update($validated);

        if (isset($validated['default_tokens']) || isset($validated['section_registry'])) {
            $next = (int) $theme->versions()->max('version') + 1;
            ThemeVersion::create([
                'theme_id' => $theme->id,
                'version' => max(1, $next),
                'registry' => $theme->section_registry,
                'default_tokens' => $theme->default_tokens,
                'section_defs' => $theme->section_registry,
            ]);
        }

        AuditLog::record($request->user()?->id, 'theme.update', Theme::class, $theme->id, null, $request->ip());

        return response()->json([
            'data' => $theme->fresh()->toCatalogArray(),
            'message' => 'Theme updated',
        ]);
    }

    public function cloneTheme(Request $request, int $id): JsonResponse
    {
        $source = Theme::findOrFail($id);
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'slug' => ['nullable', 'string', 'max:80', 'unique:themes,slug'],
        ]);

        $slug = $validated['slug'] ?? Str::slug($validated['name']).'-'.Str::lower(Str::random(4));

        $clone = Theme::create([
            'slug' => $slug,
            'name' => $validated['name'],
            'description' => $source->description.' (cloned)',
            'preview_image' => $source->preview_image,
            'status' => 'draft',
            'default_tokens' => $source->default_tokens,
            'section_registry' => $source->section_registry,
            'capabilities' => $source->capabilities,
            'is_system' => false,
        ]);

        ThemeVersion::create([
            'theme_id' => $clone->id,
            'version' => 1,
            'registry' => $clone->section_registry,
            'default_tokens' => $clone->default_tokens,
            'section_defs' => $clone->section_registry,
        ]);

        AuditLog::record($request->user()?->id, 'theme.clone', Theme::class, $clone->id, [
            'source_id' => $source->id,
        ], $request->ip());

        return response()->json([
            'data' => $clone->toCatalogArray(),
            'message' => 'Theme cloned',
        ], 201);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $theme = Theme::findOrFail($id);
        if ($theme->is_system) {
            return response()->json(['message' => 'System themes cannot be deleted'], 422);
        }
        $theme->delete();
        AuditLog::record($request->user()?->id, 'theme.delete', Theme::class, $id, null, $request->ip());

        return response()->json([
            'data' => null,
            'message' => 'Theme deleted',
        ]);
    }
}
