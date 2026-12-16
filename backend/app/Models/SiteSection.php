<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SiteSection extends Model
{
    protected $fillable = [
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

    public function toPublicArray(): array
    {
        return [
            'id' => $this->id,
            'surface' => 'marketing',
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
