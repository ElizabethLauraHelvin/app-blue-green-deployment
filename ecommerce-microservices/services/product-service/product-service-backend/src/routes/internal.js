// Endpoint khusus antar-service. TIDAK diteruskan oleh gateway ke publik.
const router = require('express').Router();
const db = require('../db');
const { internal } = require('../middleware');

router.use(internal);

const validItems = items => Array.isArray(items) && items.length > 0 && items.length <= 50 &&
  items.every(i => Number.isInteger(i?.productId) && Number.isInteger(i?.qty) && i.qty > 0 && i.qty <= 99);

// Cek stok + kurangi stok + kembalikan harga/nama terbaru, atomik (semua item atau tidak sama sekali).
const reserve = db.transaction(items => {
  const lines = [];
  for (const { productId, qty } of items) {
    const p = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
    if (!p) throw { status: 404, error: `Produk #${productId} tidak ditemukan.` };
    if (p.stock < qty) throw { status: 409, error: `Stok "${p.name}" tidak cukup (sisa ${p.stock}).` };
    db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?').run(qty, p.id);
    lines.push({ productId: p.id, name: p.name, price: p.price, qty });
  }
  return lines;
});

// Kompensasi: kembalikan stok bila pembuatan pesanan gagal.
const release = db.transaction(items => {
  const up = db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?');
  for (const { productId, qty } of items) up.run(qty, productId);
});

router.post('/stock/reserve', (req, res) => {
  const { items } = req.body || {};
  if (!validItems(items)) return res.status(400).json({ error: 'Item tidak valid.' });
  try { res.json({ items: reserve(items) }); }
  catch (e) { e.status ? res.status(e.status).json({ error: e.error }) : (console.error(e), res.status(500).json({ error: 'Gagal memesan stok.' })); }
});

router.post('/stock/release', (req, res) => {
  const { items } = req.body || {};
  if (!validItems(items)) return res.status(400).json({ error: 'Item tidak valid.' });
  release(items);
  res.json({ ok: true });
});
module.exports = router;
