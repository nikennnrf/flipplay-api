<?php

namespace Tests\Feature;

use App\Models\User;

/**
 * Helper untuk test API: login lewat endpoint dan kirim token Bearer.
 */
trait ApiTestHelpers
{
    protected function tokenFor(string $email, string $password = 'password'): string
    {
        $token = $this->postJson('/api/auth/login', compact('email', 'password'))
            ->assertOk()
            ->json('token');

        $this->forgetLogin();

        return $token;
    }

    protected function asBearer(string $token): static
    {
        $this->forgetLogin();

        return $this->withHeader('Authorization', 'Bearer ' . $token);
    }

    /**
     * Dalam satu test, guard dan paket JWT masih mengingat user/token dari request sebelumnya.
     * Reset keduanya agar setiap request benar-benar dibaca dari header-nya sendiri,
     * sama seperti request terpisah dari Postman.
     */
    protected function forgetLogin(): void
    {
        $this->app->forgetInstance('tymon.jwt');
        $this->app->forgetInstance('tymon.jwt.auth');
        $this->app['auth']->forgetGuards();
    }

    /** Request tanpa header Authorization. */
    protected function asGuest(): static
    {
        $this->forgetLogin();
        $this->defaultHeaders = array_diff_key($this->defaultHeaders, ['Authorization' => true]);

        return $this;
    }

    protected function userId(string $email): int
    {
        return User::where('email', $email)->value('id');
    }
}
