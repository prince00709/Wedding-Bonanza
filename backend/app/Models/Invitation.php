<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Str;

class Invitation extends Model
{
    protected $fillable = [
        'uuid',
        'theme_id',
        'customer_id',
        'order_id',
        'lifecycle',
        'published_at',
        'expires_at',
        'slug_changes',
        'entitlements',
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
        'theme_overrides',
        'preview_token',
        'preview_token_expires_at',
    ];

    protected function casts(): array
    {
        return [
            'wedding_date' => 'date',
            'music_enabled' => 'boolean',
            'is_active' => 'boolean',
            'meta' => 'array',
            'theme_overrides' => 'array',
            'preview_token_expires_at' => 'datetime',
            'published_at' => 'datetime',
            'expires_at' => 'datetime',
            'entitlements' => 'array',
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

    public function catalogTheme(): BelongsTo
    {
        return $this->belongsTo(Theme::class, 'theme_id');
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    public function links(): HasMany
    {
        return $this->hasMany(InvitationLink::class);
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

    public function sections(): HasMany
    {
        return $this->hasMany(InvitationSection::class)->orderBy('sort_order');
    }

    public function themeOverride(): HasOne
    {
        return $this->hasOne(InvitationThemeOverride::class);
    }

    public function snapshots(): HasMany
    {
        return $this->hasMany(ContentSnapshot::class, 'subject_id')
            ->where('surface', 'invitation')
            ->latest();
    }

    public function scopePublished($query)
    {
        return $query->where('status', 'published')->where('is_active', true)
            ->where(fn ($q) => $q->whereNull('lifecycle')->orWhereNotIn('lifecycle', ['paused', 'archived', 'expired']))
            ->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()));
    }

    public function issuePreviewToken(int $minutes = 60): string
    {
        $token = Str::random(48);
        $this->forceFill([
            'preview_token' => hash('sha256', $token),
            'preview_token_expires_at' => now()->addMinutes($minutes),
        ])->save();

        return $token;
    }

    public function previewTokenValid(?string $plain): bool
    {
        if (! $plain || ! $this->preview_token || ! $this->preview_token_expires_at) {
            return false;
        }

        if ($this->preview_token_expires_at->isPast()) {
            return false;
        }

        return hash_equals($this->preview_token, hash('sha256', $plain));
    }

    public function ensureDefaultSections(): void
    {
        if ($this->sections()->exists()) {
            return;
        }

        $theme = $this->catalogTheme;
        $registry = $theme?->section_registry ?? [];

        foreach ($registry as $index => $def) {
            InvitationSection::create([
                'invitation_id' => $this->id,
                'theme_section_type' => $def['type'] ?? 'meet_couple',
                'enabled' => $def['defaultEnabled'] ?? true,
                'sort_order' => $def['defaultOrder'] ?? $index,
                'layout_variant' => $def['layoutVariants'][0] ?? null,
                'content' => [],
                'style' => [],
            ]);
        }
    }

    public function buildPublishPayload(): array
    {
        $this->loadMissing([
            'couple', 'family', 'events', 'venues', 'gallery', 'contacts',
            'theme', 'sections', 'themeOverride', 'catalogTheme',
        ]);

        return [
            'invitation' => $this->toArray(),
            'theme_slug' => $this->catalogTheme?->slug ?? 'royal',
            'sections' => $this->sections->map->toPublicArray()->values()->all(),
            'theme_overrides' => $this->themeOverride?->toArray() ?? $this->theme_overrides,
            'captured_at' => now()->toIso8601String(),
        ];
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
            'sections',
            'themeOverride',
            'catalogTheme',
        ]);

        $override = $this->themeOverride;
        $tokens = $override?->tokens ?? ($this->theme_overrides['tokens'] ?? null);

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
            'theme_id' => $this->theme_id,
            'theme_slug' => $this->catalogTheme?->slug ?? 'royal',
            'theme_catalog' => $this->catalogTheme?->toCatalogArray(),
            'theme_overrides' => [
                'tokens' => $tokens,
                'section_style' => $override?->section_style,
                'custom_css' => $override?->custom_css,
            ],
            'sections' => $this->sections->map->toPublicArray()->values()->all(),
        ];
    }
}
