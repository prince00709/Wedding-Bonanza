<?php

use App\Http\Controllers\Api\Admin\AuditLogController;
use App\Http\Controllers\Api\Admin\AuthController;
use App\Http\Controllers\Api\Admin\DashboardController;
use App\Http\Controllers\Api\Admin\InvitationAdminController;
use App\Http\Controllers\Api\Admin\InvitationStudioController;
use App\Http\Controllers\Api\Admin\LoginAppearanceController;
use App\Http\Controllers\Api\Admin\MediaController;
use App\Http\Controllers\Api\Admin\NestedResourceController;
use App\Http\Controllers\Api\Admin\PublishController;
use App\Http\Controllers\Api\Admin\SiteController;
use App\Http\Controllers\Api\Admin\ThemeController;
use App\Http\Controllers\Api\Admin\UploadController;
use App\Http\Controllers\Api\InvitationController;
use App\Http\Controllers\Api\LoginAppearancePublicController;
use App\Http\Controllers\Api\SitePublicController;
use App\Http\Controllers\Api\Account\AccountController;
use App\Http\Controllers\Api\Account\AuthController as CustomerAuthController;
use App\Http\Controllers\Api\Admin\CommerceAdminController;
use App\Http\Controllers\Api\Admin\CouponAdminController;
use App\Http\Controllers\Api\Admin\CustomerAdminController;
use App\Http\Controllers\Api\Admin\DesignAdminController;
use App\Http\Controllers\Api\Admin\OrderAdminController;
use App\Http\Controllers\Api\Admin\SupportAdminController;
use App\Http\Controllers\Api\Admin\WorkspaceController;
use App\Http\Controllers\Api\CatalogController;
use App\Http\Controllers\Api\CheckoutController;
use App\Http\Controllers\SslCommerzController;
use Illuminate\Support\Facades\Route;

Route::get('/site', [SitePublicController::class, 'show']);
Route::get('/login-appearance', [LoginAppearancePublicController::class, 'show']);
Route::get('/invitations/{slug}', [InvitationController::class, 'show']);
Route::post('/invitations/{slug}/rsvp', [InvitationController::class, 'storeRsvp'])->middleware('throttle:20,1');
Route::post('/invitations/{slug}/view', [InvitationController::class, 'recordView'])->middleware('throttle:30,1');

Route::get('/designs', [CatalogController::class, 'designs']);
Route::get('/designs/{slug}', [CatalogController::class, 'design']);
Route::get('/checkout/options', [CatalogController::class, 'checkoutOptions']);
Route::post('/checkout/quote', [CheckoutController::class, 'quote'])->middleware('throttle:60,1');
Route::post('/contact', [CatalogController::class, 'contact'])->middleware('throttle:5,1');
Route::post('/webhooks/sslcommerz/ipn', [SslCommerzController::class, 'ipn']);

