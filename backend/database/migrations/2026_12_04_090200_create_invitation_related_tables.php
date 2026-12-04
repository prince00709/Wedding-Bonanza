<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('couple_details', function (Blueprint $table) {
            $table->id();
            $table->foreignId('invitation_id')->constrained()->cascadeOnDelete();
            $table->string('bride_first_name')->nullable();
            $table->string('bride_last_name')->nullable();
            $table->string('bride_full_name');
            $table->text('bride_bio')->nullable();
            $table->string('bride_photo')->nullable();
            $table->string('groom_first_name')->nullable();
            $table->string('groom_last_name')->nullable();
            $table->string('groom_full_name');
            $table->text('groom_bio')->nullable();
            $table->string('groom_photo')->nullable();
            $table->text('couple_story')->nullable();
            $table->timestamps();
        });

        Schema::create('family_details', function (Blueprint $table) {
            $table->id();
            $table->foreignId('invitation_id')->constrained()->cascadeOnDelete();
            $table->enum('side', ['bride', 'groom']);
            $table->string('role');
            $table->string('name');
            $table->text('description')->nullable();
            $table->string('photo')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('invitation_id')->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->text('description')->nullable();
            $table->date('event_date')->nullable();
            $table->time('start_time')->nullable();
            $table->time('end_time')->nullable();
            $table->string('venue_name')->nullable();
            $table->string('venue_address')->nullable();
            $table->string('map_url')->nullable();
            $table->string('dress_code')->nullable();
            $table->string('icon')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('venues', function (Blueprint $table) {
            $table->id();
            $table->foreignId('invitation_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('address')->nullable();
            $table->string('city')->nullable();
            $table->string('state')->nullable();
            $table->string('country')->nullable();
            $table->string('postal_code')->nullable();
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->text('map_embed_url')->nullable();
            $table->string('map_link')->nullable();
            $table->text('description')->nullable();
            $table->string('image')->nullable();
            $table->timestamps();
        });

        Schema::create('gallery_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('invitation_id')->constrained()->cascadeOnDelete();
            $table->string('title')->nullable();
            $table->string('image_path');
            $table->string('caption')->nullable();
            $table->string('category')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('rsvps', function (Blueprint $table) {
            $table->id();
            $table->foreignId('invitation_id')->constrained()->cascadeOnDelete();
            $table->string('guest_name');
            $table->string('email');
            $table->string('phone')->nullable();
            $table->enum('attendance', ['attending', 'not_attending', 'maybe'])->default('attending');
            $table->unsignedInteger('guest_count')->default(1);
            $table->string('meal_preference')->nullable();
            $table->text('message')->nullable();
            $table->enum('status', ['pending', 'confirmed'])->default('pending');
            $table->timestamps();
        });

        Schema::create('contacts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('invitation_id')->constrained()->cascadeOnDelete();
            $table->string('label');
            $table->string('name');
            $table->string('phone')->nullable();
            $table->string('email')->nullable();
            $table->string('whatsapp')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('theme_settings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('invitation_id')->constrained()->cascadeOnDelete()->unique();
            $table->string('ring_instruction_text')->default('Tap the ring to open your invitation');
            $table->string('card_headline')->default('You are invited');
            $table->string('hall_ambiance')->default('warm');
            $table->float('particle_intensity')->default(0.6);
            $table->boolean('enable_audio')->default(true);
            $table->text('custom_css')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('theme_settings');
        Schema::dropIfExists('contacts');
        Schema::dropIfExists('rsvps');
        Schema::dropIfExists('gallery_items');
        Schema::dropIfExists('venues');
        Schema::dropIfExists('events');
        Schema::dropIfExists('family_details');
        Schema::dropIfExists('couple_details');
    }
};
