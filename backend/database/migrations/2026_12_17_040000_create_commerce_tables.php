<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('themes', function (Blueprint $table) {
            $table->string('tagline')->nullable()->after('name');
            $table->string('category')->nullable()->after('tagline');
            $table->unsignedInteger('price')->default(0)->after('category');
            $table->unsignedInteger('compare_at_price')->nullable()->after('price');
            $table->string('currency', 3)->default('BDT')->after('compare_at_price');
            $table->boolean('is_purchasable')->default(true)->after('currency');
            $table->boolean('featured')->default(false)->after('is_purchasable');
            $table->unsignedInteger('sort_order')->default(0)->after('featured');
            $table->json('includes')->nullable()->after('sort_order');
            $table->json('art')->nullable()->after('includes');
            $table->foreignId('demo_invitation_id')->nullable()->after('art')->constrained('invitations')->nullOnDelete();
        });

        Schema::create('design_price_history', function (Blueprint $table) {
            $table->id();
            $table->foreignId('theme_id')->constrained('themes')->cascadeOnDelete();
            $table->unsignedInteger('old_price')->nullable();
            $table->unsignedInteger('new_price');
            $table->foreignId('changed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('customers', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('email')->unique();
            $table->string('phone', 32)->nullable();
            $table->string('password');
            $table->timestamp('email_verified_at')->nullable();
            $table->string('status', 16)->default('active');
            $table->timestamp('last_login_at')->nullable();
            $table->rememberToken();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('customer_password_resets', function (Blueprint $table) {
            $table->string('email')->primary();
            $table->string('token');
            $table->timestamp('created_at')->nullable();
        });

        Schema::create('addons', function (Blueprint $table) {
            $table->id();
            $table->string('key')->unique();
            $table->string('name');
            $table->string('description')->nullable();
            $table->unsignedInteger('price');
            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('coupons', function (Blueprint $table) {
            $table->id();
            $table->string('code')->unique();
            $table->enum('type', ['percent', 'fixed']);
            $table->unsignedInteger('value');
            $table->unsignedInteger('min_subtotal')->default(0);
            $table->unsignedInteger('max_discount')->nullable();
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable();
            $table->unsignedInteger('usage_limit')->nullable();
            $table->unsignedInteger('per_customer_limit')->nullable();
            $table->unsignedInteger('used_count')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('orders', function (Blueprint $table) {
            $table->id();
            $table->string('number')->unique();
            $table->foreignId('customer_id')->constrained()->cascadeOnDelete();
            $table->foreignId('theme_id')->nullable()->constrained('themes')->nullOnDelete();
            $table->string('status', 32)->default('pending_payment')->index();
            $table->string('currency', 3)->default('BDT');
            $table->unsignedInteger('subtotal');
            $table->unsignedInteger('discount_total')->default(0);
            $table->unsignedInteger('total');
            $table->foreignId('coupon_id')->nullable()->constrained()->nullOnDelete();
            $table->string('coupon_code')->nullable();
            $table->string('idempotency_key', 80)->nullable();
            $table->text('notes')->nullable();
            $table->json('meta')->nullable();
            $table->string('ip', 45)->nullable();
            $table->string('user_agent')->nullable();
            $table->timestamp('placed_at')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->timestamp('fulfilled_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->timestamps();
            $table->unique(['customer_id', 'idempotency_key']);
        });

        Schema::create('order_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->string('type', 16);
            $table->foreignId('theme_id')->nullable()->constrained('themes')->nullOnDelete();
            $table->foreignId('addon_id')->nullable()->constrained('addons')->nullOnDelete();
            $table->string('name');
            $table->unsignedInteger('unit_price');
            $table->unsignedInteger('quantity')->default(1);
            $table->unsignedInteger('total');
            $table->timestamps();
        });

        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->string('gateway', 24);
            $table->string('gateway_txn_id')->nullable();
            $table->string('status', 24)->default('initiated')->index();
            $table->unsignedInteger('amount');
            $table->string('currency', 3)->default('BDT');
            $table->string('method', 32)->nullable();
            $table->string('payer_reference')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->string('failure_reason')->nullable();
            $table->json('raw')->nullable();
            $table->timestamps();
            $table->unique(['gateway', 'gateway_txn_id']);
        });

        Schema::create('payment_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('payment_id')->constrained()->cascadeOnDelete();
            $table->string('type', 32);
            $table->json('payload')->nullable();
            $table->boolean('verified')->default(false);
            $table->timestamp('created_at')->nullable();
        });

        Schema::create('coupon_redemptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('coupon_id')->constrained()->cascadeOnDelete();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->foreignId('customer_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('amount');
            $table->timestamps();
            $table->unique(['coupon_id', 'order_id']);
        });

        Schema::table('invitations', function (Blueprint $table) {
            $table->foreignId('customer_id')->nullable()->after('theme_id')->constrained()->nullOnDelete();
            $table->foreignId('order_id')->nullable()->after('customer_id')->constrained()->nullOnDelete();
            $table->string('lifecycle', 16)->nullable()->after('status');
            $table->timestamp('published_at')->nullable()->after('lifecycle');
            $table->timestamp('expires_at')->nullable()->after('published_at');
            $table->unsignedTinyInteger('slug_changes')->default(0)->after('slug');
            $table->json('entitlements')->nullable()->after('meta');
            $table->unique('order_id');
        });

        Schema::create('invitation_links', function (Blueprint $table) {
            $table->id();
            $table->foreignId('invitation_id')->constrained()->cascadeOnDelete();
            $table->string('slug')->unique();
            $table->timestamps();
        });

        Schema::create('invitation_views', function (Blueprint $table) {
            $table->id();
            $table->foreignId('invitation_id')->constrained()->cascadeOnDelete();
            $table->date('day');
            $table->unsignedInteger('views')->default(0);
            $table->unique(['invitation_id', 'day']);
        });

        Schema::create('support_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('customer_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name');
            $table->string('email');
            $table->string('subject');
            $table->text('body');
            $table->string('status', 16)->default('open');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('support_messages');
        Schema::dropIfExists('invitation_views');
        Schema::dropIfExists('invitation_links');
        Schema::table('invitations', function (Blueprint $table) {
            $table->dropUnique(['order_id']);
            $table->dropConstrainedForeignId('order_id');
            $table->dropConstrainedForeignId('customer_id');
            $table->dropColumn(['lifecycle', 'published_at', 'expires_at', 'slug_changes', 'entitlements']);
        });
        Schema::dropIfExists('coupon_redemptions');
        Schema::dropIfExists('payment_events');
        Schema::dropIfExists('payments');
        Schema::dropIfExists('order_items');
        Schema::dropIfExists('orders');
        Schema::dropIfExists('coupons');
        Schema::dropIfExists('addons');
        Schema::dropIfExists('customer_password_resets');
        Schema::dropIfExists('customers');
        Schema::dropIfExists('design_price_history');
        Schema::table('themes', function (Blueprint $table) {
            $table->dropConstrainedForeignId('demo_invitation_id');
            $table->dropColumn(['tagline', 'category', 'price', 'compare_at_price', 'currency', 'is_purchasable', 'featured', 'sort_order', 'includes', 'art']);
        });
    }
};
