<?php

use App\Models\Theme;
use App\Models\ThemeVersion;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $royal = Theme::query()->where('slug', 'royal')->first();

        $night = Theme::query()->updateOrCreate(['slug' => 'night'], [
            'name' => 'Midnight Palace',
            'description' => 'Candlelit night terrace: the palace world after dark, navy sky, gold light and ivory sections.',
            'preview_image' => '/invitation/themes/night-tall.webp',
            'status' => 'published',
            'is_system' => true,
            'default_tokens' => [
                'color' => [
                    'brand' => '#141B33',
                    'accent' => '#DFC07A',
                    'surface' => '#F3EEE6',
                    'ink' => '#1B2440',
                    'blush' => '#E9E2F2',
                ],
                'typography' => [
                    'display' => "'Cormorant Garamond', Georgia, serif",
                    'script' => "'Great Vibes', cursive",
                    'sans' => "'Outfit', 'Segoe UI', sans-serif",
                ],
                'motion' => [
                    'durationFast' => '200ms',
                    'durationSlow' => '1100ms',
                    'easeOut' => 'cubic-bezier(0.22, 1, 0.36, 1)',
                ],
                'radius' => '12px',
            ],
            'section_registry' => $royal?->section_registry ?? [],
            'capabilities' => [
                'supportsCinematicCall' => true,
                'supports3d' => false,
                'supportsOverlays' => true,
            ],
            'tagline' => 'Candlelight, a navy sky and a palace that glows after dark.',
            'category' => 'Evening & Nikah',
            'price' => 249900,
            'compare_at_price' => null,
            'currency' => 'BDT',
            'is_purchasable' => true,
            'featured' => true,
            'includes' => $royal?->includes ?? [],
            'demo_invitation_id' => $royal?->demo_invitation_id,
        ]);

        if (! $night->versions()->exists()) {
            ThemeVersion::create([
                'theme_id' => $night->id,
                'version' => 1,
                'registry' => $night->section_registry,
                'default_tokens' => $night->default_tokens,
                'section_defs' => $night->section_registry,
            ]);
        }

        $order = ['royal' => 1, 'night' => 2, 'garden' => 3, 'minimal' => 4];
        foreach ($order as $slug => $sort) {
            DB::table('themes')->where('slug', $slug)->update([
                'sort_order' => $sort,
                'art' => json_encode([
                    'cover' => "/invitation/themes/{$slug}-wide.webp",
                    'scene' => "/invitation/themes/{$slug}-tall.webp",
                    'card' => "/invitation/themes/{$slug}-tall.webp",
                ]),
                'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        Theme::query()->where('slug', 'night')->delete();
    }
};
