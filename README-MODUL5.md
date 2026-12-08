# FlipPlay API – Modul 5 (JWT, Middleware, Role, Creator Studio, File Upload)

Lanjutan langsung dari project `flipplay-api` Modul 4. Zip ini hanya berisi file yang **baru**
atau **berubah**. File Modul 4 lain (UserSeeder, MediaSeeder, migration lama) tidak disentuh.

## Langkah pemasangan (di folder project `flipplay-api`)

1. Pasang paket JWT (di PHP 8.2 Composer otomatis memilih versi 2.8.x):
   ```powershell
   composer require php-open-source-saver/jwt-auth
   php artisan vendor:publish --provider="PHPOpenSourceSaver\JWTAuth\Providers\LaravelServiceProvider"
   php artisan jwt:secret
   ```
   Setelah itu ada file `config/jwt.php` dan baris `JWT_SECRET=...` di `.env`.

2. Copy semua isi zip (`app`, `bootstrap`, `config`, `database`, `routes`, `tests`, `postman`,
   `README-MODUL5.md`) ke folder `flipplay-api`, lalu pilih **Replace**.

3. Hapus test lama Modul 4 yang sudah tidak cocok (route tulis media pindah ke Creator Studio):
   ```powershell
   del tests\Feature\MediaApiTest.php
   ```

4. Siapkan database dan storage:
   ```powershell
   php artisan config:clear
   php artisan migrate:fresh --seed
   php artisan storage:link
   ```

5. Cek route (harus 17 route `api/...`), lalu jalankan server:
   ```powershell
   php artisan route:list --path=api
   php artisan serve
   ```

6. Postman: **Import** `postman/FlipPlay-API-Modul5.postman_collection.json`, lalu jalankan
   request berurutan dari atas. Request login otomatis menyimpan token.

7. (Opsional) `php artisan test` → 22 test lulus. Butuh ekstensi `pdo_sqlite` aktif di PHP.

## Akun dari seeder (password semua: `password`)

| ID | Nama | Email | Role |
|---|---|---|---|
| 1 | Niken | niken@flipplay.test | user |
| 2 | Dina | dina@flipplay.test | user |
| 3 | FlipPlay Studio | creator@flipplay.test | creator (pemilik 12 media katalog) |
| 4 | Studio Kedua | creator2@flipplay.test | creator (belum punya konten) |

Akun creator hanya dibuat lewat `CreatorSeeder`. Register selalu menghasilkan role `user`,
walaupun body request berisi `"role": "creator"`.

## Endpoint dan hak akses

| Method | Endpoint | Akses | Fungsi |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Daftar akun (role user) |
| POST | `/api/auth/login` | Public | Login, mengembalikan token JWT |
| GET | `/api/media` | Public | Katalog (`?search=`, `?type=`, `?genre=`) |
| GET | `/api/media/{media}` | Public | Detail media + creator + pengguna yang mengoleksi |
| GET | `/api/auth/me` | Login | Profil pemilik token |
| POST | `/api/auth/logout` | Login | Token masuk blacklist, tidak bisa dipakai lagi |
| GET | `/api/users`, `/api/users/{user}` | Login | Data pengguna |
| GET/POST | `/api/users/{user}/collection` | Login | Lihat / tambah koleksi (ubah hanya koleksi sendiri) |
| PATCH/DELETE | `/api/users/{user}/collection/{media}` | Login | Tandai ditonton / hapus dari koleksi sendiri |
| GET/POST | `/api/studio/media` | Creator | Daftar konten saya / tambah konten + thumbnail |
| GET/PATCH/DELETE | `/api/studio/media/{media}` | Creator | Detail / ubah / hapus konten milik sendiri |

Status penolakan:

| Status | Arti | Ditolak oleh |
|---|---|---|
| 401 | Tanpa token, token palsu/kedaluwarsa, atau sudah logout | `auth:api` |
| 403 | Sudah login tapi role tidak berhak, atau bukan pemilik data | `role:creator` / controller |
| 422 | Validasi gagal (judul kosong, file bukan gambar, file > 2 MB, dll.) | Form Request |
| 409 | Media sudah ada di koleksi / koleksi penuh | `CollectionController` |

## Upload thumbnail di Postman

- **Tambah konten:** `POST /api/studio/media`, tab Body → **form-data**. Isi field teks
  (`title`, `type`, `genres[]` (boleh lebih dari satu baris), `year`, `duration`, ...) dan field
  `thumbnail` bertipe **File**.
- **Ganti thumbnail:** PHP tidak membaca file dari request PATCH form-data. Kirim **POST** ke
  `/api/studio/media/{id}` dengan field tambahan `_method` = `PATCH` (method spoofing Laravel).
  Thumbnail lama otomatis dihapus dari storage.
- Validasi: `image`, `mimes:jpg,jpeg,png,webp`, `max:2048` (2 MB).
- File tersimpan di `storage/app/public/thumbnails/` dan bisa dibuka lewat `thumbnail_url`
  di respons, misalnya `http://127.0.0.1:8000/storage/thumbnails/xxxx.jpg`.

## Pemetaan ke ketentuan demo

| Ketentuan | Penerapan |
|---|---|
| JWT + register/login/logout/me | `AuthController`, guard `api` driver `jwt` di `config/auth.php`, `User implements JWTSubject` |
| Token logout tidak bisa dipakai lagi | `auth('api')->logout()` memasukkan token ke blacklist → `/auth/me` 401 |
| `auth:api` + public/protected terpisah | `routes/api.php`: blok public di atas, `Route::middleware('auth:api')->group(...)` di bawah |
| Dua role, default user | Migration `add_role_to_users_table` (`default('user')`) |
| Role bukan dari register, creator dari seeder | `role` tidak ada di `$fillable`, `RegisterRequest` tidak punya field role, `CreatorSeeder` |
| Middleware role | `app/Http/Middleware/CheckRole.php`, alias `role` di `bootstrap/app.php` |
| Creator Studio CRUD, user ditolak | `StudioMediaController` di group `role:creator` (prefix `/api/studio`) |
| File upload tervalidasi, disk public, URL publik | `StoreMediaRequest`/`UpdateMediaRequest` (rule `thumbnail`), `store('thumbnails', 'public')`, accessor `thumbnail_url` |
| Pengujian Postman berhasil & gagal | `postman/FlipPlay-API-Modul5.postman_collection.json` (35 request) |

## Upload ke GitHub

```powershell
git add .
git commit -m "Modul 5: JWT, role creator, Creator Studio, upload thumbnail"
git push
```
`.env` (berisi `JWT_SECRET`) tidak ikut ter-upload karena sudah ada di `.gitignore`.
