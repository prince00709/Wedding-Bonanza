<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $now = now();
        $includes = [
            'One live invitation link, yours to share anywhere',
            'Couple, family, events, venues, gallery and contacts',
            'RSVP inside the invitation with a live guest list',
            'Unlimited edits and re-publishing until the wedding',
            'Link stays live until 90 days after the wedding',
        ];

        $designs = [
            'royal' => [
                'tagline' => 'A palace at dusk, lanterns rising over the lake.',
                'category' => 'Grand & traditional',
                'price' => 249900,
                'compare_at_price' => 349900,
                'featured' => true,
                'sort_order' => 1,
                'art' => ['cover' => '/invitation/royal/Dreamy-Pink-Palace-Lake-Terrace.webp', 'scene' => '/invitation/royal/Wedding-Corridor.webp'],
            ],
            'garden' => [
                'tagline' => 'Botanical light, linen and a garden in full bloom.',
                'category' => 'Garden & daytime',
                'price' => 199900,
                'compare_at_price' => null,
                'featured' => true,
                'sort_order' => 2,
                'art' => ['cover' => '/invitation/royal/Romantic-Palace-Terrace-by-the-Lake.webp', 'scene' => '/invitation/royal/Sunset-Terrace.webp'],
            ],
            'minimal' => [
                'tagline' => 'Editorial type, quiet colour, nothing extra.',
                'category' => 'Modern & minimal',
                'price' => 149900,
                'compare_at_price' => null,
                'featured' => false,
                'sort_order' => 3,
                'art' => ['cover' => '/invitation/stage-source.jpg', 'scene' => '/invitation/royal/Sunset-Terrace.webp'],
            ],
        ];

        $demoId = DB::table('invitations')->where('slug', 'demo')->value('id');

        foreach ($designs as $slug => $data) {
            DB::table('themes')->where('slug', $slug)->update([
                ...$data,
                'art' => json_encode($data['art']),
                'includes' => json_encode($includes),
                'currency' => 'BDT',
                'is_purchasable' => true,
                'demo_invitation_id' => $demoId,
                'updated_at' => $now,
            ]);
        }

        DB::table('addons')->insert([
            ['key' => 'music', 'name' => 'Background music', 'description' => 'Play your song softly while guests read.', 'price' => 30000, 'sort_order' => 1, 'is_active' => true, 'created_at' => $now, 'updated_at' => $now],
            ['key' => 'custom_slug', 'name' => 'Extra link changes', 'description' => 'Change your invitation link up to five more times.', 'price' => 20000, 'sort_order' => 2, 'is_active' => true, 'created_at' => $now, 'updated_at' => $now],
            ['key' => 'extended_validity', 'name' => 'Keep it live for a year', 'description' => 'Your link stays live for 12 months after the wedding.', 'price' => 50000, 'sort_order' => 3, 'is_active' => true, 'created_at' => $now, 'updated_at' => $now],
            ['key' => 'remove_branding', 'name' => 'Remove our credit', 'description' => 'Hide "Made with Wedding Bonanza" from your invitation.', 'price' => 40000, 'sort_order' => 4, 'is_active' => true, 'created_at' => $now, 'updated_at' => $now],
        ]);

        DB::table('coupons')->insert([
            'code' => 'WELCOME10',
            'type' => 'percent',
            'value' => 10,
            'min_subtotal' => 0,
            'max_discount' => 50000,
            'is_active' => true,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        DB::table('invitations')->where('slug', 'demo')->update(['lifecycle' => 'live', 'published_at' => $now]);
    }

    public function down(): void
    {
        DB::table('coupons')->where('code', 'WELCOME10')->delete();
        DB::table('addons')->whereIn('key', ['music', 'custom_slug', 'extended_validity', 'remove_branding'])->delete();
    }
};
