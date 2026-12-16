<?php

use App\Http\Controllers\Api\Account\AuthController as CustomerAuthController;
use App\Http\Controllers\SslCommerzController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

Route::get('/account/verify/{id}/{hash}', [CustomerAuthController::class, 'verify'])->name('customer.verify');

Route::match(['get', 'post'], '/payments/sslcommerz/success', [SslCommerzController::class, 'success']);
Route::match(['get', 'post'], '/payments/sslcommerz/fail', [SslCommerzController::class, 'fail']);
Route::match(['get', 'post'], '/payments/sslcommerz/cancel', [SslCommerzController::class, 'cancel']);
