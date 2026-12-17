<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Order;
use App\Models\Theme;
use App\Models\ThemeVersion;
use Illuminate\Http\JsonResponse;
use App\Support\Admin\ListQuery;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class ThemeController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $q = Theme::query()->withCount('invitations')
            ->withCount(['orders as paid_orders_count' => fn ($o) => $o->whereIn('status', [Order::PAID, Order::FULFILLED])])
            ->with('demoInvitation:id,slug');

        if ($search = trim($request->string('q')->toString())) {
            $like = ListQuery::like($search);
            $q->where(fn ($w) => $w->where('name', 'like', $like)->orWhere('slug', 'like', $like)->orWhere('tagline', 'like', $like));
        }
        if ($status = $request->string('status')->toString()) {
            $q->where('status', $status);
        }
        if ($category = $request->string('category')->toString()) {
            $q->where('category', $category);
        }
        if ($request->filled('featured')) {
            $q->where('featured', $request->boolean('featured'));
        }
        ListQuery::sort($q, $request, [
            'name' => 'name', 'sort_order' => 'sort_order', 'popularity' => 'invitations_count',
            'price' => 'price', 'created_at' => 'created_at', 'sales' => 'paid_orders_count',
        ], 'sort_order', 'asc');

        return response()->json([
            'data' => $q->get()->map(fn (Theme $t) => $this->row($t))->values(),
            'meta' => [
                'categories' => Theme::query()->whereNotNull('category')->distinct()->orderBy('category')->pluck('category'),
                'counts' => Theme::query()->selectRaw('status, COUNT(*) c')->groupBy('status')->pluck('c', 'status'),
            ],
            'message' => 'Theme catalog',
        ]);
    }

    private function row(Theme $t): array
    {
        return [
            ...$t->toCatalogArray(),
            ...$t->toStoreArray(),
            'status' => $t->status,
            'is_system' => $t->is_system,
            'sort_order' => $t->sort_order,
            'invitations_count' => (int) ($t->invitations_count ?? 0),
            'paid_orders_count' => (int) ($t->paid_orders_count ?? 0),
            'updated_at' => $t->updated_at?->toIso8601String(),
        ];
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
            'description' => ['nullable', 'string', 'max:2000'],
            'tagline' => ['nullable', 'string', 'max:160'],
            'category' => ['nullable', 'string', 'max:60'],
            'featured' => ['sometimes', 'boolean'],
            'preview_image' => ['nullable', 'string', 'max:500'],
            'art' => ['nullable', 'array'],
            'art.cover' => ['nullable', 'string', 'max:500'],
            'art.scene' => ['nullable', 'string', 'max:500'],
            'art.card' => ['nullable', 'string', 'max:500'],
            'art.audio' => ['nullable', 'string', 'max:500'],
            'status' => ['sometimes', 'in:draft,published'],
            'default_tokens' => ['nullable', 'array'],
            'section_registry' => ['nullable', 'array'],
            'capabilities' => ['nullable', 'array'],
        ]);
        if (array_key_exists('art', $validated)) {
            $validated['art'] = array_filter(
                array_intersect_key($validated['art'] ?? [], array_flip(['cover', 'scene', 'card', 'audio'])),
                fn ($v) => $v !== null && $v !== '',
            );
        }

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
            'data' => $this->row($theme->fresh()),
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
            'tagline' => $source->tagline,
            'category' => $source->category,
            'price' => $source->price,
            'compare_at_price' => $source->compare_at_price,
            'currency' => $source->currency,
            'includes' => $source->includes,
            'art' => $source->art,
            'is_purchasable' => false,
            'featured' => false,
            'sort_order' => (int) Theme::max('sort_order') + 1,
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
            'data' => $this->row($clone->fresh()),
            'message' => 'Theme cloned',
        ], 201);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $theme = Theme::findOrFail($id);
        if ($theme->is_system) {
            return response()->json(['message' => 'System themes cannot be deleted'], 422);
        }
        $invitations = $theme->invitations()->count();
        $orders = Order::query()->where('theme_id', $theme->id)->count();
        if ($invitations || $orders) {
            return response()->json([
                'message' => "This theme is used by {$invitations} ".Str::plural('invitation', $invitations)." and {$orders} ".Str::plural('order', $orders).'. Unpublish it instead so existing customers keep their invitations.',
            ], 422);
        }
        $theme->delete();
        AuditLog::record($request->user()?->id, 'theme.delete', Theme::class, $id, null, $request->ip());

        return response()->json([
            'data' => null,
            'message' => 'Theme deleted',
        ]);
    }
}
