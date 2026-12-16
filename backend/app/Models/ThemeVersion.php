<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ThemeVersion extends Model
{
    protected $fillable = [
        'theme_id',
        'version',
        'registry',
        'default_tokens',
        'section_defs',
    ];

    protected function casts(): array
    {
        return [
            'registry' => 'array',
            'default_tokens' => 'array',
            'section_defs' => 'array',
        ];
    }

    public function theme(): BelongsTo
    {
        return $this->belongsTo(Theme::class);
    }
}
