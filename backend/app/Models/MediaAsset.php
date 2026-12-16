<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MediaAsset extends Model
{
    protected $fillable = [
        'path',
        'url',
        'disk',
        'mime',
        'size',
        'width',
        'height',
        'alt',
        'folder',
        'tags',
        'theme_id',
        'invitation_id',
        'uploaded_by',
        'cdn_url',
    ];

    protected function casts(): array
    {
        return [
            'tags' => 'array',
        ];
    }

    public function theme(): BelongsTo
    {
        return $this->belongsTo(Theme::class);
    }

    public function invitation(): BelongsTo
    {
        return $this->belongsTo(Invitation::class);
    }

    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }

    public function publicUrl(): string
    {
        return $this->cdn_url ?: $this->url;
    }
}
