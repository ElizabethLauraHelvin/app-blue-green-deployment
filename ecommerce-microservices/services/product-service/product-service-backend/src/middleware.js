const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const SECRET = process.env.JWT_SECRET;
const INTERNAL = process.env.INTERNAL_TOKEN || '';

// Token diterbitkan oleh auth-service; di sini hanya diverifikasi.
function auth(req, res, next) {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) return res.status(401).json({ error: 'Silakan login terlebih dahulu.' });
  try { req.user = jwt.verify(h.slice(7), SECRET); next(); }
  catch { res.status(401).json({ error: 'Sesi berakhir, silakan login ulang.' }); }
}
const admin = (req, res, next) =>
  req.user?.role === 'admin' ? next() : res.status(403).json({ error: 'Akses khusus admin.' });

// Panggilan antar-service (mis. dari order-service) wajib membawa X-Internal-Token.
function internal(req, res, next) {
  const got = Buffer.from(req.get('x-internal-token') || '');
  const want = Buffer.from(INTERNAL);
  if (!INTERNAL || got.length !== want.length || !crypto.timingSafeEqual(got, want))
    return res.status(403).json({ error: 'Akses internal ditolak.' });
  next();
}
module.exports = { auth, admin, internal };
