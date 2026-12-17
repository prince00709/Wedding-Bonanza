<?php

namespace App\Support;

final class LoginAppearanceDefaults
{
    public static function config(): array
    {
        return [
            'brand' => [
                'mode' => 'text', // text | logo | logo_text
                'text' => 'Wedding Bonanza',
                'logo_url' => null,
                'logo_url_mobile' => null,
                'logo_media_id' => null,
                'logo_media_id_mobile' => null,
                'logo_height' => 36,
                'logo_height_mobile' => 28,
                'show_mark' => true,
                'text_style' => [
                    'font_family' => 'custom', // display | sans | custom
                    'custom_font' => 'var(--font-fraktur)',
                    'font_size' => 30,
                    'font_weight' => 700,
                    'letter_spacing' => 0.04,
                    'text_transform' => 'none',
                    'color' => '',
                    'align' => 'left',
                ],
            ],
            'nav' => [
                'enabled' => true,
                'links' => [
                    ['label' => 'Home', 'href' => '/'],
                    ['label' => 'Themes', 'href' => '/themes'],
                    ['label' => 'Sample Invites', 'href' => '/samples'],
                    ['label' => 'Studio', 'href' => '/admin'],
                ],
                'show_actions' => true,
                'primary_cta_label' => 'View Invite',
                'primary_cta_href' => '/samples',
                'login_label' => 'Login',
            ],
            'auth' => [
                'kicker' => 'Welcome back',
                'headline' => 'Login to Your Studio',
                'lede' => 'Sign in to craft invitations, curate themes, and publish guest experiences with quiet precision.',
                'submit_label' => 'Login',
                'return_label' => 'Return to Wedding Bonanza',
                'return_href' => '/',
                'request_prefix' => 'Need studio access?',
                'request_label' => 'Request an account',
                'request_email' => 'admin@weddingbonanza.com',
                'email_placeholder' => 'you@studio.com',
                'password_placeholder' => 'Enter your password',
            ],
            'hero' => [
                'image_url' => '/invitation/studio/login-hero.jpg',
                'image_url_mobile' => null,
                'media_id' => null,
                'media_id_mobile' => null,
                'object_fit' => 'cover',
                'object_position' => '50% 40%',
                'object_position_mobile' => '50% 35%',
                'overlay_opacity' => 0.42,
                'overlay_color' => '#0b0708',
                'gradient' => 'linear-gradient(180deg, transparent 28%, rgba(11, 7, 8, 0.88) 100%)',
                'show_hairline' => true,
                'copy' => [
                    'visible' => true,
                    'align' => 'left',
                    'position' => 'bottom', // top | center | bottom
                    'kicker' => 'Crafted for celebration',
                    'headline' => 'Elegance Begins in the Studio',
                    'body' => 'Compose cinematic guest journeys — palace terraces, garden soirées, and quiet editorial invites — from one refined workspace.',
                ],
            ],
            'footer' => [
                'copyright' => 'Wedding Bonanza. All rights reserved.',
                'links' => [
                    ['label' => 'Privacy Policy', 'href' => '/privacy'],
                    ['label' => 'Terms of Service', 'href' => '/terms'],
                    ['label' => 'Cookie Policy', 'href' => '/cookies'],
                    ['label' => 'Accessibility', 'href' => '/accessibility'],
                ],
            ],
            'appearance' => [
                'colors' => [
                    'black' => '#0b0708',
                    'charcoal' => '#161012',
                    'burgundy' => '#4a0e1f',
                    'champagne' => '#c5a059',
                    'champagne_bright' => '#dfc07a',
                    'ivory' => '#f4efe6',
                    'muted' => 'rgba(244, 239, 230, 0.62)',
                    'line' => 'rgba(244, 239, 230, 0.12)',
                    'panel' => '',
                    'accent' => '',
                ],
                'layout' => [
                    'hero_ratio' => 0.48,
                    'auth_max_width' => 420,
                    'show_shadows' => true,
                    'show_decorative' => true,
                ],
                'motion' => [
                    'entrance_enabled' => true,
                    'parallax_enabled' => true,
                    'duration_scale' => 1,
                ],
                'typography' => [
                    'display_font' => '',
                    'body_font' => '',
                ],
            ],
        ];
    }

    public static function merge(?array $config): array
    {
        return array_replace_recursive(self::config(), is_array($config) ? $config : []);
    }
}
