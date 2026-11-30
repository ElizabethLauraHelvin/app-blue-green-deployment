const router = require('express').Router();
const db = require('../db');
const { auth, admin } = require('../middleware');
const products = require('../productClient');

// Stok dipesan lebih dulu di product-service (harga & stok dihitung di server, bukan dari klien).
// Jika penyimpanan pesanan gagal, stok dikembalikan (kompensasi).
const createOrder = db.transaction((userId, address, lines) => {
  const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const o = db.prepare('INSERT INTO orders(user_id,total,address) VALUES (?,?,?)').run(userId, total, address);
  const ins = db.prepare('INSERT INTO order_items(order_id,product_id,name,price,qty) VALUES (?,?,?,?,?)');
  lines.forEach(l => ins.run(o.lastInsertRowid, l.productId, l.name, l.price, l.qty));
  return o.lastInsertRowid;
});

const withItems = o => ({ ...o, items: db.prepare('SELECT product_id,name,price,qty FROM order_items WHERE order_id = ?').all(o.id) });

router.post('/', auth, async (req, res) => {
  const { items, address } = req.body || {};
  if (typeof address !== 'string' || !address.trim() || !Array.isArray(items) || !items.length || items.length > 50 ||
      !items.every(i => Number.isInteger(i?.productId) && Number.isInteger(i?.qty) && i.qty > 0 && i.qty <= 99))
    return res.status(400).json({ error: 'Alamat dan keranjang wajib diisi dengan benar.' });

  const wanted = items.map(({ productId, qty }) => ({ productId, qty }));
  let lines;
  try { lines = await products.reserveStock(wanted); }
  catch (e) { return res.status(e.status || 500).json({ error: e.error || 'Gagal memproses pesanan.' }); }

  try {
    const id = createOrder(req.user.id, address.trim(), lines);
    res.status(201).json(withItems(db.prepare('SELECT * FROM orders WHERE id = ?').get(id)));
  } catch (e) {
    console.error(e);
    await products.releaseStock(wanted).catch(err => console.error('GAGAL mengembalikan stok', wanted, err));
    res.status(500).json({ error: 'Gagal memproses pesanan.' });
  }
});

router.get('/', auth, (req, res) => {
  const rows = req.user.role === 'admin' && req.query.all
    ? db.prepare('SELECT * FROM orders ORDER BY id DESC').all()
    : db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC').all(req.user.id);
  res.json(rows.map(withItems));
});

router.patch('/:id/status', auth, admin, (req, res) => {
  const ok = ['pending', 'paid', 'shipped', 'completed', 'cancelled'];
  if (!ok.includes(req.body?.status)) return res.status(400).json({ error: 'Status tidak valid.' });
  const r = db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(req.body.status, req.params.id);
  r.changes ? res.json({ ok: true }) : res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
});
module.exports = router;
