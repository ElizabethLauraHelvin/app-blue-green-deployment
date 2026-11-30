const jwt = require('jsonwebtoken');
const SECRET = process.env.JWT_SECRET;

// Hanya auth-service yang menerbitkan (sign) token; service lain cukup memverifikasi.
const sign = u => jwt.sign({ id: u.id, role: u.role }, SECRET, { expiresIn: '7d' });

function auth(req, res, next) {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) return res.status(401).json({ error: 'Silakan login terlebih dahulu.' });
  try { req.user = jwt.verify(h.slice(7), SECRET); next(); }
  catch { res.status(401).json({ error: 'Sesi berakhir, silakan login ulang.' }); }
}
module.exports = { sign, auth };
