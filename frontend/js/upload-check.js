// =====================================================================
// PEMERIKSAAN FILE POSTER SEBELUM DIUNGGAH (sisi klien)
// Menolak file yang bukan JPG/PNG/WEBP atau lebih dari 2 MB SEBELUM
// request dikirim, supaya pengguna langsung tahu tanpa menunggu server.
// Validasi di backend (StoreMediaRequest) tetap berlaku sebagai pengaman utama.
// =====================================================================

(function enableUploadCheck() {
  const input = document.querySelector('#thumbnail');
  const errorEl = document.querySelector('#error-thumbnail');
  if (!input || !errorEl) return;

  const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
  const MAX_BYTES = 2 * 1024 * 1024; // 2 MB, sama dengan aturan max:2048 di Laravel

  input.addEventListener('change', () => {
    const file = input.files[0];
    if (!file) return;

    let message = '';
    if (!ALLOWED_TYPES.includes(file.type)) {
      message = `"${file.name}" bukan gambar JPG, PNG, atau WEBP.`;
    } else if (file.size > MAX_BYTES) {
      message = `Ukuran "${file.name}" ${(file.size / 1024 / 1024).toFixed(1)} MB. Maksimal 2 MB.`;
    }

    if (!message) return;

    // Tunggu event change ini selesai diproses form, baru kosongkan file
    // dan tampilkan pesan (kalau tidak, pesan langsung terhapus lagi).
    setTimeout(() => {
      input.value = '';
      input.dispatchEvent(new Event('change', { bubbles: true })); // pratinjau ikut direset
      errorEl.textContent = message;
      input.closest('[data-field]')?.classList.add('has-error');
    }, 0);
  });
})();