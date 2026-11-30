/* Util bersama untuk semua frontend. Disajikan gateway di /shared/common.js.
   Kontrak antar-frontend (lewat localStorage, satu origin):
     token : JWT dari auth-service
     user  : {id,name,email,role}
     cart  : { "<productId>": qty }  */
const $ = (s, r = document) => r.querySelector(s);
const rp = n => 'Rp' + Number(n).toLocaleString('id-ID');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
};
const session = {
  get token() { return store.get('token', null); },
  get user() { return store.get('user', null); },
  set(token, user) { store.set('token', token); store.set('user', user); },
  clear() { localStorage.removeItem('token'); localStorage.removeItem('user'); },
};
const cartStore = {
  get: () => store.get('cart', {}),
  set(c) { store.set('cart', c); renderNav(); },
  count: () => Object.values(store.get('cart', {})).reduce((a, b) => a + b, 0),
};
const loginUrl = next => '/auth/?next=' + encodeURIComponent(next || location.pathname + location.search);

async function api(path, opts = {}) {
  const token = session.token;
  const isForm = opts.body instanceof FormData;
  const hasBody = opts.body !== undefined;
  const r = await fetch('/api' + path, {
    ...opts,
    headers: { ...(hasBody && !isForm && { 'Content-Type': 'application/json' }), ...(token && { Authorization: 'Bearer ' + token }) },
    body: hasBody && !isForm ? JSON.stringify(opts.body) : opts.body,
  });
  const data = r.status === 204 ? null : await r.json().catch(() => ({}));
  if (!r.ok) {
    if (r.status === 401 && token) { session.clear(); renderNav(); }
    const e = new Error(data?.error || 'Terjadi kesalahan.'); e.status = r.status; throw e;
  }
  return data;
}

function toast(m) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = m; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2500);
}

function renderNav() {
  const el = $('#nav'); if (!el) return;
  const u = session.user;
  el.className = 'bar';
  el.innerHTML = `<a class="brand" href="/">Pasar Nusa</a>
  <nav>
    ${u?.role === 'admin' ? '<a class="link" href="/admin.html">Admin</a>' : ''}
    ${u ? '<a class="link" href="/orders/">Pesanan saya</a>' : ''}
    <a class="cartbtn" href="/orders/cart.html">Keranjang <span id="cartCount">${cartStore.count()}</span></a>
    ${u ? `<button class="link" id="btnLogout">Keluar (${esc(u.name)})</button>` : `<a class="link" href="${esc(loginUrl())}">Masuk</a>`}
  </nav>`;
  const out = $('#btnLogout');
  if (out) out.onclick = () => { session.clear(); renderNav(); toast('Anda sudah keluar.'); document.dispatchEvent(new Event('logout')); };
}
window.addEventListener('storage', renderNav);
document.addEventListener('DOMContentLoaded', renderNav);
