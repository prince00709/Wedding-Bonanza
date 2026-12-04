<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ThemeSetting extends Model
{
    protected $fillable = [
        'invitation_id',
        'ring_instruction_text',
        'card_headline',
        'hall_ambiance',
        'particle_intensity',
        'enable_audio',
        'custom_css',
    ];

    protected function casts(): array
    {
        return [
            'particle_intensity' => 'float',
            'enable_audio' => 'boolean',
        ];
    }

    public function invitation(): BelongsTo
    {
        return $this->belongsTo(Invitation::class);
    }
}
