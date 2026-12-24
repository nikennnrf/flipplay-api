// =====================================================================
// INDIKATOR SESI JWT
// Membaca waktu kedaluwarsa (exp) dari payload token JWT, lalu:
//   - menampilkan sisa waktu sesi di header
//   - memberi peringatan 5 menit sebelum token habis
//   - mengembalikan pengguna ke login saat token kedaluwarsa
// Token JWT = header.payload.signature (payload berisi exp, sub, role)
// =====================================================================

function decodeJwtPayload(token) {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64).split('').map((c) => `%${c.charCodeAt(0).toString(16).padStart(2, '0')}`).join(''),
    );
    return JSON.parse(json);
  } catch (error) {
    return null; // token rusak / bukan JWT
  }
}

function formatRemaining(seconds) {
  if (seconds >= 3600) return `${Math.floor(seconds / 3600)} jam ${Math.floor((seconds % 3600) / 60)} mnt`;
  if (seconds >= 300) return `${Math.ceil(seconds / 60)} menit`;
  const m = Math.floor(seconds / 60);
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

(function startSessionIndicator() {
  const logoutBtn = document.querySelector('#logout-btn');
  if (!logoutBtn) return;

  const chip = document.createElement('span');
  chip.id = 'session-timer';
  chip.className = 'session-timer hidden';
  chip.setAttribute('title', 'Sisa waktu token JWT sebelum kedaluwarsa');
  logoutBtn.before(chip);

  let warned = false;

  function tick() {
    const token = localStorage.getItem('token');
    const payload = token ? decodeJwtPayload(token) : null;

    if (!payload?.exp) {
      chip.classList.add('hidden');
      return;
    }

    const remaining = Math.floor(payload.exp - Date.now() / 1000);

    if (remaining <= 0) {
      clearInterval(timer);
      clearSession();
      setFlash('Sesi kamu telah berakhir karena token sudah kedaluwarsa. Silakan login kembali.', 'error');
      window.location.replace('login.html');
      return;
    }

    chip.textContent = `Sesi ${formatRemaining(remaining)}`;
    chip.classList.remove('hidden');
    chip.classList.toggle('is-ending', remaining <= 300);

    if (remaining <= 300 && !warned) {
      warned = true;
      showToast('Sesi kamu berakhir kurang dari 5 menit lagi. Simpan pekerjaanmu, lalu login ulang.', 'info');
    }
  }

  const timer = setInterval(tick, 1000);
  tick();
})();

// Menu "Koleksi saya" hanya untuk pengguna yang sudah login (user & creator)
document.querySelector('#nav-collection')?.classList.toggle('hidden', !localStorage.getItem('token'));