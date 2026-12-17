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
                'button' => [
                    'style' => 'gold', // gold | solid | outline
                    'radius' => 999,
                ],
            ],
        ];
    }

    /** Saved values over the defaults. Lists (links) replace the default list instead of merging by index. */
    public static function merge(?array $config): array
    {
        return self::sanitize(self::mergeInto(self::config(), is_array($config) ? $config : []));
    }

    private static function mergeInto(array $base, array $over): array
    {
        foreach ($over as $key => $value) {
            if (is_array($value) && is_array($base[$key] ?? null) && ! array_is_list($base[$key])) {
                $base[$key] = self::mergeInto($base[$key], $value);
            } else {
                $base[$key] = $value;
            }
        }

        return $base;
    }

    private static function sanitize(array $c): array
    {
        $defaults = self::config();

        foreach ([['nav', 'links'], ['footer', 'links']] as [$group, $key]) {
            $links = is_array($c[$group][$key] ?? null) ? array_values($c[$group][$key]) : [];
            $c[$group][$key] = array_values(array_filter(array_map(fn ($l) => is_array($l) ? [
                'label' => mb_substr(trim((string) ($l['label'] ?? '')), 0, 40),
                'href' => self::href($l['href'] ?? ''),
            ] : null, array_slice($links, 0, 8)), fn ($l) => $l && $l['label'] !== ''));
        }
        $c['nav']['primary_cta_href'] = self::href($c['nav']['primary_cta_href'] ?? '', '/samples');
        $c['auth']['return_href'] = self::href($c['auth']['return_href'] ?? '', '/');

        // Free-text CSS values end up in inline style variables; refuse anything that could load or break out.
        $css = [
            ['brand', 'text_style', 'custom_font'],
            ['hero', 'gradient'],
            ['hero', 'object_position'],
            ['hero', 'object_position_mobile'],
            ['appearance', 'typography', 'display_font'],
            ['appearance', 'typography', 'body_font'],
        ];
        foreach ($css as $path) {
            $value = data_get($c, implode('.', $path));
            if (! is_string($value) || preg_match('/url\s*\(|expression|[;{}<>\\\\]|@import/i', $value)) {
                data_set($c, implode('.', $path), data_get($defaults, implode('.', $path)));
            }
        }
        $colors = array_map(fn ($k) => "appearance.colors.$k", array_keys($c['appearance']['colors'] ?? []));
        foreach ([...$colors, 'hero.overlay_color', 'brand.text_style.color'] as $path) {
            $value = data_get($c, $path);
            if ($value !== '' && $value !== null && ! preg_match('/^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\))$/i', (string) $value)) {
                data_set($c, $path, data_get($defaults, $path, ''));
            }
        }

        $style = $c['appearance']['button']['style'] ?? 'gold';
        $c['appearance']['button']['style'] = in_array($style, ['gold', 'solid', 'outline'], true) ? $style : 'gold';
        $c['appearance']['button']['radius'] = max(0, min(999, (int) ($c['appearance']['button']['radius'] ?? 999)));

        return $c;
    }

    private static function href(mixed $href, string $fallback = '/'): string
    {
        $href = trim((string) $href);

        return $href === '' || preg_match('~^(/(?!/)|https://|mailto:|tel:|#)~i', $href) ? $href : $fallback;
    }
}
