// =====================================================================
// KOLEKSI SAYA (collection.html) - wajib login (role user maupun creator)
//   GET    /api/users/{id}/collection            daftar koleksi
//   PATCH  /api/users/{id}/collection/{media}    tandai sudah/belum ditonton
//   DELETE /api/users/{id}/collection/{media}    hapus dari koleksi
// =====================================================================

// Route guard: halaman ini hanya untuk pengguna yang sudah login
(function guardCollection() {
  const { token, id } = getSession();
  if (!token || !id) {
    setFlash('Silakan login untuk melihat koleksimu.', 'error');
    window.location.replace('login.html');
    return;
  }
  document.body.classList.remove('guard-pending');
  initCollection(id);
})();

function initCollection(userId) {
  const gridEl = document.querySelector('#collection-grid');
  const statusEl = document.querySelector('#collection-status');
  const countEl = document.querySelector('#collection-count');
  const filterEl = document.querySelector('#watch-filter');
  const progressText = document.querySelector('#progress-text');
  const progressBar = document.querySelector('#progress-bar');
  const progressTrack = document.querySelector('.progress-track');

  const MIN_LOADING_MS = 500;
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  let items = []; // [{ media, watched }]

  // Bentuk respons koleksi bisa berupa media dengan pivot, atau objek berisi media.
  // Fungsi ini menyamakan keduanya.
  function normalize(entry) {
    const media = entry.media ?? entry;
    const watched = Boolean(
      entry.is_watched ?? entry.pivot?.is_watched ?? media.pivot?.is_watched ?? media.is_watched ?? false,
    );
    return { media, watched };
  }

  // Respons koleksi dari backend bisa berbentuk:
  //   [ ... ]                          -> langsung array
  //   { data: [ ... ] }                -> array di "data"
  //   { data: { media: [ ... ] } }     -> data pengguna berisi daftar media
  //   { user: {...}, media: [ ... ] }  -> dan bentuk serupa
  // Fungsi ini mencari array daftar media di dalam respons.
  function findList(result) {
    if (Array.isArray(result)) return result;
    const candidates = [result?.data, result?.data?.media, result?.data?.collection, result?.data?.data,
      result?.media, result?.collection, result?.items];
    const found = candidates.find(Array.isArray);
    if (found) return found;
    // cari array pertama yang isinya punya "title" (data media)
    const queue = [result];
    while (queue.length) {
      const node = queue.shift();
      if (!node || typeof node !== 'object') continue;
      for (const value of Object.values(node)) {
        if (Array.isArray(value) && (value.length === 0 || value[0]?.title || value[0]?.media)) return value;
        if (value && typeof value === 'object') queue.push(value);
      }
    }
    console.warn('Bentuk respons koleksi tidak dikenali:', result);
    return [];
  }

  // -------------------------------------------------------------------
  // GET koleksi
  // -------------------------------------------------------------------
  async function loadCollection() {
    statusEl.innerHTML = statusBox('loading', 'Memuat koleksimu dari server');
    gridEl.innerHTML = skeletonCards(5);

    try {
      const [result] = await Promise.all([apiFetch(`/users/${userId}/collection`), wait(MIN_LOADING_MS)]);
      items = findList(result).map(normalize);
      render();
    } catch (error) {
      gridEl.innerHTML = '';
      if (error.status === 401) return; // dialihkan ke login oleh apiFetch
      const message = error.status === 403
        ? `Akses ditolak: ${error.message}`
        : `Gagal memuat koleksi: ${error.message}`;
      statusEl.innerHTML = statusBox('error', message, true);
    }
  }

  function render() {
    const filter = filterEl.querySelector('input:checked')?.value ?? 'all';
    const shown = items.filter(({ watched }) =>
      filter === 'all' || (filter === 'done' ? watched : !watched));

    updateProgress();
    countEl.textContent = `${items.length} tontonan`;

    if (items.length === 0) {
      gridEl.innerHTML = '';
      statusEl.innerHTML = `
        ${statusBox('empty', 'Koleksimu masih kosong. Buka katalog, balik poster, lalu pilih Simpan ke koleksi.')}
        <p class="empty-action"><a class="btn btn-primary" href="index.html#katalog">Buka katalog</a></p>`;
      return;
    }
    if (shown.length === 0) {
      gridEl.innerHTML = '';
      statusEl.innerHTML = statusBox('empty', filter === 'done'
        ? 'Belum ada tontonan yang kamu tandai selesai.'
        : 'Semua tontonan di koleksimu sudah selesai ditonton.');
      return;
    }

    statusEl.innerHTML = '';
    gridEl.innerHTML = shown.map(({ media, watched }) => `
      <div class="collection-item ${watched ? 'is-watched' : ''}">
        ${renderFlipCard(media, {
          actions: `
            <button type="button" class="btn btn-primary btn-sm" data-toggle="${media.id}">
              ${watched ? 'Tandai belum ditonton' : 'Tandai sudah ditonton'}
            </button>
            <button type="button" class="btn btn-danger btn-sm" data-remove="${media.id}"
              data-title="${escapeHtml(media.title)}">Hapus dari koleksi</button>
          `,
        })}
      </div>
    `).join('');
  }

  function updateProgress() {
    const total = items.length;
    const done = items.filter((item) => item.watched).length;
    const percent = total ? Math.round((done / total) * 100) : 0;
    progressBar.style.width = `${percent}%`;
    progressTrack.setAttribute('aria-valuenow', String(percent));
    progressText.textContent = total
      ? `${done} dari ${total} tontonan sudah selesai (${percent}%).`
      : 'Belum ada tontonan di koleksimu.';
  }

  // -------------------------------------------------------------------
  // PATCH tandai sudah/belum ditonton
  // -------------------------------------------------------------------
  async function toggleWatched(mediaId, button) {
    const item = items.find(({ media }) => String(media.id) === String(mediaId));
    if (!item) return;
    const next = !item.watched;

    setButtonLoading(button, true, 'Menyimpan');
    try {
      await apiFetch(`/users/${userId}/collection/${mediaId}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_watched: next }),
      });
      item.watched = next;
      showToast(next
        ? `"${item.media.title}" ditandai sudah ditonton.`
        : `"${item.media.title}" ditandai belum ditonton.`, 'success');
      render();
    } catch (error) {
      if (error.status === 401) return;
      if (error.status === 422) {
        showToast(Object.values(error.body?.errors ?? {})[0]?.[0] ?? error.message, 'error');
      } else if (error.status === 403) {
        showToast(`Akses ditolak: ${error.message}`, 'error');
      } else {
        showToast(`Gagal menyimpan: ${error.message}`, 'error');
      }
      setButtonLoading(button, false);
    }
  }

  // -------------------------------------------------------------------
  // DELETE hapus dari koleksi (dengan konfirmasi)
  // -------------------------------------------------------------------
  async function removeFromCollection(mediaId, title, button) {
    const confirmed = await confirmDialog({
      title: 'Hapus dari koleksi?',
      message: `"${title}" hanya dihapus dari koleksimu. Kontennya tetap ada di katalog.`,
      confirmText: 'Hapus dari koleksi',
    });
    if (!confirmed) return;

    setButtonLoading(button, true, 'Menghapus');
    try {
      await apiFetch(`/users/${userId}/collection/${mediaId}`, { method: 'DELETE' });
      items = items.filter(({ media }) => String(media.id) !== String(mediaId));
      showToast(`"${title}" dihapus dari koleksimu.`, 'success');
      render();
    } catch (error) {
      if (error.status === 401) return;
      if (error.status === 404) {
        showToast('Konten ini sudah tidak ada di koleksimu.', 'info');
        loadCollection();
        return;
      }
      showToast(`Gagal menghapus: ${error.message}`, 'error');
      setButtonLoading(button, false);
    }
  }

  // -------------------------------------------------------------------
  // Event
  // -------------------------------------------------------------------
  gridEl.addEventListener('click', (event) => {
    const toggleBtn = event.target.closest('[data-toggle]');
    if (toggleBtn) return toggleWatched(toggleBtn.dataset.toggle, toggleBtn);
    const removeBtn = event.target.closest('[data-remove]');
    if (removeBtn) removeFromCollection(removeBtn.dataset.remove, removeBtn.dataset.title, removeBtn);
  });
  statusEl.addEventListener('click', (event) => {
    if (event.target.closest('[data-retry]')) loadCollection();
  });
  filterEl.addEventListener('change', render);

  enableFlip(gridEl);
  renderNavigation();
  loadCollection();
}