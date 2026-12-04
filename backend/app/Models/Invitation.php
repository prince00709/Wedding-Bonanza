<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Str;

class Invitation extends Model
{
    protected $fillable = [
        'uuid',
        'slug',
        'title',
        'status',
        'wedding_date',
        'wedding_time',
        'invitation_message',
        'closing_message',
        'cover_image',
        'music_url',
        'music_enabled',
        'primary_color',
        'accent_color',
        'is_active',
        'meta',
    ];

    protected function casts(): array
    {
        return [
            'wedding_date' => 'date',
            'music_enabled' => 'boolean',
            'is_active' => 'boolean',
            'meta' => 'array',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (Invitation $invitation) {
            if (empty($invitation->uuid)) {
                $invitation->uuid = (string) Str::uuid();
            }
        });
    }

    public function couple(): HasOne
    {
        return $this->hasOne(CoupleDetail::class);
    }

    public function family(): HasMany
    {
        return $this->hasMany(FamilyDetail::class)->orderBy('sort_order');
    }

    public function events(): HasMany
    {
        return $this->hasMany(Event::class)->orderBy('sort_order');
    }

    public function venues(): HasMany
    {
        return $this->hasMany(Venue::class);
    }

    public function gallery(): HasMany
    {
        return $this->hasMany(GalleryItem::class)->orderBy('sort_order');
    }

    public function rsvps(): HasMany
    {
        return $this->hasMany(Rsvp::class)->latest();
    }

    public function contacts(): HasMany
    {
        return $this->hasMany(Contact::class)->orderBy('sort_order');
    }

    public function theme(): HasOne
    {
        return $this->hasOne(ThemeSetting::class);
    }

    public function scopePublished($query)
    {
        return $query->where('status', 'published')->where('is_active', true);
    }

    public function toPublicArray(): array
    {
        $this->loadMissing([
            'couple',
            'family',
            'events',
            'venues',
            'gallery',
            'contacts',
            'theme',
        ]);

        return [
            'id' => $this->id,
            'uuid' => $this->uuid,
            'slug' => $this->slug,
            'title' => $this->title,
            'status' => $this->status,
            'wedding_date' => optional($this->wedding_date)?->format('Y-m-d'),
            'wedding_time' => $this->wedding_time,
            'invitation_message' => $this->invitation_message,
            'closing_message' => $this->closing_message,
            'cover_image' => $this->cover_image,
            'music_url' => $this->music_url,
            'music_enabled' => $this->music_enabled,
            'primary_color' => $this->primary_color,
            'accent_color' => $this->accent_color,
            'couple' => $this->couple,
            'family' => $this->family,
            'events' => $this->events,
            'venues' => $this->venues,
            'gallery' => $this->gallery,
            'contacts' => $this->contacts,
            'theme' => $this->theme,
        ];
    }
}
