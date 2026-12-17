<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SiteSetting extends Model
{
    protected $fillable = [
        'active_theme_id',
        'feature_flags',
        'theme_overrides',
        'meta',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'feature_flags' => 'array',
            'theme_overrides' => 'array',
            'meta' => 'array',
        ];
    }

    public function activeTheme(): BelongsTo
    {
        return $this->belongsTo(Theme::class, 'active_theme_id');
    }

    public static function current(): self
    {
        return static::query()->firstOrCreate([], [
            'status' => 'draft',
            'feature_flags' => [],
        ]);
    }
}
