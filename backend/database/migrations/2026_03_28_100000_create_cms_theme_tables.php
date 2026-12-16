<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('themes', function (Blueprint $table) {
            $table->id();
            $table->string('slug')->unique();
            $table->string('name');
            $table->text('description')->nullable();
            $table->string('preview_image')->nullable();
            $table->enum('status', ['draft', 'published'])->default('draft');
            $table->json('default_tokens')->nullable();
            $table->json('section_registry')->nullable();
            $table->json('capabilities')->nullable();
            $table->boolean('is_system')->default(false);
            $table->timestamps();
        });

        Schema::create('theme_versions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('theme_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('version')->default(1);
            $table->json('registry')->nullable();
            $table->json('default_tokens')->nullable();
            $table->json('section_defs')->nullable();
            $table->timestamps();
            $table->unique(['theme_id', 'version']);
        });

        Schema::table('invitations', function (Blueprint $table) {
            $table->foreignId('theme_id')->nullable()->after('id')->constrained('themes')->nullOnDelete();
            $table->json('theme_overrides')->nullable()->after('meta');
            $table->string('preview_token')->nullable()->after('theme_overrides');
            $table->timestamp('preview_token_expires_at')->nullable()->after('preview_token');
        });

        Schema::create('invitation_sections', function (Blueprint $table) {
            $table->id();
            $table->foreignId('invitation_id')->constrained()->cascadeOnDelete();
            $table->string('theme_section_type');
            $table->boolean('enabled')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->string('layout_variant')->nullable();
            $table->json('content')->nullable();
            $table->json('style')->nullable();
            $table->json('visibility')->nullable();
            $table->json('media_refs')->nullable();
            $table->timestamps();
            $table->index(['invitation_id', 'sort_order']);
        });

        Schema::create('invitation_theme_overrides', function (Blueprint $table) {
            $table->id();
            $table->foreignId('invitation_id')->constrained()->cascadeOnDelete()->unique();
            $table->json('tokens')->nullable();
            $table->json('section_style')->nullable();
            $table->json('custom_css')->nullable();
            $table->timestamps();
        });

        Schema::create('site_settings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('active_theme_id')->nullable()->constrained('themes')->nullOnDelete();
            $table->json('feature_flags')->nullable();
            $table->json('theme_overrides')->nullable();
            $table->enum('status', ['draft', 'published'])->default('draft');
            $table->timestamps();
        });

        Schema::create('site_sections', function (Blueprint $table) {
            $table->id();
            $table->string('theme_section_type');
            $table->boolean('enabled')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->string('layout_variant')->nullable();
            $table->json('content')->nullable();
            $table->json('style')->nullable();
            $table->json('visibility')->nullable();
            $table->json('media_refs')->nullable();
            $table->timestamps();
        });

        Schema::create('media_assets', function (Blueprint $table) {
            $table->id();
            $table->string('path');
            $table->string('url');
            $table->string('disk')->default('public');
            $table->string('mime')->nullable();
            $table->unsignedBigInteger('size')->nullable();
            $table->unsignedInteger('width')->nullable();
            $table->unsignedInteger('height')->nullable();
            $table->string('alt')->nullable();
            $table->string('folder')->nullable()->default('uploads');
            $table->json('tags')->nullable();
            $table->foreignId('theme_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('invitation_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('cdn_url')->nullable();
            $table->timestamps();
        });

        Schema::create('content_snapshots', function (Blueprint $table) {
            $table->id();
            $table->string('surface'); // invitation | marketing
            $table->unsignedBigInteger('subject_id');
            $table->json('payload');
            $table->string('label')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index(['surface', 'subject_id']);
        });

        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('action');
            $table->string('subject_type')->nullable();
            $table->unsignedBigInteger('subject_id')->nullable();
            $table->json('meta')->nullable();
            $table->string('ip')->nullable();
            $table->timestamps();
            $table->index(['subject_type', 'subject_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('audit_logs');
        Schema::dropIfExists('content_snapshots');
        Schema::dropIfExists('media_assets');
        Schema::dropIfExists('site_sections');
        Schema::dropIfExists('site_settings');
        Schema::dropIfExists('invitation_theme_overrides');
        Schema::dropIfExists('invitation_sections');
        Schema::table('invitations', function (Blueprint $table) {
            $table->dropConstrainedForeignId('theme_id');
            $table->dropColumn(['theme_overrides', 'preview_token', 'preview_token_expires_at']);
        });
        Schema::dropIfExists('theme_versions');
        Schema::dropIfExists('themes');
    }
};
