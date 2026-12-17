<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

class MediaAsset extends Model
{
    /** Files that ship with the site build; indexed for reuse but never moved or deleted. */
    public const SOURCE_SITE = 'site';

    public const SOURCE_UPLOAD = 'upload';

    protected $fillable = [
        'name',
        'original_name',
        'path',
        'url',
        'thumb_path',
        'disk',
        'source',
        'mime',
        'kind',
        'size',
        'hash',
        'width',
        'height',
        'alt',
        'folder',
        'tags',
        'theme_id',
        'invitation_id',
        'uploaded_by',
        'customer_id',
        'cdn_url',
    ];

    protected function casts(): array
    {
        return [
            'tags' => 'array',
            'size' => 'integer',
            'width' => 'integer',
            'height' => 'integer',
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

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function publicUrl(): string
    {
        return $this->cdn_url ?: $this->url;
    }

    public function thumbUrl(): ?string
    {
        return $this->thumb_path ? url(Storage::disk('public')->url($this->thumb_path)) : null;
    }

    public function isSiteAsset(): bool
    {
        return $this->source === self::SOURCE_SITE;
    }

    public function extension(): string
    {
        return strtolower(pathinfo($this->path, PATHINFO_EXTENSION));
    }

    public function toAdminArray(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name ?: basename($this->path),
            'original_name' => $this->original_name,
            'path' => $this->path,
            'url' => $this->publicUrl(),
            'thumb_url' => $this->thumbUrl(),
            'kind' => $this->kind,
            'mime' => $this->mime,
            'format' => strtoupper($this->extension()),
            'size' => $this->size,
            'width' => $this->width,
            'height' => $this->height,
            'alt' => $this->alt,
            'folder' => $this->folder,
            'tags' => $this->tags ?? [],
            'source' => $this->source,
            'read_only' => $this->isSiteAsset(),
            'cdn_url' => $this->cdn_url,
            'uploaded_by' => $this->relationLoaded('uploader') && $this->uploader ? $this->uploader->name : null,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
