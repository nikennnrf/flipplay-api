<?php

// Modul 6: izinkan frontend FlipPlay memanggil API Laravel dari browser.
// Setelah mengubah file ini jalankan: php artisan config:clear
// Saat deploy, tambahkan domain frontend production (mis. https://flipplay.vercel.app).

return [

    'paths' => ['api/*', 'sanctum/csrf-cookie'],

    'allowed_methods' => ['*'],

    'allowed_origins' => [
        'http://127.0.0.1:5500', // VS Code Live Server
        'http://localhost:5500',
        'http://127.0.0.1:5173', // Vite (jika dipakai)
        'http://localhost:5173',
    ],

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    'supports_credentials' => false,

];
