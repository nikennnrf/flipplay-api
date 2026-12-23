// =====================================================================
// CREATOR STUDIO (studio.html) - khusus role creator
//   GET    /api/studio/media           daftar konten milik creator
//   POST   /api/studio/media           tambah konten + upload thumbnail (FormData)
//   POST   /api/studio/media/{id}      ubah konten (_method=PATCH, method spoofing)
//   DELETE /api/studio/media/{id}      hapus konten
// =====================================================================

// ---------------------------------------------------------------------
// ROUTE GUARD: dijalankan PALING AWAL. Tanpa login atau role user
// -> langsung dialihkan ke login, isi halaman tidak pernah ditampilkan.
// ---------------------------------------------------------------------
if (requireRole('creator')) {
  document.body.classList.remove('guard-pending');
  initStudio();
}

function initStudio() {
  const form = document.querySelector('#media-form');
  const listEl = document.querySelector('#studio-list');
  const listStatusEl = document.querySelector('#studio-status');
  const countEl = document.querySelector('#studio-count');
  const paginationEl = document.querySelector('#studio-pagination');
  const formTitleEl = document.querySelector('#form-title');
  const submitBtn = form.querySelector('button[type="submit"]');
  const fieldsEl = document.querySelector('#form-fields');
  const cancelEditBtn = document.querySelector('#cancel-edit');
  const fileInput = document.querySelector('#thumbnail');
  const fileLabelEl = document.querySelector('#file-label');
  const previewEl = document.querySelector('#thumb-preview');
  const currentThumbEl = document.querySelector('#current-thumb');

  const MIN_LOADING_MS = 500;
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  let editingId = null;   // null = mode tambah, angka = mode ubah
  let currentPage = 1;
  let cache = new Map();  // id -> data konten (untuk mengisi form ubah)

  // -------------------------------------------------------------------
  // GET konten milik creator
  // -------------------------------------------------------------------
  async function loadMyMedia(page = currentPage) {
    listStatusEl.innerHTML = statusBox('loading', 'Memuat kontenmu dari server');
    listEl.innerHTML = '<div class="sk-block skeleton"></div>'.repeat(3);
    paginationEl.innerHTML = '';

    try {
      const [result] = await Promise.all([apiFetch(`/studio/media?page=${page}`), wait(MIN_LOADING_MS)]);
      const items = result.data ?? [];
      currentPage = result.meta?.current_page ?? 1;
      countEl.textContent = `${result.meta?.total ?? items.length} konten`;
      cache = new Map(items.map((item) => [String(item.id), item]));

      if (items.length === 0) {
        listEl.innerHTML = '';
        listStatusEl.innerHTML = statusBox('empty', 'Kamu belum punya konten. Isi form di atas untuk mengunggah konten pertamamu.');
        return;
      }

      listStatusEl.innerHTML = '';
      listEl.innerHTML = items.map(renderStudioItem).join('');
      renderPagination(result.meta);
    } catch (error) {
      listEl.innerHTML = '';
      if (error.status === 401) return; // dialihkan ke login oleh apiFetch
      if (error.status === 403) {
        // Role di localStorage diubah manual -> backend tetap menolak.
        setFlash(`Akses ditolak oleh server: ${error.message}`, 'error');
        window.location.replace('login.html');
        return;
      }
      listStatusEl.innerHTML = statusBox('error', `Gagal memuat konten: ${error.message}`, true);
    }
  }

  function renderStudioItem(media) {
    const thumb = media.thumbnail_url
      ? `<img src="${escapeHtml(media.thumbnail_url)}" alt="">`
      : printPoster(media);
    const score = formatScore(media.score);

    return `
      <article class="studio-row ${String(editingId) === String(media.id) ? 'is-editing' : ''}">
        <div class="row-thumb">${thumb}</div>
        <div class="row-info">
          <h3 title="${escapeHtml(media.title)}">${escapeHtml(media.title)}</h3>
          <div class="tags">
            ${media.type ? `<span class="tag tag-ink">${escapeHtml(media.type)}</span>` : ''}
            ${media.year ? `<span class="tag">${escapeHtml(media.year)}</span>` : ''}
            ${score ? `<span class="tag">Skor ${score}</span>` : ''}
          </div>
          ${media.thumbnail_url
            ? `<a href="${escapeHtml(media.thumbnail_url)}" target="_blank" rel="noopener">Buka file poster</a>`
            : '<span class="hint">Belum ada poster</span>'}
        </div>
        <div class="row-actions">
          <button type="button" class="btn btn-sm" data-edit="${media.id}">Ubah</button>
          <button type="button" class="btn btn-danger btn-sm" data-delete="${media.id}"
            data-title="${escapeHtml(media.title)}">Hapus</button>
        </div>
      </article>
    `;
  }

  function renderPagination(meta) {
    paginationEl.innerHTML = '';
    if (!meta || meta.last_page <= 1) return;
    const make = (label, page, disabled) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn btn-ghost btn-sm';
      b.textContent = label;
      b.disabled = disabled;
      b.addEventListener('click', () => loadMyMedia(page));
      return b;
    };
    const info = document.createElement('span');
    info.textContent = `Halaman ${meta.current_page} dari ${meta.last_page}`;
    paginationEl.append(make('←', meta.current_page - 1, meta.current_page <= 1), info,
      make('→', meta.current_page + 1, meta.current_page >= meta.last_page));
  }

  // -------------------------------------------------------------------
  // POST tambah / ubah konten dengan FormData (termasuk file thumbnail)
  // -------------------------------------------------------------------
  async function submitMedia(event) {
    event.preventDefault();
    clearFieldErrors(form);

    const formData = new FormData(form);

    // Field opsional yang kosong tidak dikirim
    ['score', 'episodes', 'synopsis'].forEach((key) => {
      if (String(formData.get(key) ?? '').trim() === '') formData.delete(key);
    });

    // Tidak memilih file -> jangan kirim field file kosong
    const file = formData.get('thumbnail');
    if (file instanceof File && file.size === 0) formData.delete('thumbnail');

    // Mode ubah: PHP tidak membaca multipart pada PATCH, jadi kirim POST
    // dengan _method=PATCH (method spoofing Laravel).
    const isEdit = editingId !== null;
    if (isEdit) formData.append('_method', 'PATCH');

    setButtonLoading(submitBtn, true, isEdit ? 'Menyimpan perubahan' : 'Mengunggah konten');
    fieldsEl.disabled = true; // semua input dikunci selama request

    try {
      const endpoint = isEdit ? `/studio/media/${editingId}` : '/studio/media';
      const result = await apiFetch(endpoint, { method: 'POST', body: formData });
      const media = result.data ?? result;

      if (isEdit) {
        showToast(`Perubahan "${media.title}" tersimpan.`, 'success');
      } else {
        showUploadResult(media);
        showToast(`"${media.title}" berhasil diunggah.`, 'success');
      }

      resetForm();
      loadMyMedia(isEdit ? currentPage : 1);
    } catch (error) {
      if (error.status === 401) return; // dialihkan ke login oleh apiFetch
      if (error.status === 422) {
        fieldsEl.disabled = false; // buka kunci dulu agar field yang salah bisa difokuskan
        showFieldErrors(form, error.body?.errors);
        showToast('Periksa kembali isian yang ditandai merah.', 'error');
      } else if (error.status === 403) {
        showToast(`Akses ditolak: ${error.message}`, 'error');
      } else if (error.status === 413) {
        showFieldErrors(form, { thumbnail: ['Ukuran file terlalu besar untuk server.'] });
      } else {
        showToast(`Gagal menyimpan: ${error.message}`, 'error');
      }
    } finally {
      fieldsEl.disabled = false;
      setButtonLoading(submitBtn, false);
      submitBtn.textContent = editingId === null ? 'Unggah konten' : 'Simpan perubahan';
    }
  }

  // Hasil upload: tampilkan gambar dari URL API + tautan ke halaman utama
  function showUploadResult(media) {
    const box = document.querySelector('#upload-result');
    box.innerHTML = `
      <div class="upload-result-inner">
        ${media.thumbnail_url
          ? `<img src="${escapeHtml(media.thumbnail_url)}" alt="Poster ${escapeHtml(media.title)}">`
          : '<div class="thumb poster-empty"><span>?</span></div>'}
        <div>
          <strong>"${escapeHtml(media.title)}" sudah tayang di katalog</strong>
          ${media.thumbnail_url
            ? `<p>File: <a href="${escapeHtml(media.thumbnail_url)}" target="_blank" rel="noopener">${escapeHtml(media.thumbnail_url)}</a></p>`
            : '<p>Konten ditambahkan tanpa poster.</p>'}
          <a class="btn btn-primary btn-sm" href="index.html?new=${encodeURIComponent(media.id)}">Lihat di katalog</a>
        </div>
      </div>
    `;
    box.classList.remove('hidden');
  }

  // -------------------------------------------------------------------
  // Mode ubah: isi form dengan data konten
  // -------------------------------------------------------------------
  function startEdit(id) {
    const media = cache.get(String(id));
    if (!media) return;

    editingId = media.id;
    clearFieldErrors(form);
    form.title.value = media.title ?? '';
    form.type.value = media.type ?? '';
    form.year.value = media.year ?? '';
    form.duration.value = media.duration_minutes ?? media.duration ?? '';
    form.episodes.value = media.episodes ?? '';
    form.score.value = media.score ?? '';
    form.synopsis.value = media.synopsis ?? '';

    const genres = Array.isArray(media.genres) ? media.genres : [];
    form.querySelectorAll('input[name="genres[]"]').forEach((box) => {
      box.checked = genres.includes(box.value);
    });

    resetFilePreview();
    editingThumbUrl = media.thumbnail_url || null;
    updatePreview();
    if (media.thumbnail_url) {
      currentThumbEl.innerHTML = `Poster sekarang tetap dipakai kalau kamu tidak memilih file baru.
        <a href="${escapeHtml(media.thumbnail_url)}" target="_blank" rel="noopener">Buka poster sekarang</a>`;
      currentThumbEl.classList.remove('hidden');
    }

    formTitleEl.textContent = 'Ubah konten';
    submitBtn.textContent = 'Simpan perubahan';
    cancelEditBtn.classList.remove('hidden');
    document.querySelector('#upload-result').classList.add('hidden');
    listEl.querySelectorAll('.studio-row').forEach((el) => el.classList.remove('is-editing'));
    listEl.querySelector(`[data-edit="${media.id}"]`)?.closest('.studio-row')?.classList.add('is-editing');
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    form.title.focus();
  }

  function resetForm() {
    editingId = null;
    form.reset();
    clearFieldErrors(form);
    resetFilePreview();
    currentThumbEl.classList.add('hidden');
    editingThumbUrl = null;
    updatePreview();
    formTitleEl.textContent = 'Tambah konten baru';
    submitBtn.textContent = 'Unggah konten';
    cancelEditBtn.classList.add('hidden');
    listEl.querySelectorAll('.studio-row').forEach((el) => el.classList.remove('is-editing'));
  }

  // -------------------------------------------------------------------
  // DELETE dengan konfirmasi
  // -------------------------------------------------------------------
  async function deleteMedia(id, title, button) {
    const confirmed = await confirmDialog({
      title: 'Hapus konten?',
      message: `"${title}" dan file posternya akan dihapus dari katalog. Tindakan ini tidak bisa dibatalkan.`,
      confirmText: 'Hapus konten',
    });
    if (!confirmed) return; // batal -> tidak ada request

    setButtonLoading(button, true, 'Menghapus');
    try {
      await apiFetch(`/studio/media/${id}`, { method: 'DELETE' });
      showToast(`"${title}" dihapus dari katalog.`, 'success');
      if (String(editingId) === String(id)) resetForm();
      loadMyMedia(currentPage);
    } catch (error) {
      if (error.status === 401) return;
      if (error.status === 403) showToast(`Akses ditolak: ${error.message}`, 'error');
      else if (error.status === 404) { showToast('Konten sudah tidak ada.', 'info'); loadMyMedia(currentPage); }
      else showToast(`Gagal menghapus: ${error.message}`, 'error');
      setButtonLoading(button, false);
    }
  }

  // -------------------------------------------------------------------
  // Pratinjau file sebelum diunggah
  // -------------------------------------------------------------------
  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    if (!file) return resetFilePreview();
    fileLabelEl.textContent = `${file.name} (${(file.size / 1024).toFixed(0)} KB)`;
    // Pratinjau hanya untuk file gambar; validasi tipe & ukuran tetap dilakukan backend (422)
    if (file.type.startsWith('image/')) {
      previewImageUrl = URL.createObjectURL(file);
      previewEl.src = previewImageUrl;
      previewEl.classList.remove('hidden');
    } else {
      previewImageUrl = null;
      previewEl.classList.add('hidden');
      previewEl.removeAttribute('src');
    }
  });

  function resetFilePreview() {
    previewImageUrl = null;
    fileInput.value = '';
    fileLabelEl.textContent = 'Pilih atau seret gambar ke sini. JPG, PNG, atau WEBP, paling besar 2 MB.';
    previewEl.classList.add('hidden');
    previewEl.removeAttribute('src');
  }

  // -------------------------------------------------------------------
  // Pratinjau langsung: kartu poster yang sama dengan di katalog,
  // diperbarui setiap kali isian form berubah.
  // -------------------------------------------------------------------
  const livePreviewEl = document.querySelector('#live-preview');
  let previewImageUrl = null; // gambar baru yang dipilih (belum diunggah)
  let editingThumbUrl = null; // poster lama saat mode ubah

  function updatePreview() {
    const data = {
      id: editingId ?? 4,
      title: form.title.value.trim() || 'Judul kontenmu',
      type: form.type.value,
      year: form.year.value,
      episodes: form.episodes.value,
      duration: form.duration.value,
      score: form.score.value,
      synopsis: form.synopsis.value.trim(),
      genres: [...form.querySelectorAll('input[name="genres[]"]:checked')].map((box) => box.value),
      thumbnail_url: previewImageUrl || editingThumbUrl,
      creator: { name: getSession().name },
    };
    const wasFlipped = livePreviewEl.querySelector('.flip-card')?.classList.contains('is-flipped');
    livePreviewEl.innerHTML = renderFlipCard(data);
    if (wasFlipped) livePreviewEl.querySelector('.flip-card').classList.add('is-flipped');
  }

  // Seret & lepas gambar ke area poster
  const dropZone = document.querySelector('#file-drop');
  ['dragenter', 'dragover'].forEach((type) => dropZone.addEventListener(type, (event) => {
    event.preventDefault();
    dropZone.classList.add('is-dragover');
  }));
  ['dragleave', 'drop'].forEach((type) => dropZone.addEventListener(type, () => dropZone.classList.remove('is-dragover')));
  dropZone.addEventListener('drop', (event) => {
    event.preventDefault();
    const file = event.dataTransfer.files[0];
    if (!file) return;
    const transfer = new DataTransfer();
    transfer.items.add(file);
    fileInput.files = transfer.files;
    fileInput.dispatchEvent(new Event('change', { bubbles: true }));
  });

  form.addEventListener('input', updatePreview);
  form.addEventListener('change', updatePreview);
  enableFlip(livePreviewEl);

  // -------------------------------------------------------------------
  // Event
  // -------------------------------------------------------------------
  enableLiveErrorClear(form);
  form.addEventListener('submit', submitMedia);
  cancelEditBtn.addEventListener('click', resetForm);

  listEl.addEventListener('click', (event) => {
    const editBtn = event.target.closest('[data-edit]');
    if (editBtn) return startEdit(editBtn.dataset.edit);
    const deleteBtn = event.target.closest('[data-delete]');
    if (deleteBtn) deleteMedia(deleteBtn.dataset.delete, deleteBtn.dataset.title, deleteBtn);
  });
  listStatusEl.addEventListener('click', (event) => {
    if (event.target.closest('[data-retry]')) loadMyMedia(currentPage);
  });

  renderNavigation();
  updatePreview();
  loadMyMedia(1);
}
