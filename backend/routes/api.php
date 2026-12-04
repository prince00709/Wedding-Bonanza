<?php

use App\Http\Controllers\Api\Admin\AuthController;
use App\Http\Controllers\Api\Admin\DashboardController;
use App\Http\Controllers\Api\Admin\InvitationAdminController;
use App\Http\Controllers\Api\Admin\NestedResourceController;
use App\Http\Controllers\Api\Admin\UploadController;
use App\Http\Controllers\Api\InvitationController;
use Illuminate\Support\Facades\Route;

Route::get('/invitations/{slug}', [InvitationController::class, 'show']);
Route::post('/invitations/{slug}/rsvp', [InvitationController::class, 'storeRsvp']);

Route::prefix('admin')->group(function () {
    Route::post('/login', [AuthController::class, 'login']);

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::get('/me', [AuthController::class, 'me']);
        Route::get('/dashboard', [DashboardController::class, 'index']);
        Route::post('/upload', [UploadController::class, 'store']);

        Route::apiResource('invitations', InvitationAdminController::class);
        Route::put('/invitations/{id}/couple', [InvitationAdminController::class, 'updateCouple']);
        Route::put('/invitations/{id}/theme', [InvitationAdminController::class, 'updateTheme']);
        Route::get('/invitations/{id}/rsvps', [InvitationAdminController::class, 'rsvps']);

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
