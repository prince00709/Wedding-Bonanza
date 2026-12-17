<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ContentSnapshot;
use App\Models\SiteSection;
use App\Models\SiteSetting;
use Illuminate\Http\JsonResponse;

class SitePublicController extends Controller
{
    public function show(): JsonResponse
    {
        $settings = SiteSetting::current()->load('activeTheme');

        // Visitors always get the last published version; drafts stay private once anything has been published.
        $snapshot = ContentSnapshot::query()
            ->where('surface', 'marketing')
            ->where('subject_id', $settings->id)
            ->latest('id')
            ->first();

        if ($snapshot) {
            return response()->json([
                'data' => [
                    'settings' => [
                        'status' => 'published',
                        'active_theme' => $settings->activeTheme?->toCatalogArray(),
                        'theme_overrides' => $snapshot->payload['settings']['theme_overrides'] ?? $settings->theme_overrides,
                        'feature_flags' => $snapshot->payload['settings']['feature_flags'] ?? $settings->feature_flags,
                        'meta' => $snapshot->payload['settings']['meta'] ?? $settings->meta,
                    ],
                    'sections' => collect($snapshot->payload['sections'] ?? [])
                        ->filter(fn ($s) => ($s['enabled'] ?? true))
                        ->values()
                        ->all(),
                ],
                'message' => 'Marketing homepage',
            ]);
        }

        $sections = SiteSection::query()
            ->where('enabled', true)
            ->orderBy('sort_order')
            ->get()
            ->map->toPublicArray()
            ->values()
            ->all();

        return response()->json([
            'data' => [
                'settings' => [
                    'status' => $settings->status,
                    'active_theme' => $settings->activeTheme?->toCatalogArray(),
                    'theme_overrides' => $settings->theme_overrides,
                    'feature_flags' => $settings->feature_flags,
                    'meta' => $settings->meta,
                ],
                'sections' => $sections,
            ],
            'message' => 'Marketing homepage',
        ]);
    }
}
