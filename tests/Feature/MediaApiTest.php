<?php

namespace Tests\Feature;

use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Katalog media publik (Modul 5): hanya baca, tanpa token.
 * Tambah/ubah/hapus media diuji di StudioApiTest.
 */
class MediaApiTest extends TestCase
{
    use ApiTestHelpers, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_daftar_media_dengan_pagination(): void
    {
        $this->asGuest()->getJson('/api/media')
            ->assertOk()
            ->assertJsonCount(10, 'data')
            ->assertJsonPath('meta.total', 12);
    }

    public function test_filter_type_dan_genre(): void
    {
        $this->asGuest()->getJson('/api/media?type=Movie')->assertOk()->assertJsonCount(2, 'data');
        $this->asGuest()->getJson('/api/media?genre=Comedy')->assertOk()->assertJsonCount(3, 'data');
    }

    public function test_detail_media_tidak_ada_404(): void
    {
        $this->asGuest()->getJson('/api/media/999')
            ->assertNotFound()
            ->assertJsonPath('message', 'Media dengan ID 999 tidak ditemukan.');
    }

    public function test_route_tulis_publik_sudah_tidak_ada(): void
    {
        $this->asGuest()->patchJson('/api/media/1', ['score' => 1])->assertStatus(405);
        $this->asGuest()->deleteJson('/api/media/1')->assertStatus(405);
    }
}
