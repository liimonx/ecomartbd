<?php

use App\Http\Controllers\BkashController;
use App\Http\Controllers\CartController;
use App\Http\Controllers\CatalogController;
use App\Http\Controllers\ContactController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\SessionController;
use App\Http\Controllers\StaffController;
use App\Http\Middleware\RequireFrontendSession;
use Illuminate\Support\Facades\Route;

Route::middleware(['throttle:5,1', RequireFrontendSession::class])->group(function () {
    Route::post('/register', [SessionController::class, 'register'])->block();
    Route::post('/login', [SessionController::class, 'login'])->block();
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', [SessionController::class, 'show']);
    Route::post('/logout', [SessionController::class, 'destroy'])->block();
});

Route::post('/contact', ContactController::class)
    ->middleware(['throttle:5,1,contact', RequireFrontendSession::class]);

Route::controller(CatalogController::class)->group(function () {
    Route::get('/catalog/settings', 'settings');
    Route::get('/products', 'products');
    Route::get('/products/{slug}', 'product');
    Route::get('/products/{slug}/related', 'related');
    Route::get('/collections', 'collections');
    Route::get('/collections/{slug}', 'collection');
});

Route::middleware(RequireFrontendSession::class)->prefix('cart')->controller(CartController::class)->group(function () {
    Route::get('/', 'show')->block();
    Route::post('/items', 'store')->block();
    Route::patch('/items/{itemId}', 'update')->where('itemId', '[1-9][0-9]{0,17}')->block();
    Route::delete('/items/{itemId}', 'destroy')->where('itemId', '[1-9][0-9]{0,17}')->block();
});

Route::middleware('auth:sanctum')->prefix('orders')->controller(OrderController::class)->group(function () {
    Route::post('/', 'store')->middleware('throttle:30,1,checkout')->block();
    Route::get('/', 'index');
    Route::get('/recovery', 'recover');
    Route::get('/{id}', 'show')->where('id', '[1-9][0-9]{0,17}');
});

Route::middleware(['auth:sanctum', 'throttle:30,1,payment'])->group(function () {
    Route::post('/checkout/quote', [OrderController::class, 'quote'])->block();
    Route::post('/orders/{id}/bkash', [BkashController::class, 'start'])->where('id', '[1-9][0-9]{0,17}');
});

Route::get('/payments/bkash/{reference}', [BkashController::class, 'callback'])
    ->whereUuid('reference')->middleware('throttle:60,1,bkash');

Route::middleware('auth:sanctum')->prefix('staff')->where(['id' => '[1-9][0-9]{0,17}'])->group(function () {
    Route::patch('/products/{id}', [StaffController::class, 'product'])->can('catalog');
    Route::patch('/variants/{id}/price', [StaffController::class, 'price'])->can('catalog');
    Route::post('/variants/{id}/adjustments', [StaffController::class, 'adjust'])->can('inventory');
    Route::get('/orders', [StaffController::class, 'orders'])->can('staff-orders');
    Route::get('/orders/{id}/shipping', [StaffController::class, 'shipping'])->can('fulfillment');
    Route::patch('/orders/{id}/fulfillment', [StaffController::class, 'fulfillment'])->can('fulfillment');
    Route::post('/orders/{id}/refund', [BkashController::class, 'refund'])->can('finance');
    Route::post('/orders/{id}/reconcile', [BkashController::class, 'reconcile'])->can('finance');
    Route::get('/audit', [StaffController::class, 'audit'])->can('audit');
});
