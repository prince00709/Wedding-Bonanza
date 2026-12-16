<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class InvitationSection extends Model
{
    protected $fillable = [
        'invitation_id',
        'theme_section_type',
        'enabled',
        'sort_order',
        'layout_variant',
        'content',
        'style',
        'visibility',
        'media_refs',
    ];

    protected function casts(): array
    {
        return [
            'enabled' => 'boolean',
            'content' => 'array',
            'style' => 'array',
            'visibility' => 'array',
            'media_refs' => 'array',
        ];
    }

    public function invitation(): BelongsTo
    {
        return $this->belongsTo(Invitation::class);
    }

    public function toPublicArray(): array
    {
        return [
            'id' => $this->id,
            'surface' => 'invitation',
            'theme_section_type' => $this->theme_section_type,
            'enabled' => $this->enabled,
            'sort_order' => $this->sort_order,
            'layout_variant' => $this->layout_variant,
            'content' => $this->content,
            'style' => $this->style,
            'visibility' => $this->visibility,
            'media_refs' => $this->media_refs,
        ];
    }
}
