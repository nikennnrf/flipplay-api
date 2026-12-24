// =====================================================================
// HALAMAN UTAMA (index.html): katalog konten FlipPlay
//   GET  /api/media?page=&search=&type=&genre=   (public)
//   GET  /api/media/{id}                         (public, konten baru diunggah)
//   POST /api/users/{id}/collection              (protected, wajib token)
// =====================================================================

const gridEl = document.querySelector('#media-grid');
const statusEl = document.querySelector('#media-status');
const paginationEl = document.querySelector('#pagination');
const totalEl = document.querySelector('#media-total');
const filterForm = document.querySelector('#filter-form');
const newBannerEl = document.querySelector('#new-media');

const MIN_LOADING_MS = 500; // supaya loading state terlihat di localhost
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let currentPage = 1;

// ---------------------------------------------------------------------
// GET katalog + loading state + pesan error
// ---------------------------------------------------------------------
async function loadMedia(page = 1) {
  statusEl.innerHTML = statusBox('loading', 'Memuat katalog dari server');
  gridEl.innerHTML = skeletonCards(10);
  paginationEl.innerHTML = '';

  const params = new URLSearchParams({ page });
  const search = filterForm.search.value.trim();
  const type = filterForm.querySelector('input[name="type"]:checked')?.value ?? '';
  const genre = filterForm.querySelector('input[name="genre"]:checked')?.value ?? '';
  if (search) params.set('search', search);
  if (type) params.set('type', type);
  if (genre) params.set('genre', genre);

  try {
    const [result] = await Promise.all([apiFetch(`/media?${params}`), wait(MIN_LOADING_MS)]);
    const items = result.data ?? [];
    currentPage = result.meta?.current_page ?? 1;
    totalEl.textContent = `${result.meta?.total ?? items.length} konten`;

    if (items.length === 0) {
      gridEl.innerHTML = '';
      statusEl.innerHTML = statusBox('empty', search || type || genre
        ? 'Tidak ada konten yang cocok. Coba ganti tipe atau genre.'
        : 'Belum ada konten di FlipPlay.');
      return;
    }

    statusEl.innerHTML = '';
    gridEl.innerHTML = items.map((media) => renderMediaCard(media)).join('');
    if (page === 1 && !search && !type && !genre) renderHeroFan(items);
    renderPagination(result.meta);
  } catch (error) {
    gridEl.innerHTML = '';
    totalEl.textContent = '';
    statusEl.innerHTML = statusBox('error', `Gagal memuat konten: ${error.message}`, true);
  }
}

// ---------------------------------------------------------------------
// Kartu konten: poster dari thumbnail_url API, sisi belakang berisi detail
// ---------------------------------------------------------------------
function renderMediaCard(media, { highlight = false } = {}) {
  const actions = `
    <div class="row">
      <button type="button" class="btn btn-primary btn-sm" data-collect="${media.id}"
        data-title="${escapeHtml(media.title)}">Simpan ke koleksi</button>
    </div>
    ${media.thumbnail_url
      ? `<a class="btn btn-sm" href="${escapeHtml(media.thumbnail_url)}" target="_blank" rel="noopener">Buka file poster</a>`
      : ''}
  `;
  return renderFlipCard(media, { isNew: highlight, actions });
}

// Tiga poster dengan skor tertinggi di halaman pertama untuk hero
function renderHeroFan(items) {
  const fanEl = document.querySelector('#hero-fan');
  if (!fanEl || fanEl.dataset.filled) return;
  const top = [...items]
    .sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0))
    .slice(0, 3);
  if (top.length === 0) return;

  // urutan tampil: kedua, pertama (tengah), ketiga
  const ordered = [top[1], top[0], top[2]].filter(Boolean);
  fanEl.innerHTML = ordered.map((media) => `
    <div class="fan-card">${posterFront(media)}</div>
  `).join('') + `<p class="fan-caption">Skor tertinggi: <strong>${escapeHtml(top[0].title)}</strong>${
    formatScore(top[0].score) ? ` ★ ${formatScore(top[0].score)}` : ''}</p>`;
  fanEl.dataset.filled = 'true';
}

