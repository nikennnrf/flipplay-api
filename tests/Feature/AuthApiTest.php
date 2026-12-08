<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthApiTest extends TestCase
{
    use ApiTestHelpers, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_register_berhasil_dan_role_selalu_user(): void
    {
        $this->postJson('/api/auth/register', [
            'name' => 'Budi',
            'email' => 'budi@flipplay.test',
            'password' => 'password123',
            'role' => 'creator',   // dicoba diselipkan, harus diabaikan
        ])
            ->assertCreated()
            ->assertJsonPath('data.role', 'user');

        $this->assertSame('user', User::where('email', 'budi@flipplay.test')->value('role'));
    }

    public function test_register_gagal_validasi_dan_email_duplikat(): void
    {
        $this->postJson('/api/auth/register', ['name' => '', 'email' => 'salah', 'password' => '123'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['name', 'email', 'password']);

        $this->postJson('/api/auth/register', ['name' => 'Niken', 'email' => 'niken@flipplay.test', 'password' => 'password123'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['email' => 'Email sudah terdaftar.']);
    }

    public function test_login_mengembalikan_token(): void
    {
        $this->postJson('/api/auth/login', ['email' => 'niken@flipplay.test', 'password' => 'password'])
            ->assertOk()
            ->assertJsonStructure(['token', 'token_type', 'expires_in', 'data' => ['id', 'role']])
            ->assertJsonPath('data.role', 'user');
    }

    public function test_login_gagal_401(): void
    {
        $this->postJson('/api/auth/login', ['email' => 'niken@flipplay.test', 'password' => 'salah'])
            ->assertStatus(401)
            ->assertJsonPath('message', 'Email atau password salah.');
    }

    public function test_me_butuh_token(): void
    {
        $this->asGuest()->getJson('/api/auth/me')->assertStatus(401);
        $this->asBearer('token-palsu')->getJson('/api/auth/me')->assertStatus(401);

        $token = $this->tokenFor('niken@flipplay.test');
        $this->asBearer($token)->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('data.email', 'niken@flipplay.test');
    }

    public function test_token_tidak_berlaku_setelah_logout(): void
    {
        $token = $this->tokenFor('niken@flipplay.test');

        $this->asBearer($token)->postJson('/api/auth/logout')->assertOk();
        $this->asBearer($token)->getJson('/api/auth/me')->assertStatus(401);
    }

    public function test_request_tanpa_header_accept_tetap_json_401(): void
    {
        // Simulasi Postman tanpa header Accept: tidak boleh redirect / error 500
        $this->asGuest()->get('/api/auth/me')
            ->assertStatus(401)
            ->assertJsonStructure(['message']);
    }
}
