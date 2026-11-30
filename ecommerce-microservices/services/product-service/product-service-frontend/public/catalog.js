const state = { q: '', category: '', sort: 'new', page: 1 };
const products = {};
const pic = p => /^(\/|https?:)/.test(p.image || '') ? `<img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">` : `<span aria-hidden="true">${esc(p.image)}</span>`;

async function loadProducts() {
  const qs = new URLSearchParams({ q: state.q, category: state.category, sort: state.sort, page: state.page });
  const d = await api('/products?' + qs);
  d.items.forEach(p => products[p.id] = p);
  $('#cats').innerHTML = ['', ...d.categories].map(c => `<button role="tab" data-c="${esc(c)}" aria-selected="${c === state.category}">${esc(c) || 'Semua'}</button>`).join('');
  $('#grid').innerHTML = d.items.length ? d.items.map(p => `
    <article class="card"><div class="img">${pic(p)}</div><div class="body">
      <h3>${esc(p.name)}</h3><p>${esc(p.description)}</p><span class="price">${rp(p.price)}</span>
      <span class="stock">${p.stock ? 'Stok ' + p.stock : 'Stok habis'}</span>
      <button class="primary" data-add="${p.id}" ${p.stock ? '' : 'disabled'}>Tambah ke keranjang</button></div></article>`).join('')
    : '<p class="empty">Tidak ada produk yang cocok. Coba kata kunci atau kategori lain.</p>';
  $('#pager').innerHTML = d.pages > 1 ? Array.from({ length: d.pages }, (_, i) => `<button data-p="${i + 1}" ${i + 1 === d.page ? 'aria-current="true"' : ''}>${i + 1}</button>`).join('') : '';
}

function addToCart(id) {
  const p = products[id], cart = cartStore.get(), n = (cart[id] || 0) + 1;
  if (n > p.stock) return toast('Stok tidak cukup.');
  cart[id] = n; cartStore.set(cart); toast('Ditambahkan ke keranjang');
}

document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  const d = t.dataset;
  if (d.add) addToCart(d.add);
  else if (d.c !== undefined) { state.category = d.c; state.page = 1; loadProducts().catch(err => toast(err.message)); }
  else if (d.p) { state.page = +d.p; loadProducts().catch(err => toast(err.message)); scrollTo(0, 0); }
});
let timer;
$('#q').oninput = e => { clearTimeout(timer); timer = setTimeout(() => { state.q = e.target.value; state.page = 1; loadProducts().catch(err => toast(err.message)); }, 300); };
$('#sort').onchange = e => { state.sort = e.target.value; state.page = 1; loadProducts().catch(err => toast(err.message)); };

loadProducts().catch(err => toast(err.message));
