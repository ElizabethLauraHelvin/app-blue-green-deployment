require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const Database = require('better-sqlite3');
const jwt = require('jsonwebtoken');
const path = require('path');

const required = ['JWT_SECRET'];
for (const key of required) if (!process.env[key]) {
  console.error(`${key} belum diset.`); process.exit(1);
}
const db = new Database(process.env.DB_FILE || path.join(__dirname, '..', 'data.db'));
db.pragma('journal_mode = WAL');
const app = express();
app.use(helmet());
app.use(express.json({ limit: '100kb' }));
app.get('/health', (_req, res) => res.json({ ok: true, service: "payment-service" }));

function auth(req, res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  try { req.user = jwt.verify(token, process.env.JWT_SECRET); next(); }
  catch { return res.status(401).json({ error: 'Token tidak valid atau sudah kedaluwarsa.' }); }
}

db.exec(`
CREATE TABLE IF NOT EXISTS payments (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 order_id INTEGER NOT NULL,
 user_id INTEGER NOT NULL,
 amount INTEGER NOT NULL CHECK(amount > 0),
 method TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending',
 created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_payments_user ON payments(user_id);
`);
app.post('/api/payments', auth, (req, res) => {
 const { orderId, amount, method } = req.body || {};
 if (!Number.isInteger(orderId) || orderId < 1 || !Number.isInteger(amount) || amount < 1 ||
     !['bank_transfer','e_wallet','virtual_account','cash_on_delivery'].includes(method))
   return res.status(400).json({ error: 'orderId, amount, dan method tidak valid.' });
 // Simulasi: transaksi dicatat sebagai paid. Integrasi payment gateway belum dilakukan.
 const result = db.prepare('INSERT INTO payments(order_id,user_id,amount,method,status) VALUES (?,?,?,?,?)')
   .run(orderId, req.user.id, amount, method, 'paid');
 res.status(201).json(db.prepare('SELECT * FROM payments WHERE id=?').get(result.lastInsertRowid));
});
app.get('/api/payments', auth, (req, res) => {
 res.json(db.prepare('SELECT * FROM payments WHERE user_id=? ORDER BY id DESC').all(req.user.id));
});
app.get('/api/payments/:id', auth, (req, res) => {
 const row = db.prepare('SELECT * FROM payments WHERE id=? AND user_id=?').get(req.params.id, req.user.id);
 row ? res.json(row) : res.status(404).json({ error: 'Pembayaran tidak ditemukan.' });
});
app.use((_req,res)=>res.status(404).json({error:'Endpoint tidak ditemukan.'}));
app.use((err,_req,res,_next)=>{ console.error(err); res.status(500).json({error:'Terjadi kesalahan server.'}); });
const port=process.env.PORT||3000;
if(require.main===module) app.listen(port,()=>console.log(`payment-service berjalan di port ${port}`));
module.exports=app;
