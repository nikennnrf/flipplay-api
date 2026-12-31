<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\CollectionController;
use App\Http\Controllers\MediaController;
use App\Http\Controllers\StudioMediaController;
use App\Http\Controllers\UserController;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\ReviewController;

/*
| Semua route di file ini otomatis berawalan /api.
| Cek daftar lengkap dengan: php artisan route:list --path=api
|
| Alamat akhir = /api + prefix group + alamat route.
*/

// ================================================================
// PUBLIC ROUTE: bisa diakses tanpa token
// ================================================================
Route::prefix('auth')->controller(AuthController::class)->group(function () {
    Route::post('register', 'register');
    Route::post('login', 'login');
});

// Katalog media boleh dilihat siapa saja (hanya baca)
Route::apiResource('media', MediaController::class)
    ->only(['index', 'show'])
    ->parameters(['media' => 'media']);
// Review: semua orang boleh melihat
Route::get('media/{media}/reviews', [ReviewController::class, 'index']);

// ================================================================
// PROTECTED ROUTE: wajib login (token JWT di header Authorization)
// Tanpa token / token tidak valid / token sudah logout -> 401
// ================================================================
Route::middleware('auth:api')->group(function () {

    // Review: wajib login (identitas dari token)
    Route::post('reviews', [ReviewController::class, 'store']);
    Route::patch('reviews/{review}', [ReviewController::class, 'update']);
    Route::delete('reviews/{review}', [ReviewController::class, 'destroy']);

    // Profil & logout
    Route::prefix('auth')->controller(AuthController::class)->group(function () {
        Route::get('me', 'me');
        Route::post('logout', 'logout');
    });

    // Data pengguna (role user maupun creator)
    Route::apiResource('users', UserController::class)->only(['index', 'show']);

    // Koleksi media pengguna (custom action Modul 4)
    Route::prefix('users/{user}/collection')
        ->controller(CollectionController::class)
        ->name('users.collection.')
        ->group(function () {
            Route::get('/', 'index')->name('index');
            Route::post('/', 'store')->name('store');
            Route::patch('{media}', 'update')->name('update');
            Route::delete('{media}', 'destroy')->name('destroy');
        });

    // ============================================================
    // CREATOR STUDIO: hanya role creator. Role lain -> 403
    // Urutan wajib: auth:api dulu (siapa?), baru role (boleh?)
    // ============================================================
    Route::middleware('role:creator')
        ->prefix('studio')
        ->name('studio.')
        ->group(function () {
            Route::apiResource('media', StudioMediaController::class)
                ->parameters(['media' => 'media']);
        });
});