function renderPagination(meta) {
  paginationEl.innerHTML = '';
  if (!meta || meta.last_page <= 1) return;

  const makeButton = (label, page, disabled) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn-sm';
    button.textContent = label;
    button.disabled = disabled;
    button.addEventListener('click', () => {
      loadMedia(page);
      document.querySelector('#katalog').scrollIntoView({ behavior: 'smooth' });
    });
    return button;
  };

  const info = document.createElement('span');
  info.textContent = `Halaman ${meta.current_page} dari ${meta.last_page}`;

  paginationEl.append(
    makeButton('← Sebelumnya', meta.current_page - 1, meta.current_page <= 1),
    info,
    makeButton('Berikutnya →', meta.current_page + 1, meta.current_page >= meta.last_page),
  );
}

// ---------------------------------------------------------------------
// Konten yang baru diunggah dari Creator Studio (index.html?new=ID)
// ditampilkan di bagian atas halaman utama.
// ---------------------------------------------------------------------
async function showNewlyUploaded() {
  const newId = new URLSearchParams(window.location.search).get('new');
  if (!newId) return;

  newBannerEl.classList.remove('hidden');
  newBannerEl.querySelector('.new-grid').innerHTML = skeletonCards(1);

  try {
    const result = await apiFetch(`/media/${encodeURIComponent(newId)}`);
    newBannerEl.querySelector('.new-grid').innerHTML = renderMediaCard(result.data ?? result, { highlight: true });
  } catch (error) {
    newBannerEl.querySelector('.new-grid').innerHTML = statusBox('error', `Konten baru tidak bisa dimuat: ${error.message}`);
  }
}

// ---------------------------------------------------------------------
// Aksi protected: simpan ke koleksi (wajib token)
// Tanpa token / token tidak valid -> backend 401 -> apiFetch
// mengembalikan pengguna ke halaman login dengan pesan yang jelas.
// ---------------------------------------------------------------------
async function addToCollection(mediaId, title, button) {
  const { id: userId } = getSession();
  setButtonLoading(button, true, 'Menyimpan');

  try {
    // userId kosong (belum login) tetap dikirim agar backend yang menolak (401)
    await apiFetch(`/users/${userId || 0}/collection`, {
      method: 'POST',
      body: JSON.stringify({ media_id: Number(mediaId) }),
    });
    showToast(`"${title}" disimpan ke koleksimu.`, 'success');
    button.textContent = 'Tersimpan di koleksi';
    button.disabled = true;
    return;
  } catch (error) {
    if (error.status === 401) return; // sudah dialihkan ke login oleh apiFetch
    if (error.status === 409) {
      showToast(error.message || 'Konten ini sudah ada di koleksimu.', 'info');
    } else if (error.status === 403) {
      showToast(`Akses ditolak: ${error.message}`, 'error');
    } else if (error.status === 422) {
      showToast(Object.values(error.body?.errors ?? {})[0]?.[0] ?? error.message, 'error');
    } else {
      showToast(`Gagal menyimpan: ${error.message}`, 'error');
    }
  }
  setButtonLoading(button, false);
}

// ---------------------------------------------------------------------
// Event
// ---------------------------------------------------------------------
gridEl.addEventListener('click', (event) => {
  const button = event.target.closest('[data-collect]');
  if (button) addToCollection(button.dataset.collect, button.dataset.title, button);
});
newBannerEl.addEventListener('click', (event) => {
  const button = event.target.closest('[data-collect]');
  if (button) addToCollection(button.dataset.collect, button.dataset.title, button);
});
statusEl.addEventListener('click', (event) => {
  if (event.target.closest('[data-retry]')) loadMedia(currentPage);
});

filterForm.addEventListener('submit', (event) => {
  event.preventDefault();
  loadMedia(1);
});
// Ganti tipe atau genre -> katalog langsung dimuat ulang
filterForm.addEventListener('change', (event) => {
  if (event.target.name === 'type' || event.target.name === 'genre') loadMedia(1);
});

enableFlip(gridEl);
enableFlip(newBannerEl);

renderNavigation();
showNewlyUploaded();
loadMedia(1);