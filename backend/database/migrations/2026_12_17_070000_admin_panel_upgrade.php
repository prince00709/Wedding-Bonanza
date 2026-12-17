<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Admin panel upgrade: media metadata, support tickets, coupon scoping,
 * marketing SEO meta, and indexes that match the admin list/report queries.
 * Additive only: no existing column is dropped or rewritten.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('media_assets', function (Blueprint $table) {
            $table->string('name')->nullable()->after('id');
            $table->string('original_name')->nullable()->after('name');
            $table->string('kind', 16)->default('image')->after('mime');
            $table->string('source', 16)->default('upload')->after('disk');
            $table->char('hash', 40)->nullable()->after('size');
            $table->string('thumb_path')->nullable()->after('url');
            $table->foreignId('customer_id')->nullable()->after('uploaded_by')->constrained()->nullOnDelete();
            $table->index('created_at');
            $table->index(['kind', 'created_at']);
            $table->index('hash');
            $table->unique(['disk', 'path']);
        });

        Schema::table('support_messages', function (Blueprint $table) {
            $table->string('priority', 12)->default('normal')->after('status');
            $table->foreignId('assigned_to')->nullable()->after('priority')->constrained('users')->nullOnDelete();
            $table->timestamp('last_reply_at')->nullable()->after('assigned_to');
            $table->index(['status', 'created_at']);
            $table->index('priority');
            $table->index('email');
        });

        Schema::create('support_replies', function (Blueprint $table) {
            $table->id();
            $table->foreignId('support_message_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->text('body');
            $table->boolean('is_internal')->default(false);
            $table->json('attachments')->nullable();
            $table->boolean('emailed')->default(false);
            $table->timestamps();
            $table->index(['support_message_id', 'created_at']);
        });

        Schema::table('coupons', function (Blueprint $table) {
            $table->string('description')->nullable()->after('code');
            $table->json('theme_ids')->nullable()->after('per_customer_limit');
            $table->index(['is_active', 'ends_at']);
        });

        Schema::table('site_settings', function (Blueprint $table) {
            $table->json('meta')->nullable()->after('theme_overrides');
        });

        Schema::table('invitations', function (Blueprint $table) {
            $table->index(['status', 'created_at']);
            $table->index('created_at');
            $table->index('published_at');
        });

        // (status, paid_at) serves both "filter by status" (leftmost prefix) and the
        // revenue-by-day report, so the single-column status index becomes redundant.
        Schema::table('orders', function (Blueprint $table) {
            $table->index(['status', 'paid_at']);
            $table->index('created_at');
            $table->index('total');
        });
        Schema::table('orders', function (Blueprint $table) {
            $table->dropIndex('orders_status_index');
        });

        Schema::table('customers', function (Blueprint $table) {
            $table->index('created_at');
            $table->index(['status', 'last_login_at']);
        });

        Schema::table('themes', function (Blueprint $table) {
            $table->index(['status', 'sort_order']);
            $table->index('category');
        });

        Schema::table('payments', function (Blueprint $table) {
            $table->index(['gateway', 'status']);
        });

        Schema::table('audit_logs', function (Blueprint $table) {
            $table->index('created_at');
            $table->index('action');
        });
    }

    public function down(): void
    {
        Schema::table('audit_logs', function (Blueprint $table) {
            $table->dropIndex(['created_at']);
            $table->dropIndex(['action']);
        });
        Schema::table('payments', function (Blueprint $table) {
            $table->dropIndex(['gateway', 'status']);
        });
        Schema::table('themes', function (Blueprint $table) {
            $table->dropIndex(['status', 'sort_order']);
            $table->dropIndex(['category']);
        });
        Schema::table('customers', function (Blueprint $table) {
            $table->dropIndex(['created_at']);
            $table->dropIndex(['status', 'last_login_at']);
        });
        Schema::table('orders', function (Blueprint $table) {
            $table->index('status');
        });
        Schema::table('orders', function (Blueprint $table) {
            $table->dropIndex(['status', 'paid_at']);
            $table->dropIndex(['created_at']);
            $table->dropIndex(['total']);
        });
        Schema::table('invitations', function (Blueprint $table) {
            $table->dropIndex(['status', 'created_at']);
            $table->dropIndex(['created_at']);
            $table->dropIndex(['published_at']);
        });
        Schema::table('site_settings', function (Blueprint $table) {
            $table->dropColumn('meta');
        });
        Schema::table('coupons', function (Blueprint $table) {
            $table->dropIndex(['is_active', 'ends_at']);
            $table->dropColumn(['description', 'theme_ids']);
        });
        Schema::dropIfExists('support_replies');
        Schema::table('support_messages', function (Blueprint $table) {
            $table->dropIndex(['status', 'created_at']);
            $table->dropIndex(['priority']);
            $table->dropIndex(['email']);
            $table->dropConstrainedForeignId('assigned_to');
            $table->dropColumn(['priority', 'last_reply_at']);
        });
        Schema::table('media_assets', function (Blueprint $table) {
            $table->dropUnique(['disk', 'path']);
            $table->dropIndex(['created_at']);
            $table->dropIndex(['kind', 'created_at']);
            $table->dropIndex(['hash']);
            $table->dropConstrainedForeignId('customer_id');
            $table->dropColumn(['name', 'original_name', 'kind', 'source', 'hash', 'thumb_path']);
        });
    }
};
