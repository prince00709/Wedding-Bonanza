<?php

namespace Database\Seeders;

use App\Models\Contact;
use App\Models\CoupleDetail;
use App\Models\Event;
use App\Models\FamilyDetail;
use App\Models\Invitation;
use App\Models\ThemeSetting;
use App\Models\User;
use App\Models\Venue;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        User::query()->updateOrCreate(
            ['email' => 'admin@weddingbonanza.com'],
            [
                'name' => 'Wedding Admin',
                'password' => Hash::make('password'),
                'role' => 'admin',
            ]
        );

        $invitation = Invitation::query()->updateOrCreate(
            ['slug' => 'demo'],
            [
                'title' => 'Aria & Julian Wedding',
                'status' => 'published',
                'wedding_date' => now()->addMonths(3)->toDateString(),
                'wedding_time' => '17:00',
                'invitation_message' => 'With joyful hearts, our families invite you to celebrate the union of love, grace, and lifelong devotion.',
                'closing_message' => 'Your presence is the greatest gift. We cannot wait to celebrate with you.',
                'music_enabled' => true,
                'primary_color' => '#4A0E1F',
                'accent_color' => '#D4AF7A',
                'is_active' => true,
            ]
        );

        CoupleDetail::query()->updateOrCreate(
            ['invitation_id' => $invitation->id],
            [
                'bride_first_name' => 'Aria',
                'bride_last_name' => 'Moreau',
                'bride_full_name' => 'Aria Moreau',
                'bride_bio' => 'A lover of poetry, gardens, and quiet evenings filled with music.',
                'groom_first_name' => 'Julian',
                'groom_last_name' => 'Vale',
                'groom_full_name' => 'Julian Vale',
                'groom_bio' => 'An architect of dreams, devoted to craftsmanship and kindness.',
                'couple_story' => 'They met beneath autumn lights at a gallery opening and have been writing their story ever since — one shared sunrise at a time.',
            ]
        );

        ThemeSetting::query()->updateOrCreate(
            ['invitation_id' => $invitation->id],
            [
                'ring_instruction_text' => 'Tap the ring to open your invitation',
                'card_headline' => 'You are invited',
                'hall_ambiance' => 'warm',
                'particle_intensity' => 0.7,
                'enable_audio' => true,
            ]
        );

        if ($invitation->family()->count() === 0) {
            FamilyDetail::insert([
                [
                    'invitation_id' => $invitation->id,
                    'side' => 'bride',
                    'role' => 'Parents of the Bride',
                    'name' => 'Elena & Marcus Moreau',
                    'description' => 'With love and blessings',
                    'sort_order' => 1,
                    'created_at' => now(),
                    'updated_at' => now(),
                ],
                [
                    'invitation_id' => $invitation->id,
                    'side' => 'groom',
                    'role' => 'Parents of the Groom',
                    'name' => 'Isabelle & Thomas Vale',
                    'description' => 'With pride and joy',
                    'sort_order' => 2,
                    'created_at' => now(),
                    'updated_at' => now(),
                ],
            ]);
        }

        if ($invitation->events()->count() === 0) {
            Event::insert([
                [
                    'invitation_id' => $invitation->id,
                    'title' => 'Ceremony',
                    'description' => 'Exchange of vows in the grand hall',
                    'event_date' => $invitation->wedding_date,
                    'start_time' => '17:00:00',
                    'end_time' => '18:00:00',
                    'venue_name' => 'Maison Lumière Grand Hall',
                    'venue_address' => '12 Rue de la Couronne',
                    'dress_code' => 'Black tie optional',
                    'sort_order' => 1,
                    'created_at' => now(),
                    'updated_at' => now(),
                ],
                [
                    'invitation_id' => $invitation->id,
                    'title' => 'Cocktail Hour',
                    'description' => 'Champagne and canapés in the garden court',
                    'event_date' => $invitation->wedding_date,
                    'start_time' => '18:15:00',
                    'end_time' => '19:00:00',
                    'venue_name' => 'Garden Court',
                    'venue_address' => '12 Rue de la Couronne',
                    'dress_code' => null,
                    'sort_order' => 2,
                    'created_at' => now(),
                    'updated_at' => now(),
                ],
                [
                    'invitation_id' => $invitation->id,
                    'title' => 'Reception Dinner',
                    'description' => 'An evening of dining, dancing, and celebration',
                    'event_date' => $invitation->wedding_date,
                    'start_time' => '19:30:00',
                    'end_time' => '23:30:00',
                    'venue_name' => 'Crystal Ballroom',
                    'venue_address' => '12 Rue de la Couronne',
                    'dress_code' => null,
                    'sort_order' => 3,
                    'created_at' => now(),
                    'updated_at' => now(),
                ],
            ]);
        }

        if ($invitation->venues()->count() === 0) {
            Venue::create([
                'invitation_id' => $invitation->id,
                'name' => 'Maison Lumière',
                'address' => '12 Rue de la Couronne',
                'city' => 'Paris',
                'state' => 'Île-de-France',
                'country' => 'France',
                'postal_code' => '75001',
                'latitude' => 48.8606,
                'longitude' => 2.3376,
                'map_link' => 'https://maps.google.com/?q=48.8606,2.3376',
                'description' => 'A historic venue wrapped in gold light, velvet drapery, and timeless elegance.',
            ]);
        }

        if ($invitation->contacts()->count() === 0) {
            Contact::insert([
                [
                    'invitation_id' => $invitation->id,
                    'label' => 'Wedding Coordinator',
                    'name' => 'Sophie Laurent',
                    'phone' => '+33 1 23 45 67 89',
                    'email' => 'sophie@maisonlumiere.example',
                    'whatsapp' => '+33123456789',
                    'sort_order' => 1,
                    'created_at' => now(),
                    'updated_at' => now(),
                ],
                [
                    'invitation_id' => $invitation->id,
                    'label' => 'Groom\'s Family',
                    'name' => 'Thomas Vale',
                    'phone' => '+33 6 12 34 56 78',
                    'email' => null,
                    'whatsapp' => '+33612345678',
                    'sort_order' => 2,
                    'created_at' => now(),
                    'updated_at' => now(),
                ],
            ]);
        }
    }
}
