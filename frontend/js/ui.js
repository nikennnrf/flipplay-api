// =====================================================================
// KOMPONEN TAMPILAN BERSAMA
// toast (notifikasi), dialog konfirmasi, pesan antar-halaman (flash),
// loading pada tombol, dan error validasi per field.
// Sengaja tidak memakai alert()/confirm() bawaan browser.
// =====================================================================

function showToast(message, type = 'info') {
  let container = document.querySelector('#toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.setAttribute('aria-live', 'polite');
    document.body.appendChild(container);
  }

  const icons = { success: '✓', error: '!', info: 'i' };
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
  toast.innerHTML = `
    <span class="toast-icon">${icons[type] || 'i'}</span>
    <span class="toast-text">${escapeHtml(message)}</span>
  `;
  container.appendChild(toast);

  requestAnimationFrame(() => toast.classList.add('show'));
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

// Promise<boolean>: true = "Ya", false = "Batal" / Esc / klik di luar.
function confirmDialog({ title, message, confirmText = 'Ya, hapus', cancelText = 'Batal' }) {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div class="modal-icon">!</div>
        <h3 id="modal-title">${escapeHtml(title)}</h3>
        <p>${escapeHtml(message)}</p>
        <div class="modal-actions">
          <button type="button" class="btn btn-ghost" data-action="cancel">${escapeHtml(cancelText)}</button>
          <button type="button" class="btn btn-danger" data-action="confirm">${escapeHtml(confirmText)}</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('show'));

    const close = (result) => {
      document.removeEventListener('keydown', onKey);
      overlay.classList.remove('show');
      setTimeout(() => overlay.remove(), 200);
      resolve(result);
    };
    const onKey = (event) => {
      if (event.key === 'Escape') close(false);
    };

    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) return close(false);
      const action = event.target.closest('[data-action]')?.dataset.action;
      if (action === 'confirm') close(true);
      if (action === 'cancel') close(false);
    });
    document.addEventListener('keydown', onKey);
    overlay.querySelector('[data-action="cancel"]').focus();
  });
}

// Pesan yang dibawa ke halaman berikutnya (dipakai saat redirect).
function setFlash(message, type = 'info') {
  sessionStorage.setItem('flash', JSON.stringify({ message, type }));
}

function showFlash() {
  const raw = sessionStorage.getItem('flash');
  if (!raw) return;
  sessionStorage.removeItem('flash');
  try {
    const { message, type } = JSON.parse(raw);
    showToast(message, type);
  } catch (error) {
    // abaikan flash yang rusak
  }
}

// Tombol submit: nonaktif + spinner selama request berjalan.
function setButtonLoading(button, isLoading, loadingText = 'Memproses...') {
  if (!button) return;
  if (isLoading) {
    button.dataset.originalText = button.innerHTML;
    button.disabled = true;
    button.innerHTML = `<span class="spinner"></span> ${escapeHtml(loadingText)}`;
  } else {
    button.disabled = false;
    if (button.dataset.originalText) button.innerHTML = button.dataset.originalText;
  }
}

// Error 422 Laravel: { errors: { title: ['...'], 'genres.0': ['...'] } }
// Ditampilkan di elemen #error-<field> di bawah masing-masing input.
function showFieldErrors(form, errors = {}) {
  Object.entries(errors).forEach(([key, messages]) => {
    const field = key.split('.')[0]; // genres.0 -> genres
    const errorEl = form.querySelector(`#error-${field}`);
    if (errorEl && !errorEl.textContent) errorEl.textContent = messages[0];
    form.querySelector(`[data-field="${field}"]`)?.classList.add('has-error');
  });

  // fokus ke field pertama yang salah
  form.querySelector('.has-error input, .has-error select, .has-error textarea')?.focus();
}

function clearFieldErrors(form) {
  form.querySelectorAll('.field-error').forEach((el) => (el.textContent = ''));
  form.querySelectorAll('.has-error').forEach((el) => el.classList.remove('has-error'));
}

// Hapus tanda merah begitu pengguna memperbaiki isian.
function enableLiveErrorClear(form) {
  const handler = (event) => {
    const field = event.target.closest('[data-field]');
    if (!field) return;
    field.classList.remove('has-error');
    const errorEl = field.querySelector('.field-error');
    if (errorEl) errorEl.textContent = '';
  };
  form.addEventListener('input', handler);
  form.addEventListener('change', handler);
}

// Kerangka kartu selama data dimuat (skeleton).
function skeletonCards(count = 6) {
  return Array.from({ length: count }, () => `
    <div class="flip-card skeleton" aria-hidden="true">
      <div class="flip-inner"><div class="face"></div></div>
      <div class="card-caption">
        <div class="sk-block sk-line w80"></div>
        <div class="sk-block sk-line w50"></div>
      </div>
    </div>
  `).join('');
}

