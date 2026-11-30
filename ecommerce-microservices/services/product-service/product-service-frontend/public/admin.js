const msg = t => { $('#msg').textContent = t; };
const thumb = p => /^(\/|https?:)/.test(p.image) ? `<img class="th" src="${esc(p.image)}" alt="">` : `<div class="th">${esc(p.image)}</div>`;

async function load() {
  if (!session.token) return location.replace(loginUrl('/admin.html'));
  if (session.user?.role !== 'admin') return msg('Halaman ini khusus admin.');
  const d = await api('/products?limit=50');
  $('#rows').innerHTML = d.items.map(p => `<tr data-id="${p.id}">
    <td>${thumb(p)}</td><td><strong>${esc(p.name)}</strong><br><input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Foto ${esc(p.name)}"></td>
    <td><input type="number" min="0" name="price" value="${p.price}"></td><td><input type="number" min="0" name="stock" value="${p.stock}"></td>
    <td><button class="primary">Simpan</button></td></tr>`).join('');
}

$('#rows').addEventListener('click', async e => {
  const tr = e.target.closest('tr'); if (!e.target.matches('button') || !tr) return;
  const id = tr.dataset.id; msg('');
  try {
    const cur = await api('/products/' + id);
    await api('/products/' + id, { method: 'PUT', body: { ...cur, price: +tr.querySelector('[name=price]').value, stock: +tr.querySelector('[name=stock]').value } });
    const f = tr.querySelector('input[type=file]').files[0];
    if (f) { const fd = new FormData(); fd.append('image', f); await api(`/products/${id}/image`, { method: 'POST', body: fd }); }
    msg('Tersimpan.'); load();
  } catch (err) { msg(err.message); }
});
document.addEventListener('logout', () => location.assign('/'));
load().catch(err => msg(err.message));
