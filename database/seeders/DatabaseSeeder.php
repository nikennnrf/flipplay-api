<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Jalankan dengan: php artisan migrate:fresh --seed
     * Urutan ID user: 1 Ega, 2 Dina (role user), 3 FlipPlay Studio, 4 Studio Kedua (role creator).
     */
    public function run(): void
    {
        $this->call([
            MediaSeeder::class,     // 12 media katalog
            UserSeeder::class,      // Ega & Dina + koleksinya
            CreatorSeeder::class,   // akun creator + kepemilikan media
        ]);
    }
}
