async function load() {
  if (!session.token) return location.replace(loginUrl('/orders/'));
  try {
    const os = await api('/orders');
    $('#list').innerHTML = os.length ? os.map(o => `<div class="ord"><strong>Pesanan #${o.id}</strong> <span class="badge">${esc(o.status)}</span><br>
      ${o.items.map(i => `${esc(i.name)} × ${i.qty}`).join('<br>')}<br><strong>${rp(o.total)}</strong></div>`).join('')
      : '<p class="empty">Belum ada pesanan. <a href="/">Mulai belanja</a></p>';
  } catch (err) {
    if (!session.token) return location.replace(loginUrl('/orders/'));
    $('#list').innerHTML = `<p class="err">${esc(err.message)}</p>`;
  }
}
document.addEventListener('logout', () => location.assign('/'));
load();
