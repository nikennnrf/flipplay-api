<?php

namespace App\Http\Controllers;

use App\Http\Requests\LoginRequest;
use App\Http\Requests\RegisterRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use PHPOpenSourceSaver\JWTAuth\JWTGuard;

/**
 * Autentikasi JWT: register, login, me, logout.
 */
class AuthController extends Controller
{
    /**
     * POST /api/auth/register (public)
     * Password dikirim apa adanya; cast 'hashed' di model User yang meng-hash-nya.
     */
    public function register(RegisterRequest $request): JsonResponse
    {
        $user = User::create($request->validated());

        return (new UserResource($user->fresh()))
            ->additional(['message' => 'Registrasi berhasil. Silakan login.'])
            ->response()
            ->setStatusCode(201);
    }

    /**
     * POST /api/auth/login (public)
     * Email + password cocok -> kembalikan token JWT. Salah -> 401.
     */
    public function login(LoginRequest $request): JsonResponse
    {
        $token = $this->guard()->attempt($request->validated());

        if (! $token) {
            return response()->json([
                'message' => 'Email atau password salah.',
            ], 401);
        }

        return response()->json([
            'message' => 'Login berhasil.',
            'data' => new UserResource($this->guard()->user()),
            'token' => $token,
            'token_type' => 'bearer',
            'expires_in' => $this->guard()->getTTL() * 60,   // detik
        ]);
    }

    /**
     * GET /api/auth/me (protected)
     * Profil pengguna pemilik token.
     */
    public function me(): UserResource
    {
        return new UserResource($this->guard()->user());
    }

    /**
     * POST /api/auth/logout (protected)
     * Token dimasukkan ke blacklist, jadi tidak bisa dipakai lagi (401).
     */
    public function logout(): JsonResponse
    {
        $this->guard()->logout();

        return response()->json([
            'message' => 'Logout berhasil. Token sudah tidak berlaku.',
        ]);
    }

    /**
     * Guard "api" (driver jwt di config/auth.php).
     * Tipe JWTGuard ditulis supaya editor mengenali attempt(), logout(), dan getTTL().
     */
    private function guard(): JWTGuard
    {
        /** @var JWTGuard $guard */
        $guard = auth('api');

        return $guard;
    }
}
