<?php

namespace Database\Seeders;

use App\Models\SiteSection;
use App\Models\SiteSetting;
use App\Models\Theme;
use App\Models\ThemeVersion;
use Illuminate\Database\Seeder;

class ThemeSeeder extends Seeder
{
    public function run(): void
    {
        $themes = [
            [
                'slug' => 'royal',
                'name' => 'Royal Palace',
                'description' => 'Cinematic call, palace terrace hero, peach scroll sections, floral tableau.',
                'preview_image' => '/invitation/royal/Dreamy-Pink-Palace-Lake-Terrace.webp',
                'status' => 'published',
                'is_system' => true,
                'default_tokens' => [
                    'color' => [
                        'brand' => '#4A0E1F',
                        'accent' => '#D4AF7A',
                        'surface' => '#f0d2c4',
                        'ink' => '#5a3038',
                        'blush' => '#ffd6e0',
                    ],
                    'typography' => [
                        'display' => "'Cormorant Garamond', Georgia, serif",
                        'script' => "'Great Vibes', cursive",
                        'sans' => "'Outfit', 'Segoe UI', sans-serif",
                    ],
                    'motion' => [
                        'durationFast' => '180ms',
                        'durationSlow' => '900ms',
                        'easeOut' => 'cubic-bezier(0.22, 1, 0.36, 1)',
                    ],
                    'radius' => '12px',
                ],
                'section_registry' => [
                    ['type' => 'incoming_call', 'label' => 'Incoming Call', 'defaultEnabled' => true, 'defaultOrder' => 0],
                    ['type' => 'palace_hero', 'label' => 'Palace Hero', 'defaultEnabled' => true, 'defaultOrder' => 1],
                    ['type' => 'overlays', 'label' => 'Petals & Fanush', 'defaultEnabled' => true, 'defaultOrder' => 2],
                    ['type' => 'meet_couple', 'label' => 'Meet The Couple', 'defaultEnabled' => true, 'defaultOrder' => 3],
                    ['type' => 'save_the_date', 'label' => 'Save The Date', 'defaultEnabled' => true, 'defaultOrder' => 4],
                    ['type' => 'gallery', 'label' => 'Photo Memories', 'defaultEnabled' => true, 'defaultOrder' => 5],
                    ['type' => 'events', 'label' => 'Functions', 'defaultEnabled' => true, 'defaultOrder' => 6],
                    ['type' => 'contacts', 'label' => 'Contacts', 'defaultEnabled' => true, 'defaultOrder' => 7],
                    ['type' => 'rsvp', 'label' => 'RSVP', 'defaultEnabled' => true, 'defaultOrder' => 8],
                    ['type' => 'closing', 'label' => 'Closing', 'defaultEnabled' => true, 'defaultOrder' => 9],
                ],
                'capabilities' => [
                    'supportsCinematicCall' => true,
                    'supports3d' => false,
                    'supportsOverlays' => true,
                ],
            ],
            [
                'slug' => 'night',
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
                'section_registry' => [
                    ['type' => 'incoming_call', 'label' => 'Incoming Call', 'defaultEnabled' => true, 'defaultOrder' => 0],
                    ['type' => 'palace_hero', 'label' => 'Palace Hero', 'defaultEnabled' => true, 'defaultOrder' => 1],
                    ['type' => 'overlays', 'label' => 'Petals & Fanush', 'defaultEnabled' => true, 'defaultOrder' => 2],
                    ['type' => 'meet_couple', 'label' => 'Meet The Couple', 'defaultEnabled' => true, 'defaultOrder' => 3],
                    ['type' => 'save_the_date', 'label' => 'Save The Date', 'defaultEnabled' => true, 'defaultOrder' => 4],
                    ['type' => 'gallery', 'label' => 'Photo Memories', 'defaultEnabled' => true, 'defaultOrder' => 5],
                    ['type' => 'events', 'label' => 'Functions', 'defaultEnabled' => true, 'defaultOrder' => 6],
                    ['type' => 'contacts', 'label' => 'Contacts', 'defaultEnabled' => true, 'defaultOrder' => 7],
                    ['type' => 'rsvp', 'label' => 'RSVP', 'defaultEnabled' => true, 'defaultOrder' => 8],
                    ['type' => 'closing', 'label' => 'Closing', 'defaultEnabled' => true, 'defaultOrder' => 9],
                ],
                'capabilities' => [
                    'supportsCinematicCall' => true,
                    'supports3d' => false,
                    'supportsOverlays' => true,
                ],
            ],
            [
                'slug' => 'garden',
                'name' => 'Garden Soirée',
                'description' => 'Daylight florals, soft serif, photo-led meet — no palace terrace.',
                'preview_image' => '/invitation/royal/Watercolor-Pink-Floral-Corner-Garland.webp',
                'status' => 'published',
                'is_system' => true,
                'default_tokens' => [
                    'color' => [
                        'brand' => '#2F4A3C',
                        'accent' => '#C4A574',
                        'surface' => '#F5F0E6',
                        'ink' => '#2A332C',
                        'blush' => '#E8D5C4',
                    ],
                    'typography' => [
                        'display' => "'Playfair Display', Georgia, serif",
                        'script' => "'Great Vibes', cursive",
                        'sans' => "'Outfit', 'Segoe UI', sans-serif",
                    ],
                    'motion' => [
                        'durationFast' => '160ms',
                        'durationSlow' => '800ms',
                        'easeOut' => 'cubic-bezier(0.22, 1, 0.36, 1)',
                    ],
                    'radius' => '16px',
                ],
                'section_registry' => [
                    ['type' => 'palace_hero', 'label' => 'Garden Hero', 'defaultEnabled' => true, 'defaultOrder' => 0, 'layoutVariants' => ['photo_band']],
                    ['type' => 'overlays', 'label' => 'Petals', 'defaultEnabled' => true, 'defaultOrder' => 1],
                    ['type' => 'meet_couple', 'label' => 'Meet The Couple', 'defaultEnabled' => true, 'defaultOrder' => 2],
                    ['type' => 'save_the_date', 'label' => 'Save The Date', 'defaultEnabled' => true, 'defaultOrder' => 3],
                    ['type' => 'gallery', 'label' => 'Gallery', 'defaultEnabled' => true, 'defaultOrder' => 4],
                    ['type' => 'events', 'label' => 'Celebrations', 'defaultEnabled' => true, 'defaultOrder' => 5],
                    ['type' => 'contacts', 'label' => 'Contacts', 'defaultEnabled' => true, 'defaultOrder' => 6],
                    ['type' => 'rsvp', 'label' => 'RSVP', 'defaultEnabled' => true, 'defaultOrder' => 7],
                    ['type' => 'closing', 'label' => 'Closing', 'defaultEnabled' => true, 'defaultOrder' => 8],
                ],
                'capabilities' => [
                    'supportsCinematicCall' => false,
                    'supports3d' => false,
                    'supportsOverlays' => true,
                ],
            ],
            [
                'slug' => 'minimal',
                'name' => 'Modern Minimal',
                'description' => 'Typographic hero, restrained motion, editorial gallery.',
                'preview_image' => '/invitation/royal/Heart-Gold.png',
                'status' => 'published',
                'is_system' => true,
                'default_tokens' => [
                    'color' => [
                        'brand' => '#111111',
                        'accent' => '#8B3A4B',
                        'surface' => '#FAFAF8',
                        'ink' => '#1A1A1A',
                        'blush' => '#F0EDEA',
                    ],
                    'typography' => [
                        'display' => "'Playfair Display', Georgia, serif",
                        'script' => "'Cormorant Garamond', Georgia, serif",
                        'sans' => "'Outfit', 'Segoe UI', sans-serif",
                    ],
                    'motion' => [
                        'durationFast' => '140ms',
                        'durationSlow' => '600ms',
                        'easeOut' => 'cubic-bezier(0.25, 1, 0.5, 1)',
                    ],
                    'radius' => '4px',
                ],
                'section_registry' => [
                    ['type' => 'palace_hero', 'label' => 'Type Hero', 'defaultEnabled' => true, 'defaultOrder' => 0, 'layoutVariants' => ['type_only']],
                    ['type' => 'meet_couple', 'label' => 'The Couple', 'defaultEnabled' => true, 'defaultOrder' => 1],
                    ['type' => 'save_the_date', 'label' => 'The Date', 'defaultEnabled' => true, 'defaultOrder' => 2],
                    ['type' => 'gallery', 'label' => 'Gallery', 'defaultEnabled' => true, 'defaultOrder' => 3],
                    ['type' => 'events', 'label' => 'Schedule', 'defaultEnabled' => true, 'defaultOrder' => 4],
                    ['type' => 'rsvp', 'label' => 'RSVP', 'defaultEnabled' => true, 'defaultOrder' => 5],
                    ['type' => 'closing', 'label' => 'Closing', 'defaultEnabled' => true, 'defaultOrder' => 6],
                ],
                'capabilities' => [
                    'supportsCinematicCall' => false,
                    'supports3d' => false,
                    'supportsOverlays' => false,
                ],
            ],
        ];

        foreach ($themes as $row) {
            $theme = Theme::query()->updateOrCreate(
                ['slug' => $row['slug']],
                $row
            );

            if (! $theme->versions()->exists()) {
                ThemeVersion::create([
                    'theme_id' => $theme->id,
                    'version' => 1,
                    'registry' => $theme->section_registry,
                    'default_tokens' => $theme->default_tokens,
                    'section_defs' => $theme->section_registry,
                ]);
            }
        }

        $royal = Theme::query()->where('slug', 'royal')->first();
        $settings = SiteSetting::current();
        if (! $settings->active_theme_id && $royal) {
            $settings->update([
                'active_theme_id' => $royal->id,
                'status' => 'published',
            ]);
        }

        if (SiteSection::query()->count() === 0) {
            $defaults = [
                [
                    'theme_section_type' => 'hero',
                    'enabled' => true,
                    'sort_order' => 0,
                    'content' => [
                        'eyebrow' => 'Digital wedding invitations',
                        'headline' => 'Invitations that open|*like a film.*',
                        'subcopy' => 'An incoming wedding call, a palace terrace, an RSVP in one tap. Design it, preview it and publish it from one studio.',
                        'cta_label' => 'View a sample invite',
                        'cta_href' => '/samples',
                    ],
                ],
                [
                    'theme_section_type' => 'value_props',
                    'enabled' => true,
                    'sort_order' => 1,
                    'content' => [
                        'headline' => 'Made for the evening,|*not the inbox.*',
                        'items' => [
                            ['title' => 'Theme worlds', 'body' => 'Royal Palace, Midnight Palace, Garden and Minimal each have their own light, type, motion and scenes.'],
                            ['title' => 'Draft, preview, publish', 'body' => 'Edit privately, share a signed preview link, publish a snapshot and roll back in one click.'],
                            ['title' => 'RSVP inside the invite', 'body' => 'Guests reply where they read. Attending and pending counts land in your studio.'],
                        ],
                    ],
                ],
                [
                    'theme_section_type' => 'theme_showcase',
                    'enabled' => true,
                    'sort_order' => 2,
                    'content' => [
                        'headline' => 'Four worlds|to begin with',
                        'body' => 'Each theme is its own composition. Choose one per celebration, then make it yours.',
                    ],
                ],
                [
                    'theme_section_type' => 'how_it_works',
                    'enabled' => true,
                    'sort_order' => 3,
                    'content' => [
                        'headline' => 'From blank page|to *guest list*',
                        'steps' => [
                            ['title' => 'Choose a world', 'body' => 'Royal Palace, Midnight Palace, Garden Soirée or Modern Minimal.'],
                            ['title' => 'Compose the story', 'body' => 'Couple, functions, gallery and RSVP. Reorder and hide sections freely.'],
                            ['title' => 'Send the link', 'body' => 'Publish to /invite/your-names and share it anywhere.'],
                        ],
                    ],
                ],
                [
                    'theme_section_type' => 'pricing_or_cta',
                    'enabled' => true,
                    'sort_order' => 4,
                    'content' => [
                        'headline' => 'Your guests are waiting|for *the call.*',
                        'cta_label' => 'Open the Studio',
                        'cta_href' => '/admin',
                    ],
                ],
                [
                    'theme_section_type' => 'footer',
                    'enabled' => true,
                    'sort_order' => 5,
                    'content' => [
                        'text' => 'The invitation studio for celebrations that deserve an entrance.',
                    ],
                ],
            ];

            foreach ($defaults as $section) {
                SiteSection::create($section);
            }
        }
    }
}
