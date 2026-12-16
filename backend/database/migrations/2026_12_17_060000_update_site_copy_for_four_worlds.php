<?php

use App\Models\SiteSection;
use Illuminate\Database\Migrations\Migration;

/**
 * The marketing copy still said "three worlds" after Midnight Palace joined the catalog.
 * Only untouched default strings are replaced, so admin edits survive.
 */
return new class extends Migration
{
    private const SWAPS = [
        'Royal, Garden and Minimal are separate layouts with their own type, motion and scenes.' => 'Royal Palace, Midnight Palace, Garden and Minimal each have their own light, type, motion and scenes.',
        'Three worlds|to begin with' => 'Four worlds|to begin with',
        'Royal Palace, Garden Soirée or Modern Minimal.' => 'Royal Palace, Midnight Palace, Garden Soirée or Modern Minimal.',
    ];

    public function up(): void
    {
        $this->swap(self::SWAPS);
    }

    public function down(): void
    {
        $this->swap(array_flip(self::SWAPS));
    }

    private function swap(array $map): void
    {
        SiteSection::query()->each(function (SiteSection $section) use ($map) {
            $content = $section->content;
            if (! is_array($content)) {
                return;
            }
            array_walk_recursive($content, function (&$value) use ($map) {
                if (is_string($value) && isset($map[$value])) {
                    $value = $map[$value];
                }
            });
            if ($content !== $section->content) {
                $section->content = $content;
                $section->save();
            }
        });
    }
};
