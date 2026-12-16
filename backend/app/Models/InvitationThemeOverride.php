<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class InvitationThemeOverride extends Model
{
    protected $fillable = [
        'invitation_id',
        'tokens',
        'section_style',
        'custom_css',
    ];

    protected function casts(): array
    {
        return [
            'tokens' => 'array',
            'section_style' => 'array',
            'custom_css' => 'array',
        ];
    }

    public function invitation(): BelongsTo
    {
        return $this->belongsTo(Invitation::class);
    }
}
