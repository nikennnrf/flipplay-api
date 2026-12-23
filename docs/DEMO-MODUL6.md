# Panduan Demo Modul 6 – FlipPlay

Urutan ini mengikuti **Alur yang Diharapkan** di modul. Siapkan dulu:
Laragon **Start All**, `php artisan serve`, Live Server di `frontend/index.html`,
dan DevTools (**F12**) dengan tab **Network** terbuka.

| No | Alur di modul | Yang dilakukan | Yang terlihat |
|---|---|---|---|
| 1 | Registrasi dan login sebagai user baru | **Daftar** → isi form kosong dulu (error per field) → isi benar → **Masuk** | Error merah per field; lalu toast "Akun berhasil dibuat dengan role user", email terisi otomatis di halaman login |
| 2 | Token tersimpan, halaman utama menampilkan konten | Setelah login, buka **Application → Local Storage** | `token`, `userRole = user`; katalog dari `GET /api/media` dengan loading |
| 3 | Menu Creator Studio tidak tampil untuk user | Lihat header | Hanya menu **Katalog** |
| 4 | User membuka URL Creator Studio langsung | Ketik `.../frontend/studio.html` di address bar | Dialihkan ke login: "Akses ditolak: Creator Studio hanya untuk role creator" |
| 5 | Creator login | Di halaman login klik **Creator · FlipPlay Studio** → **Masuk** | Toast selamat datang |
| 6 | Menu Creator Studio tampil | Lihat header | Menu **Creator Studio** muncul |
| 7 | Tambah konten, data tidak valid → error per field | Buka Studio → klik **Unggah konten** dengan form kosong | Error di bawah Judul, Tipe, Genre, Tahun, Durasi (respons 422) |
| 8 | Upload file cover dengan FormData | Isi form + pilih atau seret gambar (pratinjau poster di kanan ikut berubah) → **Unggah konten** | Tombol berubah "Mengunggah konten" dengan spinner dan nonaktif; Network: `POST /api/studio/media` tipe `multipart/form-data`, status 201 |
| 9 | Konten baru langsung tampil di halaman utama | Klik **Lihat di katalog** | Bagian "Baru saja kamu unggah" berisi konten tersebut dengan posternya |
| 10 | File bisa diakses lewat URL dari API | Klik tautan file di hasil unggah, atau balik poster lalu **Buka file poster** | Gambar terbuka di `http://127.0.0.1:8000/storage/thumbnails/...` |
| 11 | Creator mengubah atau menghapus konten | Studio → **Ubah** (ganti judul/poster) atau **Hapus** → **Batal** lalu **Hapus konten** | Toast berhasil; saat Batal tidak ada request di Network |
| 12 | Token dihapus lewat DevTools, aksi protected dicoba | Application → Local Storage → hapus `token` → klik **Unggah konten** | Dialihkan ke login: "Sesi kamu telah berakhir atau token tidak valid" |
| 13 | Login kembali, lalu logout | Masuk → klik **Keluar** | Network: `POST /api/auth/logout` dengan header Bearer; token hilang dari Local Storage |
| 14 | Setelah logout, aksi protected ditolak | Katalog → klik poster untuk membaliknya → **Simpan ke koleksi** | Network: `POST /api/users/.../collection` status **401**; dialihkan ke login dengan pesan |

## Bonus: membuktikan proteksi ada di backend (403)
Login sebagai user, lalu di Console jalankan:
```js
localStorage.setItem('userRole', 'creator');
```
Buka `studio.html`. Route guard frontend tertipu, tetapi request `GET /api/studio/media`
dibalas **403** oleh middleware `role:creator`, dan halaman menampilkan pesan
"Akses ditolak oleh server" lalu kembali ke login. Halaman tidak crash.

## Letak kode untuk dijelaskan

| Topik | File | Fungsi |
|---|---|---|
| Base URL terpusat | `frontend/js/config.js` | `API_BASE_URL` |
| Fetch terpusat + token + 401 | `frontend/js/api.js` | `apiFetch`, `handleExpiredSession` |
| Login, simpan token & role | `frontend/js/auth.js` | `login` (fetch manual lalu `GET /auth/me`) |
| Register | `frontend/js/auth.js` | `register` |
| Logout | `frontend/js/auth.js` | `logout` (`try...finally`) |
| Menu sesuai role | `frontend/js/auth.js` | `renderNavigation` |
| Route guard | `frontend/js/auth.js` + `studio.js` | `requireRole('creator')` |
| Katalog + loading | `frontend/js/home.js` | `loadMedia` |
| Kartu poster yang bisa dibalik | `frontend/js/ui.js` | `renderFlipCard`, `enableFlip` |
| Pratinjau poster langsung | `frontend/js/studio.js` | `updatePreview` |
| Upload FormData | `frontend/js/studio.js` | `submitMedia` |
| Ubah (method spoofing) | `frontend/js/studio.js` | `submitMedia` (`_method=PATCH`) |
| Hapus + konfirmasi | `frontend/js/studio.js` | `deleteMedia` |
| Error per field | `frontend/js/ui.js` | `showFieldErrors` |
| Tombol nonaktif saat request | `frontend/js/ui.js` | `setButtonLoading` |
