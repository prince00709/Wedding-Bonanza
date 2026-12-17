<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Theme extends Model
{
    protected $fillable = [
        'slug',
        'name',
        'description',
        'preview_image',
        'status',
        'default_tokens',
        'section_registry',
        'capabilities',
        'is_system',
        'tagline',
        'category',
        'price',
        'compare_at_price',
        'currency',
        'is_purchasable',
        'featured',
        'sort_order',
        'includes',
        'art',
        'demo_invitation_id',
    ];

    protected function casts(): array
    {
        return [
            'default_tokens' => 'array',
            'section_registry' => 'array',
            'capabilities' => 'array',
            'is_system' => 'boolean',
            'price' => 'integer',
            'compare_at_price' => 'integer',
            'is_purchasable' => 'boolean',
            'featured' => 'boolean',
            'sort_order' => 'integer',
            'includes' => 'array',
            'art' => 'array',
        ];
    }

    public function versions(): HasMany
    {
        return $this->hasMany(ThemeVersion::class);
    }

    public function invitations(): HasMany
    {
        return $this->hasMany(Invitation::class);
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class, 'theme_id');
    }

    public function scopePublished($query)
    {
        return $query->where('status', 'published');
    }

    public function demoInvitation(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(Invitation::class, 'demo_invitation_id');
    }

    public function toStoreArray(): array
    {
        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'name' => $this->name,
            'tagline' => $this->tagline,
            'description' => $this->description,
            'category' => $this->category,
            'price' => $this->price,
            'compare_at_price' => $this->compare_at_price,
            'currency' => $this->currency,
            'is_purchasable' => $this->is_purchasable,
            'featured' => $this->featured,
            'includes' => $this->includes ?? [],
            'art' => $this->art ?? [],
            'preview_image' => $this->preview_image,
            'demo_slug' => $this->demoInvitation?->slug,
        ];
    }

    public function toCatalogArray(): array
    {
        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'name' => $this->name,
            'description' => $this->description,
            'preview_image' => $this->preview_image,
            'status' => $this->status,
            'default_tokens' => $this->default_tokens,
            'section_registry' => $this->section_registry,
            'capabilities' => $this->capabilities,
            'art' => $this->art ?? [],
            'is_system' => $this->is_system,
        ];
    }
}