Route::prefix('account')->group(function () {
    Route::post('/register', [CustomerAuthController::class, 'register'])->middleware('throttle:10,1');
    Route::post('/login', [CustomerAuthController::class, 'login'])->middleware('throttle:20,1');
    Route::post('/password/forgot', [CustomerAuthController::class, 'forgot'])->middleware('throttle:3,1');
    Route::post('/password/reset', [CustomerAuthController::class, 'reset'])->middleware('throttle:5,1');

    Route::middleware(['auth:sanctum', 'customer'])->group(function () {
        Route::post('/logout', [CustomerAuthController::class, 'logout']);
        Route::get('/me', [CustomerAuthController::class, 'me']);
        Route::put('/profile', [CustomerAuthController::class, 'updateProfile']);
        Route::put('/password', [CustomerAuthController::class, 'updatePassword']);
        Route::post('/email/resend', [CustomerAuthController::class, 'resendVerification'])->middleware('throttle:3,10');

        Route::get('/dashboard', [AccountController::class, 'dashboard']);
        Route::get('/orders', [AccountController::class, 'orders']);
        Route::get('/orders/{number}', [AccountController::class, 'order']);
        Route::get('/themes', [AccountController::class, 'designs']);

        Route::post('/checkout', [CheckoutController::class, 'place'])->middleware('throttle:10,1');
        Route::post('/orders/{number}/retry', [CheckoutController::class, 'retry'])->middleware('throttle:10,1');
        Route::post('/orders/{number}/manual-proof', [CheckoutController::class, 'manualProof'])->middleware('throttle:10,1');
        Route::post('/orders/{number}/cancel', [CheckoutController::class, 'cancel']);
        Route::post('/orders/{number}/test-complete', [CheckoutController::class, 'testComplete']);

        Route::get('/invitations/{id}/hub', [AccountController::class, 'invitation']);
        Route::put('/invitations/{id}/rsvps/{rsvpId}', [AccountController::class, 'updateRsvp'])->whereNumber(['id', 'rsvpId']);
        Route::delete('/invitations/{id}/rsvps/{rsvpId}', [AccountController::class, 'destroyRsvp'])->whereNumber(['id', 'rsvpId']);
        Route::put('/invitations/{id}/slug', [AccountController::class, 'updateSlug']);
        Route::post('/invitations/{id}/publish', [AccountController::class, 'publish']);
        Route::post('/invitations/{id}/pause', [AccountController::class, 'pause']);
        Route::post('/invitations/{id}/resume', [AccountController::class, 'resume']);

        Route::middleware('owns-invitation')->group(function () {
            Route::get('/invitations/{id}', [InvitationAdminController::class, 'show']);
            Route::put('/invitations/{id}', [InvitationAdminController::class, 'update']);
            Route::put('/invitations/{id}/couple', [InvitationAdminController::class, 'updateCouple']);
            Route::put('/invitations/{id}/theme', [InvitationAdminController::class, 'updateTheme']);
            Route::get('/invitations/{id}/rsvps', [InvitationAdminController::class, 'rsvps']);
            Route::put('/invitations/{id}/sections', [InvitationStudioController::class, 'syncSections']);
            Route::put('/invitations/{id}/overrides', [InvitationStudioController::class, 'updateOverrides']);
            Route::post('/invitations/{id}/preview-token', [PublishController::class, 'previewToken']);
            Route::get('/invitations/{id}/snapshots', [PublishController::class, 'snapshots']);
            Route::post('/invitations/{id}/rollback', [PublishController::class, 'rollback']);

            $nested = NestedResourceController::class;
            foreach (['family', 'events', 'venues', 'gallery', 'contacts'] as $res) {
                $cap = ucfirst($res === 'family' ? 'family' : rtrim($res, 's'));
                Route::post("/invitations/{invitationId}/{$res}", [$nested, 'store'.$cap]);
                Route::put("/invitations/{invitationId}/{$res}/{id}", [$nested, 'update'.$cap]);
                Route::delete("/invitations/{invitationId}/{$res}/{id}", [$nested, 'destroy'.$cap]);
            }
        });
        Route::post('/upload', [UploadController::class, 'store'])->middleware('throttle:30,1');
    });
});

