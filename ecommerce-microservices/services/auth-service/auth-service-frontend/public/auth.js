// Hanya terima redirect ke path internal (cegah open redirect).
const next = (() => {
  const n = new URLSearchParams(location.search).get('next');
  return n && /^\/(?![\/\\])/.test(n) ? n : '/';
})();

let mode = 'login';
function setMode(m) {
  mode = m;
  $('#authTitle').textContent = m === 'login' ? 'Masuk' : 'Daftar akun';
  $('#nameRow').hidden = m === 'login';
  $('#authSwitch').textContent = m === 'login' ? 'Belum punya akun? Daftar' : 'Sudah punya akun? Masuk';
  $('#authForm [name=password]').autocomplete = m === 'login' ? 'current-password' : 'new-password';
  $('#authErr').textContent = '';
}
$('#authSwitch').onclick = () => setMode(mode === 'login' ? 'register' : 'login');

if (session.user) {
  $('#already').hidden = false;
  $('#already').textContent = `Anda sudah masuk sebagai ${session.user.name}. Masuk lagi untuk berganti akun.`;
}

$('#authForm').onsubmit = async e => {
  e.preventDefault();
  const btn = e.submitter; btn.disabled = true;
  try {
    const body = Object.fromEntries(new FormData(e.target));
    if (mode === 'login') delete body.name;
    const d = await api('/auth/' + mode, { method: 'POST', body });
    session.set(d.token, d.user);
    location.assign(next);
  } catch (err) { $('#authErr').textContent = err.message; btn.disabled = false; }
};
