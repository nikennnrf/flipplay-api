# Dokumentasi Endpoint API FlipPlay

Base URL (local): `http://127.0.0.1:8000/api`

Semua request mengirim header `Accept: application/json`.
Endpoint dengan Auth **Ya** wajib membawa header `Authorization: Bearer <token>`.
Token didapat dari `POST /auth/login`.

## Ringkasan endpoint

| Method | Endpoint | Auth | Role | Deskripsi |
|---|---|---|---|---|
| POST | `/auth/register` | Tidak | - | Mendaftarkan akun baru. Role selalu `user`, field `role` di body diabaikan. |
| POST | `/auth/login` | Tidak | - | Login, mengembalikan token JWT. |
| GET | `/auth/me` | Ya (Bearer) | user, creator | Menampilkan profil pemilik token (termasuk `role`). |
| POST | `/auth/logout` | Ya (Bearer) | user, creator | Mengakhiri sesi, token masuk blacklist. |
| GET | `/media` | Tidak | - | Daftar konten FlipPlay (pagination, filter `?search=`, `?type=`, `?genre=`). |
| GET | `/media/{id}` | Tidak | - | Detail konten beserta creator. |
| GET | `/users` | Ya (Bearer) | user, creator | Daftar pengguna. |
| GET | `/users/{id}` | Ya (Bearer) | user, creator | Detail pengguna. |
| GET | `/users/{id}/collection` | Ya (Bearer) | user, creator | Koleksi tontonan pengguna. |
| POST | `/users/{id}/collection` | Ya (Bearer) | pemilik koleksi | Menambah konten ke koleksi sendiri. |
| PATCH | `/users/{id}/collection/{media}` | Ya (Bearer) | pemilik koleksi | Menandai konten sudah ditonton. |
| DELETE | `/users/{id}/collection/{media}` | Ya (Bearer) | pemilik koleksi | Menghapus konten dari koleksi sendiri. |
| GET | `/studio/media` | Ya (Bearer) | creator | Daftar konten milik creator yang login. |
| POST | `/studio/media` | Ya (Bearer) | creator | Menambah konten + upload thumbnail (`multipart/form-data`). |
| GET | `/studio/media/{id}` | Ya (Bearer) | creator (pemilik) | Detail konten milik sendiri. |
| PATCH | `/studio/media/{id}` | Ya (Bearer) | creator (pemilik) | Mengubah konten (JSON), atau `POST` + `_method=PATCH` jika mengganti file. |
| DELETE | `/studio/media/{id}` | Ya (Bearer) | creator (pemilik) | Menghapus konten beserta file thumbnail. |

## Kode status

| Status | Arti |
|---|---|
| 200 | Berhasil |
| 201 | Data berhasil dibuat |
| 401 | Tanpa token, token salah/kedaluwarsa, atau sudah logout |
| 403 | Sudah login tetapi role tidak berhak atau bukan pemilik data |
| 404 | Data tidak ditemukan |
| 409 | Konten sudah ada di koleksi / koleksi penuh |
| 422 | Validasi gagal (respons berisi `errors` per field) |

## Detail request

### POST `/auth/register`
```json
{ "name": "Pengguna Baru", "email": "baru@flipplay.test", "password": "password123" }
```
Respons `201`: data pengguna dengan `role: "user"`.

### POST `/auth/login`
```json
{ "email": "creator@flipplay.test", "password": "password" }
```
Respons `200` (tidak dibungkus `data`):
```json
{ "token": "eyJ0eXAiOiJKV1Qi...", "token_type": "bearer", "expires_in": 3600 }
```
Respons `401`: email atau password salah.

### GET `/media`
Query opsional: `page`, `search`, `type`, `genre`.
Respons `200`:
```json
{
  "data": [
    {
      "id": 1, "title": "Frieren", "type": "TV", "genres": ["Adventure", "Fantasy"],
      "year": 2023, "score": 9.1, "episodes": 28, "duration_minutes": 24,
      "thumbnail_url": "http://127.0.0.1:8000/storage/thumbnails/xxxx.jpg",
      "creator": { "id": 3, "name": "FlipPlay Studio" }
    }
  ],
  "links": { "...": "..." },
  "meta": { "current_page": 1, "last_page": 2, "total": 13 }
}
```

### POST `/studio/media` (creator)
Body `multipart/form-data`:

| Field | Tipe | Wajib | Keterangan |
|---|---|---|---|
| `title` | text | Ya | Unik |
| `type` | text | Ya | contoh `TV`, `Movie` |
| `genres[]` | text (boleh berulang) | Ya | satu baris per genre |
| `year` | number | Ya | |
| `duration` | number | Ya | menit per episode |
| `episodes` | number | Tidak | |
| `score` | number | Tidak | 0–10 |
| `synopsis` | text | Tidak | |
| `thumbnail` | file | Tidak | `jpg`, `jpeg`, `png`, `webp`, maks 2 MB |

Respons `201`: data konten, termasuk `thumbnail_url` yang bisa dibuka langsung di browser.
Respons `422`: `{ "message": "...", "errors": { "title": ["..."], "thumbnail": ["..."] } }`.

### Mengubah konten dengan file (method spoofing)
PHP tidak membaca body `multipart/form-data` pada `PATCH`, jadi kirim:
```
POST /studio/media/{id}
_method=PATCH
thumbnail=<file baru>   (opsional)
title=...               (field lain opsional)
```
Thumbnail lama otomatis dihapus dari storage.

### POST `/users/{id}/collection`
```json
{ "media_id": 13 }
```
Hanya boleh untuk koleksi milik sendiri (`403` jika bukan). `409` jika konten sudah ada.

## Akun demo (dari seeder, password: `password`)

| Email | Role |
|---|---|
| `niken@flipplay.test` | user |
| `dina@flipplay.test` | user |
| `creator@flipplay.test` | creator |
| `creator2@flipplay.test` | creator |

Postman Collection: `postman/FlipPlay-API.postman_collection.json`.
