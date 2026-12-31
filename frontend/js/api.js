// =====================================================================
// apiFetch: SATU pembungkus untuk SEMUA request ke API FlipPlay.
//   1. menyusun URL lengkap dari API_BASE_URL + endpoint
//   2. melampirkan token JWT dari localStorage ke header Authorization
//   3. mengatur Content-Type JSON (kecuali body berupa FormData)
//   4. memeriksa response.ok -> melempar error berisi status + body
//   5. 401 ditangani global oleh handleExpiredSession()
// =====================================================================
async function apiFetch(endpoint, options = {}) {
  const token = localStorage.getItem('token');

  const headers = {
    Accept: 'application/json', // Laravel selalu membalas JSON
    ...options.headers,
  };

  // FormData tidak boleh diberi Content-Type manual:
  // browser mengisinya sendiri lengkap dengan boundary multipart.
  if (options.body && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, { ...options, headers });
  } catch (networkError) {
    // Server mati atau diblokir CORS -> "Failed to fetch"
    const error = new Error('Tidak bisa terhubung ke server API. Pastikan backend berjalan dan CORS sudah benar.');
    error.status = 0;
    throw error;
  }

  // 401 = token tidak ada / salah / kedaluwarsa / sudah logout
  if (response.status === 401) {
    handleExpiredSession();
    const error = new Error('Sesi berakhir, silakan login kembali.');
    error.status = 401;
    throw error;
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const error = new Error(body?.message || `Terjadi kesalahan (status ${response.status}).`);
    error.status = response.status; // 403, 404, 409, 422, 500, ...
    error.body = body;              // berisi errors per field untuk 422
    throw error;
  }

  if (response.status === 204) return null;
  return response.json();
}

// Dipanggil otomatis oleh apiFetch saat backend membalas 401.
function handleExpiredSession() {
  // Kalau sebelumnya ada sesi (token/role tersimpan), berarti sesinya berakhir.
  // Kalau tidak pernah login, minta pengguna login terlebih dahulu.
  const hadSession = Boolean(localStorage.getItem('token') || localStorage.getItem('userRole'));

  clearSession();

  const message = hadSession
    ? 'Sesi kamu telah berakhir atau token tidak valid. Silakan login kembali.'
    : 'Kamu belum login. Silakan login terlebih dahulu.';

  if (typeof setFlash === 'function') setFlash(message, 'error');
  window.location.replace('login.html');
}

// ---------------------------------------------------------------------
// Data sesi di localStorage
// ---------------------------------------------------------------------
    function saveSession({ token, role, name, id }) {
    localStorage.setItem('token', token);
    localStorage.setItem('userRole', role);
    localStorage.setItem('userName', name);
    localStorage.setItem('userId', id);
    }

    function clearSession() {
    ['token', 'userRole', 'userName', 'userId'].forEach((key) => localStorage.removeItem(key));
    }

function getSession() {
  return {
    token: localStorage.getItem('token'),
    role: localStorage.getItem('userRole'),
    name: localStorage.getItem('userName'),
    id: localStorage.getItem('userId'),
  };
}

// Mencegah teks dari database dijalankan sebagai HTML (XSS)
// saat ditampilkan lewat innerHTML.
function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
