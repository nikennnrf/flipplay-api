# FlipPlay

FlipPlay adalah aplikasi katalog tontonan (anime/film/series). Pengguna bisa menjelajahi
katalog, mendaftar, login, dan menyimpan tontonan ke koleksi. Pengguna dengan role **creator**
punya **Creator Studio** untuk mengunggah konten baru beserta poster, mengubah, dan menghapus
kontennya sendiri.

Project ini terdiri dari dua bagian:

- **Backend**: REST API Laravel 12 (Modul 4–5): CRUD, autentikasi JWT, role `user`/`creator`,
  upload file.
- **Frontend**: HTML, CSS, dan JavaScript murni (Modul 6) di folder `frontend/`, terhubung ke
  API lewat `fetch`.

## Teknologi

| Bagian | Teknologi |
|---|---|
| Backend | PHP 8.2, Laravel 12, MySQL (Laragon), `php-open-source-saver/jwt-auth` |
| Frontend | HTML5, CSS3, JavaScript (ES2020, tanpa framework/build tool) |
| Pengujian API | Postman |
| Tools | Composer, VS Code + Live Server, HeidiSQL |

## Akun demo

Semua akun dibuat oleh seeder. Password semuanya: `password`.

| Nama | Email | Role | Keterangan |
|---|---|---|---|
| Niken | `niken@flipplay.test` | user | Bisa melihat katalog dan menyimpan koleksi |
| Dina | `dina@flipplay.test` | user | |
| FlipPlay Studio | `creator@flipplay.test` | creator | Pemilik konten katalog, bisa membuka Creator Studio |
| Studio Kedua | `creator2@flipplay.test` | creator | Creator tanpa konten (untuk uji 403 bukan pemilik) |

Akun yang dibuat lewat halaman **Daftar** selalu mendapat role `user`.

## Instalasi (pertama kali)

```bash
git clone <url-repository> flipplay-api
cd flipplay-api

composer install
cp .env.example .env          # Windows PowerShell: copy .env.example .env

php artisan key:generate
php artisan jwt:secret
```

Buat database kosong `flipplay_api` di MySQL (Laragon → Database), sesuaikan `DB_*` di `.env`, lalu:

```bash
php artisan migrate:fresh --seed
php artisan storage:link
```

## Cara menjalankan

### 1. Backend
```bash
php artisan serve
```
API berjalan di `http://127.0.0.1:8000/api`. Biarkan terminal ini tetap terbuka.

### 2. Frontend
1. Buka folder `flipplay-api` di VS Code dan pasang extension **Live Server**.
2. Klik kanan `frontend/index.html` → **Open with Live Server**.
3. Buka `http://127.0.0.1:5500/frontend/index.html`.

Alamat API diatur di satu tempat, `frontend/js/config.js`:
```js
const API_BASE_URL = 'http://127.0.0.1:8000/api';
```

Jika frontend dibuka dari alamat lain, tambahkan alamat itu ke `allowed_origins` di
`config/cors.php`, lalu jalankan `php artisan config:clear`.

### 3. Postman
Import `postman/FlipPlay-API.postman_collection.json` (versi terbaru Modul 6; file `FlipPlay-API-Modul5.postman_collection.json` adalah arsip Modul 5), lalu jalankan request dari atas ke bawah.
Request login otomatis menyimpan token ke variabel collection.

## Fitur backend (REST API)

| Fitur | Cara menggunakan |
|---|---|
| Katalog media (publik) | `GET /api/media`, bisa dengan filter `?search=`, `?type=`, `?genre=`, `?page=`. Detail: `GET /api/media/{id}` |
| Registrasi & login (JWT) | `POST /api/auth/register` (role otomatis `user`), lalu `POST /api/auth/login` untuk mendapat token |
| Profil & logout | Kirim header `Authorization: Bearer <token>` ke `GET /api/auth/me` dan `POST /api/auth/logout`. Token yang sudah logout tidak bisa dipakai lagi |
| Koleksi pengguna | Login dulu, lalu `GET/POST /api/users/{id}/collection`, `PATCH` untuk menandai sudah ditonton, `DELETE /api/users/{id}/collection/{media}` untuk menghapus |
| Creator Studio | Login sebagai creator (`creator@flipplay.test`), lalu CRUD di `/api/studio/media`. Role `user` ditolak dengan 403 |
| Upload poster | Kirim `thumbnail` (JPG/PNG/WEBP, maks. 2 MB) sebagai `multipart/form-data` ke `POST /api/studio/media`. Respons berisi `thumbnail_url` yang bisa dibuka langsung |
| Validasi & pesan error | Isian tidak valid dibalas 422 dengan pesan per field; tanpa token 401; role tidak berhak atau bukan pemilik konten 403 |

Daftar lengkap endpoint ada di [`docs/API.md`](docs/API.md) dan collection Postman di folder `postman/`.

## Fitur frontend

### Fitur wajib Modul 6

