<?php

namespace App\Services\Invitations;

use App\Models\Invitation;
use App\Models\InvitationLink;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class SlugService
{
    public const RESERVED = [
        'admin', 'account', 'api', 'checkout', 'themes', 'samples', 'pricing', 'terms', 'privacy',
        'refund-policy', 'contact', 'faq', 'login', 'register', 'demo', 'invite', 'i', 'studio', 'support',
    ];

    public function provisional(): string
    {
        do {
            $slug = 'invite-'.Str::lower(Str::random(6));
        } while ($this->taken($slug));

        return $slug;
    }

    public function normalise(string $value): string
    {
        return Str::of($value)->ascii()->lower()->replaceMatches('/[^a-z0-9]+/', '-')->trim('-')->limit(60, '')->toString();
    }

    public function suggest(Invitation $invitation): string
    {
        $invitation->loadMissing('couple');
        $c = $invitation->couple;
        $base = $this->normalise(trim(($c?->bride_first_name ?? '').' '.($c?->groom_first_name ?? '').' '.($invitation->wedding_date?->format('Y') ?? '')));
        $base = $base !== '' ? $base : 'our-wedding';
        $slug = $base;
        $n = 2;
        while ($this->taken($slug, $invitation->id)) {
            $slug = $base.'-'.$n++;
        }

        return $slug;
    }

    public function taken(string $slug, ?int $exceptInvitationId = null): bool
    {
        $inv = Invitation::where('slug', $slug)->when($exceptInvitationId, fn ($q) => $q->where('id', '!=', $exceptInvitationId))->exists();
        $link = InvitationLink::where('slug', $slug)->when($exceptInvitationId, fn ($q) => $q->where('invitation_id', '!=', $exceptInvitationId))->exists();

        return $inv || $link;
    }

    /** Renames the live link and keeps the old one as a redirect so links already shared keep working. */
    public function change(Invitation $invitation, string $requested): Invitation
    {
        $slug = $this->normalise($requested);
        $allowed = (int) ($invitation->entitlements['slug_changes'] ?? 1);

        if (strlen($slug) < 3) {
            throw ValidationException::withMessages(['slug' => 'Use at least 3 letters or numbers.']);
        }
        if (in_array($slug, self::RESERVED, true)) {
            throw ValidationException::withMessages(['slug' => 'That link is reserved. Try another.']);
        }
        if ($slug === $invitation->slug) {
            return $invitation;
        }
        if ($this->taken($slug, $invitation->id)) {
            throw ValidationException::withMessages(['slug' => 'That link is already taken.']);
        }
        if ($invitation->slug_changes >= $allowed) {
            throw ValidationException::withMessages(['slug' => 'You have used all your link changes.']);
        }

        return DB::transaction(function () use ($invitation, $slug) {
            InvitationLink::where('invitation_id', $invitation->id)->where('slug', $slug)->delete();
            InvitationLink::firstOrCreate(['slug' => $invitation->slug], ['invitation_id' => $invitation->id]);
            $invitation->update(['slug' => $slug, 'slug_changes' => $invitation->slug_changes + 1]);

            return $invitation->fresh();
        });
    }
}
