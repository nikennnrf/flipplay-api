// =====================================================================
// AUTENTIKASI: register, login, logout, navigasi sesuai role, route guard
// Endpoint (Modul 5):
//   POST /api/auth/register   POST /api/auth/login
//   GET  /api/auth/me         POST /api/auth/logout
// =====================================================================

// ---------------------------------------------------------------------
// LOGIN
// Sengaja memakai fetch manual (bukan apiFetch): saat login belum ada token,
// dan 401 di sini artinya "email/password salah", bukan "sesi berakhir".
// ---------------------------------------------------------------------
async function login(email, password) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ email, password }),
    });
  } catch (networkError) {
    const error = new Error('Tidak bisa terhubung ke server API. Pastikan backend berjalan.');
    error.status = 0;
    throw error;
  }

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.message || 'Login gagal.');
    error.status = response.status;
    error.body = result;
    throw error;
  }

  // Response login TIDAK dibungkus "data": { token, token_type, expires_in, ... }
  localStorage.setItem('token', result.token);

  // Ambil profil (nama, role, id) dari protected route /auth/me.
  // Token baru saja disimpan, jadi apiFetch otomatis melampirkannya.
  const me = await apiFetch('/auth/me');
  const user = me.data ?? me.user ?? me;

  saveSession({ token: result.token, role: user.role, name: user.name, id: user.id });
  return user;
}

// ---------------------------------------------------------------------
// REGISTER (role selalu "user"; creator hanya dibuat lewat seeder)
// ---------------------------------------------------------------------
async function register({ name, email, password }) {
  return apiFetch('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
}

// ---------------------------------------------------------------------
// LOGOUT: panggil endpoint (token di-blacklist server), lalu hapus token.
// try...finally -> token tetap dihapus walaupun request gagal.
// ---------------------------------------------------------------------
async function logout() {
  const button = document.querySelector('#logout-btn');
  setButtonLoading(button, true, 'Keluar');

  try {
    // Kalau token sudah tidak valid, apiFetch akan menangani 401 sendiri.
    await apiFetch('/auth/logout', { method: 'POST' });
  } catch (error) {
    console.warn('Logout ke server gagal, token tetap dihapus:', error.message);
  } finally {
    clearSession();
    setFlash('Kamu sudah logout. Token telah dihapus.', 'success');
    window.location.replace('login.html');
  }
}

// ---------------------------------------------------------------------
// NAVIGASI: tampilkan menu sesuai status login & role
// Menu Creator Studio hanya muncul untuk role creator.
// (Kosmetik saja: proteksi sebenarnya ada di backend role:creator.)
// ---------------------------------------------------------------------
function renderNavigation() {
  const { token, role, name } = getSession();
  const isLoggedIn = Boolean(token);

  const toggle = (selector, show) => document.querySelector(selector)?.classList.toggle('hidden', !show);

  toggle('#nav-studio', isLoggedIn && role === 'creator');
  toggle('#nav-collection', isLoggedIn); // menu Koleksi saya untuk semua yang sudah login
  document.querySelectorAll('.creator-only').forEach((el) => el.classList.toggle('hidden', !(isLoggedIn && role === 'creator')));
  document.querySelectorAll('.guest-only').forEach((el) => el.classList.toggle('hidden', isLoggedIn));
  toggle('#user-chip', isLoggedIn);
  toggle('#nav-login', !isLoggedIn);
  toggle('#nav-register', !isLoggedIn);
  toggle('#logout-btn', isLoggedIn);

  const setText = (selector, text) => {
    const el = document.querySelector(selector);
    if (el) el.textContent = text;
  };
  setText('#user-name', name || '');
  setText('#user-role', role || '');
  setText('#user-avatar', (name || '?').trim().charAt(0).toUpperCase());

  // tandai menu halaman aktif
  const page = document.body.dataset.page;
  document.querySelectorAll('.nav-link').forEach((link) => {
    link.classList.toggle('active', link.dataset.page === page);
  });

  document.querySelector('#logout-btn')?.addEventListener('click', logout);
}

// ---------------------------------------------------------------------
// ROUTE GUARD: dipanggil paling awal di halaman yang dilindungi.
// Tanpa login atau role tidak sesuai -> dialihkan ke halaman login.
// ---------------------------------------------------------------------
function requireRole(requiredRole) {
  const { token, role } = getSession();

  if (!token) {
    setFlash('Silakan login sebagai creator untuk membuka Creator Studio.', 'error');
    window.location.replace('login.html');
    return false;
  }

  if (role !== requiredRole) {
    setFlash(`Akses ditolak: Creator Studio hanya untuk role ${requiredRole}. Kamu login sebagai ${role}.`, 'error');
    window.location.replace('login.html');
    return false;
  }

  return true;
}

// ---------------------------------------------------------------------
// Halaman login.html
// ---------------------------------------------------------------------
const loginForm = document.querySelector('#login-form');

if (loginForm) {
  enableLiveErrorClear(loginForm);

  // email dari halaman register (kalau baru daftar)
  const registeredEmail = sessionStorage.getItem('registeredEmail');
  if (registeredEmail) {
    loginForm.email.value = registeredEmail;
    sessionStorage.removeItem('registeredEmail');
    loginForm.password.focus();
  }

  // isi cepat akun demo
  document.querySelectorAll('[data-demo-email]').forEach((button) => {
    button.addEventListener('click', () => {
      loginForm.email.value = button.dataset.demoEmail;
      loginForm.password.value = 'password';
      clearFieldErrors(loginForm);
    });
  });

  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submitBtn = loginForm.querySelector('button[type="submit"]');
    const messageEl = document.querySelector('#login-message');

    clearFieldErrors(loginForm);
    messageEl.textContent = '';
    setButtonLoading(submitBtn, true, 'Memeriksa akun');

    try {
      const user = await login(loginForm.email.value.trim(), loginForm.password.value);
      setFlash(`Halo, ${user.name}. Kamu masuk sebagai ${user.role}.`, 'success');
      window.location.href = 'index.html';
    } catch (error) {
      if (error.status === 422) {
        showFieldErrors(loginForm, error.body?.errors);
      } else if (error.status === 401) {
        messageEl.textContent = 'Email atau password salah.';
      } else {
        messageEl.textContent = error.message;
      }
      setButtonLoading(submitBtn, false);
    }
  });
}