| Fitur | Halaman |
|---|---|
| Register dan login, token + role disimpan di `localStorage` | `register.html`, `login.html` |
| Katalog dari `GET /api/media` dengan loading state, pencarian, filter tipe, pagination; setiap poster bisa dibalik untuk melihat detail | `index.html` |
| Simpan ke koleksi (aksi protected, butuh token) | `index.html` |
| Menu Creator Studio hanya tampil untuk role creator | semua halaman |
| Route guard: Creator Studio tanpa login / role user dialihkan ke login | `studio.html` |
| Tambah konten + upload poster (`FormData`, bisa seret & lepas) dengan pratinjau poster langsung, error validasi per field | `studio.html` |
| Ubah konten (method spoofing `_method=PATCH`) dan hapus konten (dengan konfirmasi) | `studio.html` |
| Poster ditampilkan dari `thumbnail_url` API | `index.html`, `studio.html` |
| 401 → kembali ke login dengan pesan sesi berakhir; 403 → pesan akses ditolak | semua halaman |
| Logout memanggil `POST /api/auth/logout` lalu menghapus token | semua halaman |

### Fitur tambahan

| Fitur | Halaman | Keterangan |
|---|---|---|
| Filter genre | `index.html` | Pilihan genre dikirim sebagai `?genre=` ke `GET /api/media` |
| Koleksi saya | `collection.html` | Daftar koleksi dari `GET /api/users/{id}/collection`, tandai sudah/belum ditonton (`PATCH`), hapus dari koleksi (`DELETE` + konfirmasi), filter status, dan bar progres tontonan |
| Indikator sesi | semua halaman (saat login) | Membaca `exp` dari payload JWT dan menampilkan sisa waktu sesi; peringatan saat kurang dari 5 menit; otomatis kembali ke login saat token kedaluwarsa |
| Cek file sebelum upload | `studio.html` | Menolak file selain JPG/PNG/WEBP atau lebih dari 2 MB sebelum dikirim ke server (validasi utama tetap di backend) |

## Struktur folder

```
flipplay-api/
├── app/
│   ├── Http/Controllers/     AuthController, MediaController, StudioMediaController, CollectionController
│   ├── Http/Middleware/      CheckRole (alias "role")
│   ├── Http/Requests/        validasi register, login, media (termasuk thumbnail)
│   ├── Http/Resources/       MediaResource, UserResource (bentuk JSON respons)
│   └── Models/               User (JWTSubject, role), Media
├── config/cors.php           alamat frontend yang diizinkan
├── database/migrations/      tabel users, media, media_user, role, creator_id, thumbnail_path
├── database/seeders/         MediaSeeder, UserSeeder, CreatorSeeder
├── routes/api.php            route public, auth:api, role:creator
├── storage/app/public/thumbnails/   file poster yang diunggah
├── frontend/                 FRONTEND (Modul 6)
│   ├── index.html            halaman utama / katalog + filter genre
│   ├── login.html, register.html
│   ├── studio.html           Creator Studio (khusus creator)
│   ├── collection.html       koleksi saya (khusus pengguna login)
│   ├── css/style.css
│   └── js/
│       ├── config.js         API_BASE_URL (konfigurasi terpusat)
│       ├── api.js            apiFetch, handleExpiredSession, data sesi
│       ├── ui.js             toast, dialog konfirmasi, kartu poster flip, loading tombol, error per field
│       ├── auth.js           register, login, logout, menu sesuai role, route guard
│       ├── session.js        indikator sisa waktu sesi dari payload JWT
│       ├── home.js           katalog, filter genre, konten baru, simpan koleksi
│       ├── collection.js     daftar koleksi, tandai ditonton, hapus, progres
│       ├── studio.js         tambah/ubah/hapus konten + upload poster
│       └── upload-check.js   cek tipe dan ukuran file sebelum upload
├── docs/API.md               dokumentasi endpoint
├── postman/                  Postman Collection
├── .env.example              contoh konfigurasi (tanpa nilai rahasia)
└── README.md
```

## Dokumentasi endpoint

Lihat [`docs/API.md`](docs/API.md) untuk method, endpoint, auth, role, deskripsi, dan contoh request/respons.
Panduan demo langkah demi langkah: [`docs/DEMO-MODUL6.md`](docs/DEMO-MODUL6.md).

## Catatan keamanan

- `.env` (berisi `APP_KEY`, `JWT_SECRET`, password database) tidak di-commit karena sudah ada di `.gitignore`.
  Gunakan `.env.example` sebagai panduan.
- Menyembunyikan menu Creator Studio di frontend hanya untuk kenyamanan tampilan. Proteksi
  sebenarnya ada di backend (`auth:api` dan `role:creator`).
- Token disimpan di `localStorage`. Untuk mencegah XSS, semua teks dari API ditampilkan lewat
  `escapeHtml()` sebelum masuk ke `innerHTML`.
