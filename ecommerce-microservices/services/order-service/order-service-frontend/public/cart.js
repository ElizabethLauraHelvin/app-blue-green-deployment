// Keranjang disimpan di localStorage ({productId: qty}); detail produk diambil dari product-service.
const products = {};
const pic = p => /^(\/|https?:)/.test(p.image || '') ? `<img src="${esc(p.image)}" alt="">` : `<span aria-hidden="true">${esc(p.image)}</span>`;

async function loadProducts() {
  const cart = cartStore.get();
  await Promise.all(Object.keys(cart).map(async id => {
    try { products[id] = await api('/products/' + id); }
    catch (e) { if (e.status === 404) delete cart[id]; }   // produk sudah dihapus
  }));
  cartStore.set(cart);
}

function render() {
  const cart = cartStore.get(), ids = Object.keys(cart).filter(id => products[id]);
  $('#cartItems').innerHTML = ids.length ? ids.map(id => { const p = products[id]; return `
    <div class="line"><span class="e">${pic(p)}</span><div><strong>${esc(p.name)}</strong><br>${rp(p.price)}</div>
    <div class="qty"><button data-dec="${id}" aria-label="Kurangi">−</button>${cart[id]}<button data-inc="${id}" aria-label="Tambah">+</button></div></div>`; }).join('')
    : '<p class="empty">Keranjang masih kosong. <a href="/">Pilih produk</a> untuk mulai belanja.</p>';
  $('#cartTotal').innerHTML = `<span>Total</span><span>${rp(ids.reduce((s, id) => s + products[id].price * cart[id], 0))}</span>`;
  $('#checkout button').disabled = !ids.length;
}

function change(id, d) {
  const cart = cartStore.get(), p = products[id], n = (cart[id] || 0) + d;
  if (n <= 0) delete cart[id]; else if (n > p.stock) return toast('Stok tidak cukup.'); else cart[id] = n;
  cartStore.set(cart); render();
}
document.addEventListener('click', e => {
  const d = e.target.closest('button')?.dataset; if (!d) return;
  if (d.inc) change(d.inc, 1); else if (d.dec) change(d.dec, -1);
});

$('#checkout').onsubmit = async e => {
  e.preventDefault();
  if (!session.token) return location.assign(loginUrl('/orders/cart.html'));
  const btn = e.submitter; btn.disabled = true; $('#err').textContent = '';
  try {
    const items = Object.entries(cartStore.get()).map(([productId, qty]) => ({ productId: +productId, qty }));
    const o = await api('/orders', { method: 'POST', body: { items, address: new FormData(e.target).get('address') } });
    cartStore.set({}); e.target.reset(); render();
    $('#done').hidden = false;
    $('#done').innerHTML = `Pesanan #${o.id} berhasil dibuat. <a href="/orders/">Lihat pesanan saya</a>`;
  } catch (err) {
    if (err.status === 401) return location.assign(loginUrl('/orders/cart.html'));
    $('#err').textContent = err.message; btn.disabled = false;
    loadProducts().then(render);   // stok mungkin berubah
  }
};

loadProducts().then(render);
