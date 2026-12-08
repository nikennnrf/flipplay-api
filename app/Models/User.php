<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use PHPOpenSourceSaver\JWTAuth\Contracts\JWTSubject;

/**
 * Pengguna FlipPlay.
 * Modul 4: koleksi media (many-to-many).
 * Modul 5: login dengan JWT (implements JWTSubject) dan role (user / creator).
 */
class User extends Authenticatable implements JWTSubject
{
    /** @use HasFactory<\Database\Factories\UserFactory> */
    use HasFactory, Notifiable;

    public const ROLE_USER = 'user';
    public const ROLE_CREATOR = 'creator';

    public const PLAN_LIMITS = [
        'Free' => 5,
        'Premium' => 100,
    ];

    /**
     * 'role' sengaja TIDAK dimasukkan ke $fillable,
     * supaya tidak ada yang bisa register dengan "role": "creator".
     */
    protected $fillable = [
        'name',
        'email',
        'plan',
        'password',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',   // password otomatis di-hash sebelum disimpan
        ];
    }

    // ===== JWT =====

    /** Nilai yang disimpan di klaim "sub" token: ID user. */
    public function getJWTIdentifier(): mixed
    {
        return $this->getKey();
    }

    /** Klaim tambahan di dalam token. */
    public function getJWTCustomClaims(): array
    {
        return ['role' => $this->role];
    }

    // ===== Relasi =====

    /** Koleksi media milik pengguna (many-to-many, pivot media_user). */
    public function media(): BelongsToMany
    {
        return $this->belongsToMany(Media::class, 'media_user')
            ->withPivot('is_watched')
            ->withTimestamps();
    }

    /** Konten yang dibuat creator ini di Creator Studio (one-to-many). */
    public function createdMedia(): HasMany
    {
        return $this->hasMany(Media::class, 'creator_id');
    }

    // ===== Helper =====

    public function collectionLimit(): int
    {
        return self::PLAN_LIMITS[$this->plan] ?? self::PLAN_LIMITS['Free'];
    }

    public function hasInCollection(int $mediaId): bool
    {
        return $this->media()->wherePivot('media_id', $mediaId)->exists();
    }

    public function hasRole(string ...$roles): bool
    {
        return in_array($this->role, $roles, true);
    }
}