// ---------------------------------------------------------------------
// Poster & kartu flip (dipakai halaman utama dan pratinjau Creator Studio)
// ---------------------------------------------------------------------
function normalizeGenres(genres) {
  if (Array.isArray(genres)) return genres;
  return String(genres ?? '').split(',').map((g) => g.trim()).filter(Boolean);
}

// Konten tanpa gambar tetap punya "poster cetak" berwarna riso,
// warnanya dipilih dari id atau judul supaya konsisten.
function printPoster(media, extraClass = '') {
  const seed = Number(media.id) || [...String(media.title ?? '')].reduce((a, c) => a + c.charCodeAt(0), 0);
  return `
    <div class="print v${seed % 4} ${extraClass}" aria-hidden="true">
      <span class="print-title ${String(media.title ?? '').length > 14 ? 'long' : ''}">${escapeHtml(media.title || 'Judul konten')}</span>
    </div>
  `;
}

function posterFront(media) {
  return media.thumbnail_url
    ? `<img class="poster-img" src="${escapeHtml(media.thumbnail_url)}" alt="Poster ${escapeHtml(media.title)}" loading="lazy">`
    : printPoster(media);
}

function formatScore(score) {
  if (score === null || score === undefined || score === '') return '';
  const value = Number(score);
  return Number.isFinite(value) ? value.toFixed(1) : '';
}

// options.actions: HTML tombol di sisi belakang kartu
function renderFlipCard(media, { isNew = false, actions = '' } = {}) {
  const genres = normalizeGenres(media.genres);
  const score = formatScore(media.score);
  const duration = media.duration_minutes ?? media.duration;
  const title = escapeHtml(media.title || 'Judul konten');

  return `
    <article class="flip-card" data-id="${escapeHtml(media.id ?? '')}">
      <div class="flip-inner">
        <div class="face front">
          ${posterFront(media)}
          ${score ? `<span class="score-sticker" aria-label="Skor ${score}">${score}</span>` : ''}
          ${isNew ? '<span class="new-sticker">Baru</span>' : ''}
          <button type="button" class="flip-trigger" data-flip aria-pressed="false"
            aria-label="Balik poster ${title} untuk melihat detail"></button>
        </div>
        <div class="face back">
          <h3 class="back-title">${title}</h3>
          <dl class="facts">
            <dt>Tipe</dt><dd>${escapeHtml(media.type || '-')}</dd>
            <dt>Tahun</dt><dd>${escapeHtml(media.year || '-')}</dd>
            <dt>Episode</dt><dd>${escapeHtml(media.episodes || '-')}</dd>
            <dt>Durasi</dt><dd>${duration ? `${escapeHtml(duration)} menit` : '-'}</dd>
          </dl>
          ${media.synopsis ? `<p class="synopsis">${escapeHtml(media.synopsis)}</p>` : ''}
          ${media.creator?.name ? `<p class="creator-line">Diunggah ${escapeHtml(media.creator.name)}</p>` : ''}
          <div class="back-actions">
            ${actions}
            <button type="button" class="btn btn-plain btn-sm" data-flip aria-label="Kembali ke poster ${title}">Balik ke poster</button>
          </div>
        </div>
      </div>
      <div class="card-caption">
        <h3>${title}</h3>
        <div class="tags">
          ${media.type ? `<span class="tag tag-ink">${escapeHtml(media.type)}</span>` : ''}
          ${media.year ? `<span class="tag">${escapeHtml(media.year)}</span>` : ''}
          ${genres.slice(0, 2).map((g) => `<span class="tag">${escapeHtml(g)}</span>`).join('')}
        </div>
      </div>
    </article>
  `;
}

// Membalik kartu saat tombol [data-flip] diklik (event delegation).
function enableFlip(container) {
  container.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-flip]');
    if (!trigger) return;
    const card = trigger.closest('.flip-card');
    const flipped = card.classList.toggle('is-flipped');
    card.querySelector('.flip-trigger')?.setAttribute('aria-pressed', String(flipped));
    // fokus pindah ke sisi yang sedang terlihat
    const target = flipped ? card.querySelector('.back .btn, .back a') : card.querySelector('.flip-trigger');
    target?.focus({ preventScroll: true });
  });
}

function statusBox(type, text, withRetry = false) {
  return `
    <div class="status status-${type}" role="${type === 'error' ? 'alert' : 'status'}">
      ${type === 'loading' ? '<span class="spinner spinner-accent"></span>' : ''}
      <span>${escapeHtml(text)}</span>
      ${withRetry ? '<button type="button" class="btn btn-ghost btn-sm" data-retry>Coba lagi</button>' : ''}
    </div>
  `;
}

document.addEventListener('DOMContentLoaded', showFlash);
