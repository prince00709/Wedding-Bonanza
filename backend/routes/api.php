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
        Route::post('/upload', [UploadController::class, 'store']);

        Route::get('/login-appearance', [LoginAppearanceController::class, 'show']);
        Route::put('/login-appearance', [LoginAppearanceController::class, 'update']);
        Route::post('/login-appearance/publish', [LoginAppearanceController::class, 'publish']);
        Route::post('/login-appearance/rollback', [LoginAppearanceController::class, 'rollback']);
        Route::post('/login-appearance/reset', [LoginAppearanceController::class, 'reset']);

        Route::get('/media', [MediaController::class, 'index']);
        Route::post('/media', [MediaController::class, 'store']);
        Route::put('/media/{id}', [MediaController::class, 'update']);
        Route::post('/media/{id}/replace', [MediaController::class, 'replace']);
        Route::delete('/media/{id}', [MediaController::class, 'destroy']);

        Route::get('/themes', [ThemeController::class, 'index']);
        Route::post('/themes', [ThemeController::class, 'store']);
        Route::get('/themes/{id}', [ThemeController::class, 'show']);
        Route::put('/themes/{id}', [ThemeController::class, 'update']);
        Route::post('/themes/{id}/clone', [ThemeController::class, 'cloneTheme']);
        Route::delete('/themes/{id}', [ThemeController::class, 'destroy']);

        Route::get('/site', [SiteController::class, 'show']);
        Route::put('/site/settings', [SiteController::class, 'updateSettings']);
        Route::put('/site/sections', [SiteController::class, 'syncSections']);
        Route::post('/site/publish', [SiteController::class, 'publish']);
        Route::post('/site/rollback', [SiteController::class, 'rollback']);

        Route::get('/audit-logs', [AuditLogController::class, 'index']);

        Route::middleware('perm:sales')->group(function () {
            Route::get('/sales/summary', [CommerceAdminController::class, 'summary']);
            Route::get('/orders', [CommerceAdminController::class, 'orders']);
            Route::get('/orders/{number}', [CommerceAdminController::class, 'order']);
            Route::post('/orders/{number}/approve', [CommerceAdminController::class, 'approveManual']);
            Route::post('/orders/{number}/reject', [CommerceAdminController::class, 'rejectManual']);
            Route::post('/orders/{number}/refund', [CommerceAdminController::class, 'refund']);
            Route::post('/orders/{number}/cancel', [CommerceAdminController::class, 'cancelOrder']);
            Route::put('/orders/{number}/notes', [CommerceAdminController::class, 'noteOrder']);
            Route::get('/coupons', [CommerceAdminController::class, 'coupons']);
            Route::post('/coupons', [CommerceAdminController::class, 'saveCoupon']);
            Route::put('/coupons/{id}', [CommerceAdminController::class, 'saveCoupon']);
            Route::delete('/coupons/{id}', [CommerceAdminController::class, 'deleteCoupon']);
        });
        Route::middleware('perm:customers')->group(function () {
            Route::get('/customers', [CommerceAdminController::class, 'customers']);
            Route::put('/customers/{id}/status', [CommerceAdminController::class, 'customerStatus']);
        });
        Route::middleware('perm:catalog')->group(function () {
            Route::get('/designs', [CommerceAdminController::class, 'designs']);
            Route::put('/designs/{id}/commerce', [CommerceAdminController::class, 'saveDesignCommerce']);
        });
        Route::middleware('perm:support')->group(function () {
            Route::get('/support', [CommerceAdminController::class, 'support']);
            Route::put('/support/{id}', [CommerceAdminController::class, 'supportStatus']);
        });

        Route::apiResource('invitations', InvitationAdminController::class);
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
        Route::post('/invitations/{invitationId}/family', [$nested, 'storeFamily']);
        Route::put('/invitations/{invitationId}/family/{id}', [$nested, 'updateFamily']);
        Route::delete('/invitations/{invitationId}/family/{id}', [$nested, 'destroyFamily']);

        Route::post('/invitations/{invitationId}/events', [$nested, 'storeEvent']);
        Route::put('/invitations/{invitationId}/events/{id}', [$nested, 'updateEvent']);
        Route::delete('/invitations/{invitationId}/events/{id}', [$nested, 'destroyEvent']);

        Route::post('/invitations/{invitationId}/venues', [$nested, 'storeVenue']);
        Route::put('/invitations/{invitationId}/venues/{id}', [$nested, 'updateVenue']);
        Route::delete('/invitations/{invitationId}/venues/{id}', [$nested, 'destroyVenue']);

        Route::post('/invitations/{invitationId}/gallery', [$nested, 'storeGallery']);
        Route::put('/invitations/{invitationId}/gallery/{id}', [$nested, 'updateGallery']);
        Route::delete('/invitations/{invitationId}/gallery/{id}', [$nested, 'destroyGallery']);

        Route::post('/invitations/{invitationId}/contacts', [$nested, 'storeContact']);
        Route::put('/invitations/{invitationId}/contacts/{id}', [$nested, 'updateContact']);
        Route::delete('/invitations/{invitationId}/contacts/{id}', [$nested, 'destroyContact']);
    });
});
