<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('invitations', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('slug')->unique();
            $table->string('title');
            $table->enum('status', ['draft', 'published', 'archived'])->default('draft');
            $table->date('wedding_date')->nullable();
            $table->time('wedding_time')->nullable();
            $table->text('invitation_message')->nullable();
            $table->text('closing_message')->nullable();
            $table->string('cover_image')->nullable();
            $table->string('music_url')->nullable();
            $table->boolean('music_enabled')->default(false);
            $table->string('primary_color')->default('#4A0E1F');
            $table->string('accent_color')->default('#D4AF7A');
            $table->boolean('is_active')->default(true);
            $table->json('meta')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('invitations');
    }
};
