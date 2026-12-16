<?php

use App\Models\ContentSnapshot;
use Illuminate\Database\Migrations\Migration;

/**
 * The public homepage serves the latest published marketing snapshot, so it needs the same
 * "four worlds" copy update as the live sections. Only untouched default strings change.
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
        ContentSnapshot::query()->where('surface', 'marketing')->each(function (ContentSnapshot $snapshot) use ($map) {
            $payload = $snapshot->payload;
            if (! is_array($payload)) {
                return;
            }
            array_walk_recursive($payload, function (&$value) use ($map) {
                if (is_string($value) && isset($map[$value])) {
                    $value = $map[$value];
                }
            });
            if ($payload !== $snapshot->payload) {
                $snapshot->payload = $payload;
                $snapshot->save();
            }
        });
    }
};