Route::prefix('admin')->group(function () {
    Route::post('/login', [AuthController::class, 'login']);
    Route::post('/password/forgot', [AuthController::class, 'forgotPassword'])
        ->middleware('throttle:admin-password-reset');
    Route::post('/password/reset', [AuthController::class, 'resetPassword'])
        ->middleware('throttle:admin-password-reset');

    Route::middleware(['auth:sanctum', 'admin'])->group(function () {
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::get('/me', [AuthController::class, 'me']);
        Route::get('/dashboard', [DashboardController::class, 'index']);
        Route::get('/search', [WorkspaceController::class, 'search'])->middleware('throttle:120,1');
        Route::get('/notifications', [WorkspaceController::class, 'notifications']);
        Route::get('/team', [WorkspaceController::class, 'team'])->middleware('perm:support,sales');
        Route::get('/audit-logs', [AuditLogController::class, 'index'])->middleware('perm:audit');

        Route::post('/upload', [UploadController::class, 'store'])->middleware(['perm:invitations,content,catalog', 'throttle:60,1']);

        /* Media library: everyone who edits content can browse and upload; only content managers curate. */
        Route::middleware('perm:content,catalog,invitations,support')->group(function () {
            Route::get('/media', [MediaController::class, 'index']);
            Route::get('/media/stats', [MediaController::class, 'stats']);
            Route::get('/media/{id}', [MediaController::class, 'show'])->whereNumber('id');
            Route::get('/media/{id}/download', [MediaController::class, 'download'])->whereNumber('id');
            Route::post('/media', [MediaController::class, 'store'])->middleware('throttle:60,1');
        });
        Route::middleware('perm:content')->group(function () {
            Route::post('/media/bulk', [MediaController::class, 'bulk']);
            Route::post('/media/sync', [MediaController::class, 'sync'])->middleware('throttle:6,1');
            Route::put('/media/{id}', [MediaController::class, 'update'])->whereNumber('id');
            Route::post('/media/{id}/replace', [MediaController::class, 'replace'])->whereNumber('id');
            Route::delete('/media/{id}', [MediaController::class, 'destroy'])->whereNumber('id');
        });

        Route::middleware('perm:catalog,content,invitations,sales')->group(function () {
            Route::get('/themes', [ThemeController::class, 'index']);
            Route::get('/themes/{id}', [ThemeController::class, 'show'])->whereNumber('id');
        });
        Route::middleware('perm:catalog')->group(function () {
            Route::post('/themes', [ThemeController::class, 'store']);
            Route::put('/themes/{id}', [ThemeController::class, 'update'])->whereNumber('id');
            Route::post('/themes/{id}/clone', [ThemeController::class, 'cloneTheme'])->whereNumber('id');
            Route::delete('/themes/{id}', [ThemeController::class, 'destroy'])->whereNumber('id');

            Route::get('/designs', [DesignAdminController::class, 'index']);
            Route::get('/designs/export', [DesignAdminController::class, 'export']);
            Route::post('/designs/bulk', [DesignAdminController::class, 'bulk']);
            Route::get('/designs/{id}/price-history', [DesignAdminController::class, 'priceHistory'])->whereNumber('id');
            Route::put('/designs/{id}/commerce', [CommerceAdminController::class, 'saveDesignCommerce'])->whereNumber('id');
            Route::get('/addons', [DesignAdminController::class, 'addons']);
            Route::post('/addons', [DesignAdminController::class, 'saveAddon']);
            Route::put('/addons/{id}', [DesignAdminController::class, 'saveAddon'])->whereNumber('id');
            Route::delete('/addons/{id}', [DesignAdminController::class, 'deleteAddon'])->whereNumber('id');
        });

        Route::middleware('perm:content')->group(function () {
            Route::get('/site', [SiteController::class, 'show']);
            Route::get('/site/preview', [SiteController::class, 'preview']);
            Route::put('/site/settings', [SiteController::class, 'updateSettings']);
            Route::put('/site/sections', [SiteController::class, 'syncSections']);
            Route::post('/site/publish', [SiteController::class, 'publish']);
            Route::post('/site/rollback', [SiteController::class, 'rollback']);

            Route::get('/login-appearance', [LoginAppearanceController::class, 'show']);
            Route::put('/login-appearance', [LoginAppearanceController::class, 'update']);
            Route::post('/login-appearance/publish', [LoginAppearanceController::class, 'publish']);
            Route::post('/login-appearance/rollback', [LoginAppearanceController::class, 'rollback']);
            Route::post('/login-appearance/reset', [LoginAppearanceController::class, 'reset']);
        });

        Route::middleware('perm:sales')->group(function () {
            Route::get('/sales/summary', [CommerceAdminController::class, 'summary']);
            Route::get('/orders', [OrderAdminController::class, 'index']);
            Route::get('/orders/export', [OrderAdminController::class, 'export']);
            Route::get('/orders/analytics', [OrderAdminController::class, 'analytics']);
            Route::get('/orders/{number}', [OrderAdminController::class, 'show']);
            Route::get('/orders/{number}/invoice', [OrderAdminController::class, 'invoice']);
            Route::post('/orders/{number}/approve', [CommerceAdminController::class, 'approveManual']);
            Route::post('/orders/{number}/reject', [CommerceAdminController::class, 'rejectManual']);
            Route::post('/orders/{number}/refund', [CommerceAdminController::class, 'refund']);
            Route::post('/orders/{number}/cancel', [CommerceAdminController::class, 'cancelOrder']);
            Route::put('/orders/{number}/notes', [CommerceAdminController::class, 'noteOrder']);

            Route::get('/coupons', [CouponAdminController::class, 'index']);
            Route::get('/coupons/stats', [CouponAdminController::class, 'stats']);
            Route::get('/coupons/export', [CouponAdminController::class, 'export']);
            Route::get('/coupons/{id}', [CouponAdminController::class, 'show'])->whereNumber('id');
            Route::post('/coupons', [CouponAdminController::class, 'save']);
            Route::put('/coupons/{id}', [CouponAdminController::class, 'save'])->whereNumber('id');
            Route::delete('/coupons/{id}', [CouponAdminController::class, 'destroy'])->whereNumber('id');
        });
        Route::middleware('perm:customers')->group(function () {
            Route::get('/customers', [CustomerAdminController::class, 'index']);
            Route::get('/customers/export', [CustomerAdminController::class, 'export']);
            Route::get('/customers/{id}', [CustomerAdminController::class, 'show'])->whereNumber('id');
            Route::put('/customers/{id}/status', [CommerceAdminController::class, 'customerStatus'])->whereNumber('id');
        });
        Route::middleware('perm:support')->group(function () {
            Route::get('/support', [SupportAdminController::class, 'index']);
            Route::get('/support/export', [SupportAdminController::class, 'export']);
            Route::post('/support/bulk', [SupportAdminController::class, 'bulk']);
            Route::get('/support/{id}', [SupportAdminController::class, 'show'])->whereNumber('id');
            Route::put('/support/{id}', [SupportAdminController::class, 'update'])->whereNumber('id');
            Route::post('/support/{id}/replies', [SupportAdminController::class, 'reply'])->whereNumber('id');
        });

        Route::middleware('perm:invitations')->group(function () {
            Route::get('/invitations/export', [InvitationAdminController::class, 'export']);
            Route::post('/invitations/bulk', [InvitationAdminController::class, 'bulk']);
            Route::post('/invitations/{id}/duplicate', [InvitationAdminController::class, 'duplicate'])->whereNumber('id');
            Route::put('/invitations/{id}/status', [InvitationAdminController::class, 'setStatus'])->whereNumber('id');
            Route::apiResource('invitations', InvitationAdminController::class)->whereNumber('invitation');
            Route::put('/invitations/{id}/couple', [InvitationAdminController::class, 'updateCouple']);
            Route::put('/invitations/{id}/theme', [InvitationAdminController::class, 'updateTheme']);
            Route::get('/invitations/{id}/rsvps', [InvitationAdminController::class, 'rsvps']);

            Route::put('/invitations/{id}/catalog-theme', [InvitationStudioController::class, 'assignTheme']);
            Route::put('/invitations/{id}/sections', [InvitationStudioController::class, 'syncSections']);
            Route::put('/invitations/{id}/overrides', [InvitationStudioController::class, 'updateOverrides']);

            Route::post('/invitations/{id}/preview-token', [PublishController::class, 'previewToken']);
            Route::post('/invitations/{id}/publish', [PublishController::class, 'publish']);
            Route::get('/invitations/{id}/snapshots', [PublishController::class, 'snapshots']);
            Route::post('/invitations/{id}/rollback', [PublishController::class, 'rollback']);

            $nested = NestedResourceController::class;
            foreach (['family', 'events', 'venues', 'gallery', 'contacts'] as $res) {
                $cap = ucfirst($res === 'family' ? 'family' : rtrim($res, 's'));
                Route::post("/invitations/{invitationId}/{$res}", [$nested, 'store'.$cap]);
                Route::put("/invitations/{invitationId}/{$res}/{id}", [$nested, 'update'.$cap]);
                Route::delete("/invitations/{invitationId}/{$res}/{id}", [$nested, 'destroy'.$cap]);
            }
        });
    });
});
