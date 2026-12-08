<?php

namespace Tests\Feature;

use App\Models\Media;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class StudioApiTest extends TestCase
{
    use ApiTestHelpers, RefreshDatabase;

    private string $creator;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        Storage::fake('public');
        $this->creator = $this->tokenFor('creator@flipplay.test');
    }

    private function payload(array $override = []): array
    {
        return array_merge([
            'title' => 'Jujutsu Kaisen',
            'type' => 'TV',
            'genres' => ['Action', 'Fantasy'],
            'year' => 2020,
            'score' => 8.6,
            'episodes' => 24,
            'duration' => 24,
        ], $override);
    }

    public function test_tanpa_token_401_dan_role_user_403(): void
    {
        $this->asGuest()->getJson('/api/studio/media')->assertStatus(401);

        $user = $this->tokenFor('niken@flipplay.test');
        $this->asBearer($user)->getJson('/api/studio/media')
            ->assertStatus(403)
            ->assertJsonPath('message', 'Akses ditolak. Fitur ini hanya untuk role: creator.');
        $this->asBearer($user)->postJson('/api/studio/media', $this->payload())->assertStatus(403);
    }

    public function test_creator_melihat_konten_miliknya(): void
    {
        $this->asBearer($this->creator)->getJson('/api/studio/media')
            ->assertOk()
            ->assertJsonPath('meta.total', 12);

        $kedua = $this->tokenFor('creator2@flipplay.test');
        $this->asBearer($kedua)->getJson('/api/studio/media')
            ->assertOk()
            ->assertJsonPath('meta.total', 0);
    }

    public function test_creator_menambah_konten_dengan_thumbnail(): void
    {
        $response = $this->asBearer($this->creator)->post('/api/studio/media', $this->payload([
            'thumbnail' => UploadedFile::fake()->image('cover.jpg', 320, 180),
        ]), ['Accept' => 'application/json']);

        $response->assertCreated()
            ->assertJsonPath('data.creator.name', 'FlipPlay Studio');

        $path = $response->json('data.thumbnail_path');
        Storage::disk('public')->assertExists($path);
        $this->assertStringEndsWith('/storage/' . $path, $response->json('data.thumbnail_url'));
    }

    public function test_validasi_judul_kosong_dan_file_bukan_gambar(): void
    {
        $this->asBearer($this->creator)->postJson('/api/studio/media', $this->payload(['title' => '']))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['title' => 'Judul media wajib diisi.']);

        $this->asBearer($this->creator)->post('/api/studio/media', $this->payload([
            'thumbnail' => UploadedFile::fake()->create('virus.pdf', 10, 'application/pdf'),
        ]), ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['thumbnail']);

        $this->asBearer($this->creator)->post('/api/studio/media', $this->payload([
            'thumbnail' => UploadedFile::fake()->image('besar.jpg')->size(3000),
        ]), ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['thumbnail' => 'Ukuran thumbnail maksimal 2 MB.']);
    }

    public function test_update_dengan_method_spoofing_mengganti_thumbnail(): void
    {
        $id = $this->asBearer($this->creator)->post('/api/studio/media', $this->payload([
            'thumbnail' => UploadedFile::fake()->image('lama.jpg'),
        ]), ['Accept' => 'application/json'])->json('data.id');
        $lama = Media::find($id)->thumbnail_path;

        $response = $this->asBearer($this->creator)->post("/api/studio/media/{$id}", [
            '_method' => 'PATCH',
            'score' => 9.1,
            'thumbnail' => UploadedFile::fake()->image('baru.png'),
        ], ['Accept' => 'application/json']);

        $response->assertOk()->assertJsonPath('data.score', 9.1);
        Storage::disk('public')->assertMissing($lama);
        Storage::disk('public')->assertExists($response->json('data.thumbnail_path'));
    }

    public function test_creator_lain_tidak_bisa_mengubah_konten(): void
    {
        $kedua = $this->tokenFor('creator2@flipplay.test');

        $this->asBearer($kedua)->getJson('/api/studio/media/1')->assertStatus(403);
        $this->asBearer($kedua)->patchJson('/api/studio/media/1', ['score' => 1])->assertStatus(403);
        $this->asBearer($kedua)->deleteJson('/api/studio/media/1')
            ->assertStatus(403)
            ->assertJsonPath('message', 'Konten ini bukan milik Anda.');
    }

    public function test_hapus_konten_beserta_filenya(): void
    {
        $response = $this->asBearer($this->creator)->post('/api/studio/media', $this->payload([
            'thumbnail' => UploadedFile::fake()->image('cover.jpg'),
        ]), ['Accept' => 'application/json']);
        $id = $response->json('data.id');
        $path = $response->json('data.thumbnail_path');

        $this->asBearer($this->creator)->deleteJson("/api/studio/media/{$id}")->assertOk();

        Storage::disk('public')->assertMissing($path);
        $this->asGuest()->getJson("/api/media/{$id}")->assertNotFound();
    }

    public function test_katalog_publik_tanpa_token(): void
    {
        $this->asGuest()->getJson('/api/media?search=frieren')
            ->assertOk()
            ->assertJsonCount(1, 'data');

        $this->getJson('/api/media/6')
            ->assertOk()
            ->assertJsonPath('data.creator.name', 'FlipPlay Studio')
            ->assertJsonPath('data.collected_count', 2);

        // Menulis lewat route publik sudah tidak ada
        $this->postJson('/api/media', $this->payload())->assertStatus(405);
    }
}
