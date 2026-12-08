<?php

namespace Database\Seeders;

use App\Models\Media;
use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * Akun creator hanya bisa dibuat lewat seeder (role tidak bisa dipilih saat register).
 * Jalankan sendiri: php artisan db:seed --class=CreatorSeeder
 */
class CreatorSeeder extends Seeder
{
    public function run(): void
    {
        $creator = $this->makeCreator('FlipPlay Studio', 'creator@flipplay.test');
        $this->makeCreator('Studio Kedua', 'creator2@flipplay.test');

        // Semua media katalog yang belum punya pemilik menjadi milik creator pertama
        Media::whereNull('creator_id')->update(['creator_id' => $creator->id]);
    }

    private function makeCreator(string $name, string $email): User
    {
        $user = User::firstOrNew(['email' => $email]);
        $user->fill(['name' => $name, 'plan' => 'Premium', 'password' => 'password']);
        $user->role = User::ROLE_CREATOR;   // diisi langsung, bukan lewat $fillable
        $user->save();

        return $user;
    }
}
