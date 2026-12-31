// =============================================================
// FITUR REVIEW (UAP)
// GET    /media/{id}/reviews  -> daftar review (public)
// POST   /reviews             -> tambah review (login)
// PATCH  /reviews/{id}        -> ubah review milik sendiri
// DELETE /reviews/{id}        -> hapus review milik sendiri
// =============================================================

const mediaSelect = document.querySelector('#media-select');
const listEl = document.querySelector('#review-list');
const statusEl = document.querySelector('#review-status');
const countEl = document.querySelector('#review-count');
const form = document.querySelector('#review-form');
const formTitle = document.querySelector('#form-title');
const contentInput = document.querySelector('#content');
const charCount = document.querySelector('#char-count');
const submitBtn = document.querySelector('#submit-btn');
const cancelBtn = document.querySelector('#cancel-edit');
const loginHint = document.querySelector('#login-hint');
const ownHint = document.querySelector('#own-hint');

let reviews = [];
let editingId = null;   // null = mode tambah, angka = mode ubah

// ---------- Memuat daftar media untuk dropdown ----------
async function loadMediaOptions() {
  try {
    const result = await apiFetch('/media?per_page=50');
    const items = result.data ?? [];
    mediaSelect.innerHTML = items
      .map((m) => `<option value="${m.id}">${escapeHtml(m.title)}</option>`)
      .join('');

    // Bisa dibuka langsung: reviews.html?media=3
    const fromUrl = new URLSearchParams(window.location.search).get('media');
    if (fromUrl && items.some((m) => String(m.id) === fromUrl)) mediaSelect.value = fromUrl;

    loadReviews();
  } catch (error) {
    mediaSelect.innerHTML = '<option value="">Gagal memuat media</option>';
    statusEl.innerHTML = `<p class="status status-error">Gagal memuat media: ${escapeHtml(error.message)}</p>`;
  }
}

// ---------- Memuat review suatu media ----------
async function loadReviews() {
  const mediaId = mediaSelect.value;
  if (!mediaId) return;

  statusEl.innerHTML = '<p class="status"><span class="spinner"></span> Memuat review...</p>';
  listEl.innerHTML = '';

  try {
    const result = await apiFetch(`/media/${mediaId}/reviews`);
    reviews = result.data ?? [];
    statusEl.innerHTML = '';
    renderReviews();
  } catch (error) {
    statusEl.innerHTML = `<p class="status status-error">Gagal memuat review: ${escapeHtml(error.message)}</p>`;
  }
}

// ---------- Menampilkan review ----------
function renderReviews() {
  const { token, id: myId } = getSession();
  countEl.textContent = reviews.length;

  const mine = reviews.find((r) => r.user && Number(r.user.id) === Number(myId));

  // Atur form: belum login / sudah punya review / boleh menulis
  loginHint.classList.toggle('hidden', Boolean(token));
  ownHint.classList.toggle('hidden', !(token && mine && editingId === null));
  form.classList.toggle('hidden', !token || (mine && editingId === null));

  if (reviews.length === 0) {
    listEl.innerHTML = '<p class="status status-empty">Belum ada review untuk media ini. Jadilah yang pertama!</p>';
    return;
  }

  listEl.innerHTML = reviews.map((r) => {
    const isMine = mine && r.id === mine.id;
    const edited = r.updated_at !== r.created_at ? ' · diubah' : '';
    return `
      <article class="review-item ${isMine ? 'mine' : ''}">
        <div class="review-meta">
          <strong>${escapeHtml(r.user?.name ?? 'Pengguna')}${isMine ? ' (kamu)' : ''}</strong>
          <span>${new Date(r.created_at).toLocaleString('id-ID')}${edited}</span>
        </div>
        <p class="review-content">${escapeHtml(r.content)}</p>
        ${isMine ? `
          <div class="review-actions">
            <button type="button" class="btn btn-sm" data-edit="${r.id}">Ubah</button>
            <button type="button" class="btn btn-sm btn-danger" data-delete="${r.id}">Hapus</button>
          </div>` : ''}
      </article>`;
  }).join('');
}

// ---------- Tambah atau ubah review ----------
async function submitReview(event) {
  event.preventDefault();
  clearFieldErrors(form);

  const isEdit = editingId !== null;
  setButtonLoading(submitBtn, true, isEdit ? 'Menyimpan' : 'Mengirim');

  try {
    if (isEdit) {
      await apiFetch(`/reviews/${editingId}`, {
        method: 'PATCH',
        body: JSON.stringify({ content: contentInput.value }),
      });
      showToast('Review berhasil diperbarui.', 'success');
    } else {
      await apiFetch('/reviews', {
        method: 'POST',
        body: JSON.stringify({ media_id: Number(mediaSelect.value), content: contentInput.value }),
      });
      showToast('Review berhasil ditambahkan.', 'success');
    }
    resetForm();
    loadReviews();
  } catch (error) {
    if (error.status === 401) return;                        // sudah dialihkan ke login oleh apiFetch
    if (error.status === 422) {
      showFieldErrors(form, error.body?.errors);             // error per field dari backend
    } else if (error.status === 403) {
      showToast(error.message, 'error');
    } else {
      showToast(`Gagal menyimpan review: ${error.message}`, 'error');
    }
  } finally {
    setButtonLoading(submitBtn, false);
  }
}

// ---------- Mode ubah ----------
function startEdit(id) {
  const review = reviews.find((r) => r.id === id);
  if (!review) return;
  editingId = id;
  contentInput.value = review.content;
  updateCounter();
  formTitle.textContent = 'Ubah review';
  submitBtn.textContent = 'Simpan perubahan';
  cancelBtn.classList.remove('hidden');
  renderReviews();
  contentInput.focus();
}

function resetForm() {
  editingId = null;
  form.reset();
  clearFieldErrors(form);
  updateCounter();
  formTitle.textContent = 'Tulis review';
  submitBtn.textContent = 'Kirim review';
  cancelBtn.classList.add('hidden');
}

// ---------- Hapus review ----------
async function deleteReview(id, button) {
  const confirmed = await confirmDialog({
    title: 'Hapus review?',
    message: 'Review-mu untuk media ini akan dihapus permanen.',
    confirmText: 'Hapus review',
  });
  if (!confirmed) return;                                    // Batal = tidak ada request

  setButtonLoading(button, true, 'Menghapus');
  try {
    await apiFetch(`/reviews/${id}`, { method: 'DELETE' });
    showToast('Review berhasil dihapus.', 'success');
    resetForm();
    loadReviews();
  } catch (error) {
    if (error.status === 401) return;
    showToast(error.status === 403 ? error.message : `Gagal menghapus: ${error.message}`, 'error');
    setButtonLoading(button, false);
  }
}

function updateCounter() {
  charCount.textContent = contentInput.value.trim().length;
}

// ---------- Event ----------
mediaSelect.addEventListener('change', () => { resetForm(); loadReviews(); });
form.addEventListener('submit', submitReview);
cancelBtn.addEventListener('click', () => { resetForm(); renderReviews(); });
contentInput.addEventListener('input', updateCounter);

listEl.addEventListener('click', (event) => {
  const editBtn = event.target.closest('[data-edit]');
  const deleteBtn = event.target.closest('[data-delete]');
  if (editBtn) startEdit(Number(editBtn.dataset.edit));
  if (deleteBtn) deleteReview(Number(deleteBtn.dataset.delete), deleteBtn);
});

loadMediaOptions();
