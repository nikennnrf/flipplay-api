<?php

namespace Tests\Feature;

use App\Models\Media;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CollectionApiTest extends TestCase
{
    use ApiTestHelpers, RefreshDatabase;

    private string $niken;
    private int $nikenId;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        $this->niken = $this->tokenFor('niken@flipplay.test');
        $this->nikenId = $this->userId('niken@flipplay.test');
    }

    private function mediaId(string $title): int
    {
        return Media::where('title', $title)->value('id');
    }

    public function test_koleksi_butuh_login(): void
    {
        $this->asGuest()->getJson("/api/users/{$this->nikenId}/collection")->assertStatus(401);
        $this->asGuest()->postJson("/api/users/{$this->nikenId}/collection", ['media_id' => 4])->assertStatus(401);
    }

    public function test_tambah_lalu_duplikat_409(): void
    {
        $url = "/api/users/{$this->nikenId}/collection";
        $body = ['media_id' => $this->mediaId('Death Note')];

        $this->asBearer($this->niken)->postJson($url, $body)->assertCreated();
        $this->asBearer($this->niken)->postJson($url, $body)
            ->assertStatus(409)
            ->assertJsonPath('message', 'Media sudah ada di koleksi pengguna ini.');
    }

    public function test_tidak_bisa_mengubah_koleksi_orang_lain(): void
    {
        $dinaId = $this->userId('dina@flipplay.test');

        $this->asBearer($this->niken)->getJson("/api/users/{$dinaId}/collection")->assertOk();
        $this->asBearer($this->niken)->postJson("/api/users/{$dinaId}/collection", ['media_id' => 4])
            ->assertStatus(403);
    }

    public function test_tandai_ditonton_dan_hapus_dari_koleksi(): void
    {
        $frieren = $this->mediaId('Sousou no Frieren');
        $url = "/api/users/{$this->nikenId}/collection/{$frieren}";

        $this->asBearer($this->niken)->patchJson($url, ['is_watched' => true])->assertOk();
        $this->asBearer($this->niken)->deleteJson($url)->assertOk();
        $this->asBearer($this->niken)->deleteJson($url)->assertNotFound();
    }

    public function test_batas_koleksi_paket_free(): void
    {
        $url = "/api/users/{$this->nikenId}/collection";   // sudah berisi 3

        $this->asBearer($this->niken)->postJson($url, ['media_id' => $this->mediaId('Death Note')])->assertCreated();
        $this->asBearer($this->niken)->postJson($url, ['media_id' => $this->mediaId('Steins;Gate')])->assertCreated();
        $this->asBearer($this->niken)->postJson($url, ['media_id' => $this->mediaId('Silver Spoon')])
            ->assertStatus(409)
            ->assertJsonPath('message', 'Koleksi penuh. Paket Free maksimal 5 media.');
    }
}