// ---------------------------------------------------------------------
// Halaman register.html
// ---------------------------------------------------------------------
const registerForm = document.querySelector('#register-form');

if (registerForm) {
  enableLiveErrorClear(registerForm);

  registerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submitBtn = registerForm.querySelector('button[type="submit"]');
    const messageEl = document.querySelector('#register-message');

    clearFieldErrors(registerForm);
    messageEl.textContent = '';

    const data = {
      name: registerForm.name.value.trim(),
      email: registerForm.email.value.trim(),
      password: registerForm.password.value,
    };

    // Pengecekan sederhana di sisi klien sebelum request dikirim
    if (registerForm.password_confirmation.value !== data.password) {
      showFieldErrors(registerForm, { password_confirmation: ['Konfirmasi password tidak sama.'] });
      return;
    }

    setButtonLoading(submitBtn, true, 'Membuat akun');

    try {
      await register(data);
      sessionStorage.setItem('registeredEmail', data.email);
      setFlash('Akun berhasil dibuat dengan role user. Silakan login.', 'success');
      window.location.href = 'login.html';
    } catch (error) {
      if (error.status === 422) {
        showFieldErrors(registerForm, error.body?.errors);
      } else {
        messageEl.textContent = error.message;
      }
      setButtonLoading(submitBtn, false);
    }
  });
}

// Halaman login: beri tahu kalau masih ada sesi aktif (misalnya dialihkan
// oleh route guard karena role user membuka Creator Studio).
const sessionNotice = document.querySelector('#session-notice');
if (sessionNotice && getSession().token) {
  const { name, role } = getSession();
  sessionNotice.innerHTML = `Kamu sedang masuk sebagai <strong>${escapeHtml(name)}</strong> (${escapeHtml(role)}).
    Masuk dengan akun lain untuk berganti akun.`;
  sessionNotice.classList.remove('hidden');
}
